/**
 * Digital Ticket Service for GSeat Pro
 * Replaces Oobeo ($2800/mo) with AI-powered ticketing
 * 
 * Flow:
 * 1. Valet takes photo of vehicle
 * 2. AI extracts license plate, make, model, color
 * 3. System recognizes returning customers
 * 4. Digital ticket sent via SMS
 * 5. Customer can pay/tip through link
 */

import { supabase } from '../utils/supabase';

class DigitalTicketService {
  /**
   * Create a digital ticket from vehicle photo
   */
  static async createTicketFromPhoto(photoData) {
    try {
      // Step 1: Upload photo to storage
      const photoPath = `tickets/${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('ticket-photos')
        .upload(photoPath, photoData);

      if (uploadError) throw uploadError;

      // Step 2: Process photo with AI (call edge function)
      const { data: vehicleData, error: aiError } = await supabase.functions
        .invoke('extract-vehicle-data', {
          body: { photoPath }
        });

      if (aiError) throw aiError;

      // Step 3: Check for returning customer
      const customer = await this.identifyCustomer(vehicleData.licensePlate);

      // Step 4: Create ticket record
      const ticket = await this.createTicket({
        ...vehicleData,
        customer,
        photoPath
      });

      // Step 5: Send SMS if phone available
      if (customer?.phone || vehicleData.phone) {
        await this.sendTicketSMS(ticket, customer?.phone || vehicleData.phone);
      }

      return ticket;
    } catch (error) {
      console.error('Error creating ticket from photo:', error);
      throw error;
    }
  }

  /**
   * Identify returning customer by license plate
   */
  static async identifyCustomer(licensePlate) {
    if (!licensePlate) return null;

    try {
      const { data, error } = await supabase
        .from('customers')
        .select(`
          *,
          tickets:digital_tickets(
            created_at,
            tip_amount,
            rating
          )
        `)
        .eq('license_plate', licensePlate)
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 = not found

      if (data) {
        // Calculate average tip and visits
        const visits = data.tickets?.length || 0;
        const avgTip = visits > 0 
          ? data.tickets.reduce((sum, t) => sum + (t.tip_amount || 0), 0) / visits
          : 0;

        return {
          ...data,
          isReturning: true,
          visitCount: visits,
          averageTip: avgTip,
          lastVisit: data.tickets?.[0]?.created_at
        };
      }

      return null;
    } catch (error) {
      console.error('Error identifying customer:', error);
      return null;
    }
  }

  /**
   * Create digital ticket
   */
  static async createTicket(ticketData) {
    try {
      const ticketNumber = this.generateTicketNumber();
      
      const { data, error } = await supabase
        .from('digital_tickets')
        .insert({
          ticket_number: ticketNumber,
          license_plate: ticketData.licensePlate,
          vehicle_make: ticketData.make,
          vehicle_model: ticketData.model,
          vehicle_color: ticketData.color,
          vehicle_year: ticketData.year,
          customer_id: ticketData.customer?.id,
          valet_id: ticketData.valetId,
          location_id: ticketData.locationId,
          photo_url: ticketData.photoPath,
          status: 'active',
          parked_at: new Date().toISOString(),
          parking_spot: ticketData.parkingSpot,
          special_instructions: ticketData.instructions
        })
        .select()
        .single();

      if (error) throw error;

      // Generate QR code for ticket
      const qrCode = await this.generateQRCode(data.id);
      
      // Update ticket with QR code
      await supabase
        .from('digital_tickets')
        .update({ qr_code: qrCode })
        .eq('id', data.id);

      return { ...data, qr_code: qrCode };
    } catch (error) {
      console.error('Error creating ticket:', error);
      throw error;
    }
  }

  /**
   * Send ticket SMS to customer
   */
  static async sendTicketSMS(ticket, phoneNumber) {
    try {
      const ticketUrl = `https://park.opendoorvalet.com/ticket/${ticket.ticket_number}`;
      
      const { data, error } = await supabase.functions
        .invoke('send-sms', {
          body: {
            to: phoneNumber,
            message: `Your valet ticket #${ticket.ticket_number}\n\n` +
                    `Vehicle: ${ticket.vehicle_color} ${ticket.vehicle_make} ${ticket.vehicle_model}\n` +
                    `View ticket & pay: ${ticketUrl}\n\n` +
                    `Text READY to this number when you're ready for your vehicle.`
          }
        });

      if (error) throw error;

      // Log SMS sent
      await supabase
        .from('ticket_communications')
        .insert({
          ticket_id: ticket.id,
          type: 'sms_sent',
          recipient: phoneNumber,
          message: 'Initial ticket SMS',
          sent_at: new Date().toISOString()
        });

      return data;
    } catch (error) {
      console.error('Error sending ticket SMS:', error);
      // Don't throw - SMS failure shouldn't break ticket creation
    }
  }

