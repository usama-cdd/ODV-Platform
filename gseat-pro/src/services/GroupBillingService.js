/**
 * Group Billing Service for GSeat Pro
 * Handles field-ready group rate setup and auto-invoice generation
 * Eliminates Oobeo spreadsheet nightmare for Hazel and team
 */

import { supabase } from '../../utils/supabase';
import { SquarePaymentService } from './SquarePaymentService';
import { InvoiceGeneratorService } from './InvoiceGeneratorService';

export class GroupBillingService {
  constructor() {
    this.squareService = new SquarePaymentService();
    this.invoiceService = new InvoiceGeneratorService();
    this.activeGroups = new Map(); // Cache for performance
  }

  /**
   * Create new group host account in the field
   * Valet can set this up in 60 seconds
   */
  async createGroupHost(hostData, valetId) {
    try {
      const groupHost = {
        id: this.generateGroupId(),
        host_name: hostData.host_name,
        host_type: hostData.host_type || 'corporate', // corporate, individual, event
        contact_person: hostData.contact_person,
        email: hostData.email,
        phone: hostData.phone,
        
        // Billing configuration
        group_rate: hostData.group_rate || 25.00,
        billing_method: hostData.billing_method || 'card_on_file', // card_on_file, invoice_later
        payment_terms: hostData.payment_terms || 'immediate',
        
        // Operational settings
        location_id: hostData.location_id,
        event_date: hostData.event_date || new Date().toISOString().split('T')[0],
        max_vehicles: hostData.max_vehicles || 100,
        special_instructions: hostData.special_instructions || '',
        
        // Tracking
        created_by: valetId,
        created_at: new Date().toISOString(),
        status: 'active',
        
        // Auto-invoice settings
        auto_invoice: {
          enabled: true,
          trigger: hostData.invoice_trigger || 'end_of_event', // end_of_event, daily, weekly
          email_receipt: true,
          include_vehicle_details: true,
          include_valet_names: hostData.include_valet_names !== false
        }
      };

      // Save to database
      const { data, error } = await supabase
        .from('group_hosts')
        .insert([groupHost])
        .select()
        .single();

      if (error) throw error;

      // Cache for quick access
      this.activeGroups.set(data.id, data);

      // Create initial invoice record
      await this.createInvoiceRecord(data.id);

      console.log(`✅ Group host created: ${hostData.host_name} by valet ${valetId}`);
      
      return {
        success: true,
        group_host: data,
        message: `Group "${hostData.host_name}" created successfully! Rate: $${hostData.group_rate}/vehicle`
      };

    } catch (error) {
      console.error('Failed to create group host:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to create group. Please try again.'
      };
    }
  }

  /**
   * Quick group setup for common scenarios
   */
  async quickGroupSetup(quickType, basicInfo, valetId) {
    const templates = {
      corporate_event: {
        host_type: 'corporate',
        group_rate: 25.00,
        billing_method: 'card_on_file',
        payment_terms: 'immediate',
        invoice_trigger: 'end_of_event',
        max_vehicles: 100
      },
      
      wedding_party: {
        host_type: 'individual',
        group_rate: 20.00,
        billing_method: 'card_on_file',
        payment_terms: 'immediate',
        invoice_trigger: 'end_of_event',
        max_vehicles: 50
      },
      
      hotel_group: {
        host_type: 'corporate',
        group_rate: 30.00,
        billing_method: 'invoice_later',
        payment_terms: 'net_7',
        invoice_trigger: 'daily',
        max_vehicles: 200
      },
      
      conference: {
        host_type: 'corporate',
        group_rate: 22.00,
        billing_method: 'card_on_file',
        payment_terms: 'immediate',
        invoice_trigger: 'daily',
        max_vehicles: 300
      }
    };

    const template = templates[quickType];
    if (!template) {
      throw new Error('Invalid quick setup type');
    }

    return await this.createGroupHost({
      ...template,
      ...basicInfo
    }, valetId);
  }

  /**
   * Assign vehicle to group - core field operation
   */
  async assignVehicleToGroup(vehicleData, groupHostId, valetId) {
    try {
      // Get group host details
      const groupHost = await this.getGroupHost(groupHostId);
      if (!groupHost) {
        throw new Error('Group host not found');
      }

      // Create vehicle assignment record
      const vehicleAssignment = {
        id: this.generateAssignmentId(),
        group_host_id: groupHostId,
        license_plate: vehicleData.license_plate,
        customer_name: vehicleData.customer_name || 'Group Member',
        customer_phone: vehicleData.customer_phone || '',
        
        // Service details
        check_in_time: new Date().toISOString(),
        check_in_valet: valetId,
        parking_location: vehicleData.parking_location || '',
        vehicle_make: vehicleData.vehicle_make || '',
        vehicle_model: vehicleData.vehicle_model || '',
        vehicle_color: vehicleData.vehicle_color || '',
        
        // Billing
        rate_applied: groupHost.group_rate,
        special_instructions: vehicleData.special_instructions || groupHost.special_instructions,
        
        // Status
        status: 'checked_in',
        created_at: new Date().toISOString()
      };

      // Save vehicle assignment
      const { data, error } = await supabase
        .from('group_vehicle_assignments')
        .insert([vehicleAssignment])
        .select()
        .single();

      if (error) throw error;

      // Update real-time invoice
      await this.updateInvoiceWithVehicle(groupHostId, data);

      // Update group statistics
      await this.updateGroupStats(groupHostId);

      console.log(`🚗 Vehicle ${vehicleData.license_plate} assigned to group ${groupHost.host_name}`);

      return {
        success: true,
        assignment: data,
        group_info: {
          host_name: groupHost.host_name,
          rate: groupHost.group_rate,
          total_vehicles: await this.getGroupVehicleCount(groupHostId)
        },
        message: `Vehicle added to ${groupHost.host_name} group. Rate: $${groupHost.group_rate}`
      };

    } catch (error) {
      console.error('Failed to assign vehicle to group:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to assign vehicle to group. Please try again.'
      };
    }
  }

  /**
   * Auto-generate and populate invoice in real-time
   */
  async updateInvoiceWithVehicle(groupHostId, vehicleAssignment) {
    try {
      // Get current invoice
      const { data: invoice, error } = await supabase
        .from('group_invoices')
        .select('*')
        .eq('group_host_id', groupHostId)
        .eq('status', 'building')
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      // Get all vehicles for this group
      const { data: vehicles, error: vehiclesError } = await supabase
        .from('group_vehicle_assignments')
        .select('*')
        .eq('group_host_id', groupHostId)
        .order('check_in_time', { ascending: true });

      if (vehiclesError) throw vehiclesError;

      // Calculate totals with proper rounding
      const subtotal = parseFloat(vehicles.reduce((sum, vehicle) => sum + vehicle.rate_applied, 0).toFixed(2));
      const tax_rate = 0.09; // 9% tax - make configurable
      const tax_amount = parseFloat((subtotal * tax_rate).toFixed(2));
      const total = parseFloat((subtotal + tax_amount).toFixed(2));

      // Build line items for invoice
      const line_items = vehicles.map(vehicle => ({
        time: new Date(vehicle.check_in_time).toLocaleTimeString(),
        license_plate: vehicle.license_plate,
        customer_name: vehicle.customer_name,
        valet: vehicle.check_in_valet,
        rate: vehicle.rate_applied,
        duration: vehicle.check_out_time ? 
          this.calculateDuration(vehicle.check_in_time, vehicle.check_out_time) : 'In progress',
        parking_location: vehicle.parking_location,
        notes: vehicle.special_instructions
      }));

      // Update invoice
      const invoiceData = {
        group_host_id: groupHostId,
        invoice_number: invoice?.invoice_number || this.generateInvoiceNumber(groupHostId),
        status: 'building',
        
        // Totals
        vehicle_count: vehicles.length,
        subtotal: subtotal,
        tax_rate: tax_rate,
        tax_amount: tax_amount,
        total_amount: total,
        
        // Details
        line_items: line_items,
        generated_at: new Date().toISOString(),
        
        // Metadata
        location_id: vehicles[0]?.location_id,
        event_date: vehicles[0]?.check_in_time?.split('T')[0]
      };

      if (invoice) {
        // Update existing invoice
        await supabase
          .from('group_invoices')
          .update(invoiceData)
          .eq('id', invoice.id);
      } else {
        // Create new invoice
        await supabase
          .from('group_invoices')
          .insert([invoiceData]);
      }

      console.log(`📄 Invoice updated for group ${groupHostId}: ${vehicles.length} vehicles, $${total.toFixed(2)}`);

      return {
        success: true,
        invoice_data: invoiceData
      };

    } catch (error) {
      console.error('Failed to update invoice:', error);
      throw error;
    }
  }