  /**
   * Retrieve vehicle (customer requesting)
   */
  static async retrieveVehicle(ticketNumber, valetId = null) {
    try {
      // Get ticket
      const { data: ticket, error: ticketError } = await supabase
        .from('digital_tickets')
        .select('*')
        .eq('ticket_number', ticketNumber)
        .single();

      if (ticketError) throw ticketError;

      if (ticket.status !== 'active') {
        throw new Error(`Ticket is ${ticket.status}`);
      }

      // Update ticket status
      const { data: updated, error: updateError } = await supabase
        .from('digital_tickets')
        .update({
          status: 'retrieving',
          retrieval_requested_at: new Date().toISOString(),
          retrieval_valet_id: valetId
        })
        .eq('id', ticket.id)
        .select()
        .single();

      if (updateError) throw updateError;

      // Notify valet team
      await this.notifyValetsOfRetrieval(updated);

      return updated;
    } catch (error) {
      console.error('Error retrieving vehicle:', error);
      throw error;
    }
  }

  /**
   * Complete ticket (vehicle returned)
   */
  static async completeTicket(ticketId, completionData) {
    try {
      const { data, error } = await supabase
        .from('digital_tickets')
        .update({
          status: 'completed',
          returned_at: new Date().toISOString(),
          return_valet_id: completionData.valetId,
          duration_minutes: completionData.duration,
          parking_fee: completionData.parkingFee,
          tip_amount: completionData.tipAmount,
          total_amount: completionData.totalAmount,
          payment_method: completionData.paymentMethod,
          rating: completionData.rating,
          feedback: completionData.feedback
        })
        .eq('id', ticketId)
        .select()
        .single();

      if (error) throw error;

      // Update customer record if exists
      if (data.customer_id) {
        await this.updateCustomerHistory(data.customer_id, data);
      }

      return data;
    } catch (error) {
      console.error('Error completing ticket:', error);
      throw error;
    }
  }

  /**
   * Generate unique ticket number
   */
  static generateTicketNumber() {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${timestamp}-${random}`;
  }

  /**
   * Generate QR code for ticket
   */
  static async generateQRCode(ticketId) {
    // This would call a QR generation service
    // For now, return a placeholder
    return `qr_${ticketId}_${Date.now()}`;
  }

  /**
   * Notify valets of retrieval request
   */
  static async notifyValetsOfRetrieval(ticket) {
    try {
      // Create notification
      await supabase
        .from('notifications')
        .insert({
          type: 'vehicle_retrieval',
          title: 'Vehicle Retrieval Request',
          message: `Retrieve ${ticket.vehicle_color} ${ticket.vehicle_make} ${ticket.vehicle_model} - Spot ${ticket.parking_spot}`,
          data: { ticket_id: ticket.id },
          location_id: ticket.location_id,
          priority: 'high',
          created_at: new Date().toISOString()
        });

      // Real-time broadcast to valets at location
      await supabase
        .channel(`location_${ticket.location_id}`)
        .send({
          type: 'broadcast',
          event: 'retrieval_request',
          payload: ticket
        });
    } catch (error) {
      console.error('Error notifying valets:', error);
    }
  }

  /**
   * Update customer history
   */
  static async updateCustomerHistory(customerId, ticket) {
    try {
      await supabase
        .from('customers')
        .update({
          last_visit: ticket.returned_at,
          total_visits: supabase.sql`total_visits + 1`,
          total_spent: supabase.sql`total_spent + ${ticket.total_amount || 0}`,
          average_tip: supabase.sql`(average_tip * (total_visits - 1) + ${ticket.tip_amount || 0}) / total_visits`,
          updated_at: new Date().toISOString()
        })
        .eq('id', customerId);
    } catch (error) {
      console.error('Error updating customer history:', error);
    }
  }

  /**
   * Search tickets
   */
  static async searchTickets(filters = {}) {
    try {
      let query = supabase
        .from('digital_tickets')
        .select(`
          *,
          customer:customers(*),
          valet:valets(name),
          location:locations(name)
        `);

      // Apply filters
      if (filters.status) query = query.eq('status', filters.status);
      if (filters.locationId) query = query.eq('location_id', filters.locationId);
      if (filters.valetId) query = query.eq('valet_id', filters.valetId);
      if (filters.licensePlate) query = query.ilike('license_plate', `%${filters.licensePlate}%`);
      if (filters.dateFrom) query = query.gte('created_at', filters.dateFrom);
      if (filters.dateTo) query = query.lte('created_at', filters.dateTo);

      const { data, error } = await query
        .order('created_at', { ascending: false })
        .limit(filters.limit || 100);

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error searching tickets:', error);
      throw error;
    }
  }

  /**
   * Get ticket analytics
   */
  static async getAnalytics(locationId, dateRange = 'today') {
    try {
      const now = new Date();
      let startDate;

      switch (dateRange) {
        case 'today':
          startDate = new Date(now.setHours(0, 0, 0, 0));
          break;
        case 'week':
          startDate = new Date(now.setDate(now.getDate() - 7));
          break;
        case 'month':
          startDate = new Date(now.setMonth(now.getMonth() - 1));
          break;
        default:
          startDate = new Date(dateRange);
      }

      const { data, error } = await supabase
        .from('digital_tickets')
        .select('*')
        .eq('location_id', locationId)
        .gte('created_at', startDate.toISOString());

      if (error) throw error;

      // Calculate analytics
      const analytics = {
        totalTickets: data.length,
        activeTickets: data.filter(t => t.status === 'active').length,
        completedTickets: data.filter(t => t.status === 'completed').length,
        averageDuration: this.calculateAverageDuration(data),
        totalRevenue: data.reduce((sum, t) => sum + (t.total_amount || 0), 0),
        totalTips: data.reduce((sum, t) => sum + (t.tip_amount || 0), 0),
        averageTicketValue: data.length > 0 
          ? data.reduce((sum, t) => sum + (t.total_amount || 0), 0) / data.length
          : 0,
        peakHours: this.calculatePeakHours(data),
        returningCustomers: data.filter(t => t.customer_id).length,
        averageRating: this.calculateAverageRating(data)
      };

      return analytics;
    } catch (error) {
      console.error('Error getting analytics:', error);
      throw error;
    }
  }

  /**
   * Calculate average parking duration
   */
  static calculateAverageDuration(tickets) {
    const completed = tickets.filter(t => t.duration_minutes);
    if (completed.length === 0) return 0;
    
    const total = completed.reduce((sum, t) => sum + t.duration_minutes, 0);
    return Math.round(total / completed.length);
  }

  /**
   * Calculate peak hours
   */
  static calculatePeakHours(tickets) {
    const hourCounts = {};
    
    tickets.forEach(ticket => {
      const hour = new Date(ticket.created_at).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });

    return Object.entries(hourCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([hour, count]) => ({
        hour: parseInt(hour),
        count
      }));
  }

  /**
   * Calculate average rating
   */
  static calculateAverageRating(tickets) {
    const rated = tickets.filter(t => t.rating);
    if (rated.length === 0) return null;
    
    const total = rated.reduce((sum, t) => sum + t.rating, 0);
    return Math.round((total / rated.length) * 10) / 10;
  }
}

export default DigitalTicketService;