  /**
   * Get active groups for location - for valet selection
   */
  async getActiveGroups(locationId) {
    try {
      const { data, error } = await supabase
        .from('group_hosts')
        .select(`
          *,
          group_vehicle_assignments (count)
        `)
        .eq('location_id', locationId)
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Add real-time stats
      const groupsWithStats = await Promise.all(
        data.map(async (group) => {
          const vehicleCount = await this.getGroupVehicleCount(group.id);
          const currentTotal = vehicleCount * group.group_rate;
          
          return {
            ...group,
            current_vehicle_count: vehicleCount,
            current_total: currentTotal,
            display_name: `${group.host_name} ($${group.group_rate}/car - ${vehicleCount} cars)`
          };
        })
      );

      return {
        success: true,
        groups: groupsWithStats
      };

    } catch (error) {
      console.error('Failed to get active groups:', error);
      return {
        success: false,
        error: error.message,
        groups: []
      };
    }
  }

  /**
   * Process final invoice and payment
   */
  async processGroupInvoice(groupHostId, processedBy) {
    try {
      const groupHost = await this.getGroupHost(groupHostId);
      if (!groupHost) throw new Error('Group host not found');

      // Get final invoice
      const { data: invoice, error } = await supabase
        .from('group_invoices')
        .select('*')
        .eq('group_host_id', groupHostId)
        .eq('status', 'building')
        .single();

      if (error) throw error;

      // Mark invoice as ready
      await supabase
        .from('group_invoices')
        .update({
          status: 'ready_for_payment',
          finalized_at: new Date().toISOString(),
          finalized_by: processedBy
        })
        .eq('id', invoice.id);

      // Process payment based on billing method
      let paymentResult;
      if (groupHost.billing_method === 'card_on_file' && groupHost.square_customer_id) {
        paymentResult = await this.processSquarePayment(groupHost, invoice);
      } else {
        paymentResult = await this.sendInvoiceEmail(groupHost, invoice);
      }

      // Mark group as completed
      await supabase
        .from('group_hosts')
        .update({ status: 'completed' })
        .eq('id', groupHostId);

      console.log(`💳 Group invoice processed: ${groupHost.host_name} - $${invoice.total_amount}`);

      return {
        success: true,
        invoice: invoice,
        payment_result: paymentResult,
        message: `Invoice processed for ${groupHost.host_name}. Total: $${invoice.total_amount.toFixed(2)}`
      };

    } catch (error) {
      console.error('Failed to process group invoice:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to process invoice. Please try again.'
      };
    }
  }

  /**
   * Helper methods
   */
  generateGroupId() {
    return `GRP_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  generateAssignmentId() {
    return `ASN_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  generateInvoiceNumber(groupHostId) {
    const date = new Date().toISOString().split('T')[0].replace(/-/g, '');
    const shortId = groupHostId.substr(-6);
    return `INV-${date}-${shortId}`;
  }

  async getGroupHost(groupHostId) {
    if (this.activeGroups.has(groupHostId)) {
      return this.activeGroups.get(groupHostId);
    }

    const { data, error } = await supabase
      .from('group_hosts')
      .select('*')
      .eq('id', groupHostId)
      .single();

    if (!error && data) {
      this.activeGroups.set(groupHostId, data);
    }

    return data;
  }

  async getGroupVehicleCount(groupHostId) {
    const { count, error } = await supabase
      .from('group_vehicle_assignments')
      .select('*', { count: 'exact', head: true })
      .eq('group_host_id', groupHostId);

    return error ? 0 : count;
  }

  calculateDuration(checkIn, checkOut) {
    const start = new Date(checkIn);
    const end = new Date(checkOut);
    const hours = (end - start) / (1000 * 60 * 60);
    return `${hours.toFixed(1)} hours`;
  }

  async createInvoiceRecord(groupHostId) {
    const invoiceData = {
      group_host_id: groupHostId,
      invoice_number: this.generateInvoiceNumber(groupHostId),
      status: 'building',
      vehicle_count: 0,
      subtotal: 0,
      tax_amount: 0,
      total_amount: 0,
      line_items: [],
      created_at: new Date().toISOString()
    };

    await supabase
      .from('group_invoices')
      .insert([invoiceData]);
  }

  async updateGroupStats(groupHostId) {
    const vehicleCount = await this.getGroupVehicleCount(groupHostId);
    
    await supabase
      .from('group_hosts')
      .update({
        current_vehicle_count: vehicleCount,
        updated_at: new Date().toISOString()
      })
      .eq('id', groupHostId);
  }

  async processSquarePayment(groupHost, invoice) {
    // This would integrate with Square API
    console.log(`💳 Processing Square payment for ${groupHost.host_name}: $${invoice.total_amount}`);
    return { success: true, payment_method: 'square' };
  }

  async sendInvoiceEmail(groupHost, invoice) {
    // This would send email with invoice
    console.log(`📧 Sending invoice email to ${groupHost.email}: $${invoice.total_amount}`);
    return { success: true, payment_method: 'invoice_email' };
  }
}

export default GroupBillingService;
