/**
 * Hotel In/Out Service for GSeat Pro
 * Handles hotel guest valet with in/out privileges
 *
 * Key Features:
 * - $30/night flat rate (configurable by hotel)
 * - Guests can come and go during stay
 * - No new ticket for returning guests (plate recognition)
 * - Bill tallies at checkout based on nights stayed
 * - Can be added to hotel room bill
 * - Invoice sent to hotel, not individual guest
 *
 * Hotels Using This: Renaissance, Moxy, Heldrich
 */

import { supabase } from '../../utils/supabase.js';

export class HotelInOutService {
  constructor() {
    this.defaultNightlyRate = 30.00; // $30/night in/out
  }

  /**
   * Create hotel guest reservation (from Oobeo import or manual)
   * This establishes the guest for their entire stay
   */
  async createHotelReservation(reservationData, valetId) {
    try {
      const reservation = {
        id: this.generateReservationId(),

        // Guest Info
        guest_name: reservationData.guest_name,
        room_number: reservationData.room_number,
        hotel_confirmation: reservationData.hotel_confirmation || null,

        // Vehicle Info
        license_plate: reservationData.license_plate.toUpperCase(),
        vehicle_make: reservationData.vehicle_make || '',
        vehicle_model: reservationData.vehicle_model || '',
        vehicle_color: reservationData.vehicle_color || '',

        // Stay Details
        check_in_date: reservationData.check_in_date,
        check_out_date: reservationData.check_out_date,
        number_of_nights: this.calculateNights(
          reservationData.check_in_date,
          reservationData.check_out_date
        ),

        // Rate & Billing
        hotel_id: reservationData.hotel_id,
        hotel_name: reservationData.hotel_name,
        nightly_rate: reservationData.nightly_rate || this.defaultNightlyRate,
        rate_type: 'in_out',
        billing_method: reservationData.billing_method || 'room_bill', // room_bill, direct_bill, hotel_invoice

        // Status Tracking
        current_status: 'reserved', // reserved, checked_in, out, checked_out
        vehicle_location: null,

        // Movement History
        movements: [], // Track all ins/outs

        // Billing Tracking
        payment_status: 'pending', // pending, paid_up_to_date, invoiced, paid
        amount_due: 0,
        amount_paid: 0,

        // Metadata
        created_by: valetId,
        created_at: new Date().toISOString(),
        special_instructions: reservationData.special_instructions || ''
      };

      // Save to database
      const { data, error } = await supabase
        .from('hotel_in_out_reservations')
        .insert([reservation])
        .select()
        .single();

      if (error) throw error;

      console.log(`✅ Hotel reservation created: ${reservation.guest_name} - ${reservation.license_plate}`);

      return {
        success: true,
        reservation: data,
        message: `Guest ${reservation.guest_name} reserved for ${reservation.number_of_nights} nights at $${reservation.nightly_rate}/night`
      };

    } catch (error) {
      console.error('Failed to create hotel reservation:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to create reservation. Please try again.'
      };
    }
  }

  /**
   * Initial check-in: Guest arrives and delivers vehicle
   * Creates first movement record
   */
  async initialCheckIn(licensePlate, valetId, parkingLocation) {
    try {
      // Find reservation by license plate
      const reservation = await this.findReservationByPlate(licensePlate);

      if (!reservation) {
        return {
          success: false,
          error: 'NO_RESERVATION',
          message: `No reservation found for plate ${licensePlate}. Please create reservation first.`
        };
      }

      if (reservation.current_status !== 'reserved') {
        return {
          success: false,
          error: 'ALREADY_CHECKED_IN',
          message: `Guest ${reservation.guest_name} is already checked in.`
        };
      }

      // Create first movement record
      const movement = {
        type: 'initial_checkin',
        timestamp: new Date().toISOString(),
        valet_id: valetId,
        parking_location: parkingLocation,
        status: 'in' // Vehicle is now with valet
      };

      // Update reservation
      const movements = [...(reservation.movements || []), movement];

      const { data, error } = await supabase
        .from('hotel_in_out_reservations')
        .update({
          current_status: 'checked_in',
          vehicle_location: parkingLocation,
          movements: movements,
          updated_at: new Date().toISOString()
        })
        .eq('id', reservation.id)
        .select()
        .single();

      if (error) throw error;

      console.log(`🚗 Initial check-in: ${reservation.guest_name} (${licensePlate})`);

      return {
        success: true,
        reservation: data,
        message: `Welcome ${reservation.guest_name}! Vehicle parked at ${parkingLocation}`,
        display_message: `✅ Checked In\n${reservation.guest_name}\nRoom ${reservation.room_number}\n${reservation.number_of_nights} nights @ $${reservation.nightly_rate}/night`
      };

    } catch (error) {
      console.error('Failed to check in guest:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to check in. Please try again.'
      };
    }
  }

  /**
   * Guest requests vehicle (going out)
   * System recognizes returning guest - no new ticket needed
   */
  async guestRequestsVehicle(licensePlate, valetId) {
    try {
      // Find reservation by plate
      const reservation = await this.findReservationByPlate(licensePlate);

      if (!reservation) {
        return {
          success: false,
          error: 'NO_RESERVATION',
          message: `No reservation found for plate ${licensePlate}`
        };
      }

      if (reservation.current_status === 'out') {
        return {
          success: false,
          error: 'ALREADY_OUT',
          message: `Vehicle ${licensePlate} is already out with guest`
        };
      }

      // Create out movement record
      const movement = {
        type: 'guest_departure',
        timestamp: new Date().toISOString(),
        valet_id: valetId,
        parking_location: reservation.vehicle_location,
        status: 'out' // Guest now has vehicle
      };

      const movements = [...(reservation.movements || []), movement];

      const { data, error } = await supabase
        .from('hotel_in_out_reservations')
        .update({
          current_status: 'out',
          vehicle_location: null, // Not in our lot
          movements: movements,
          updated_at: new Date().toISOString()
        })
        .eq('id', reservation.id)
        .select()
        .single();

      if (error) throw error;

      console.log(`🚗 Guest departure: ${reservation.guest_name} (${licensePlate})`);

      return {
        success: true,
        reservation: data,
        message: `Vehicle delivered to ${reservation.guest_name}`,
        display_message: `✅ Vehicle Out\n${reservation.guest_name}\nRoom ${reservation.room_number}\nEnjoy your day!`
      };

    } catch (error) {
      console.error('Failed to deliver vehicle:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to deliver vehicle. Please try again.'
      };
    }
  }

  /**
   * Guest returns (coming back)
   * License plate scan recognizes them - welcome back!
   */
  async guestReturns(licensePlate, valetId, parkingLocation) {
    try {
      // Find reservation by plate
      const reservation = await this.findReservationByPlate(licensePlate);

      if (!reservation) {
        return {
          success: false,
          error: 'NO_RESERVATION',
          message: `No reservation found for plate ${licensePlate}`
        };
      }

      if (reservation.current_status !== 'out') {
        return {
          success: false,
          error: 'NOT_OUT',
          message: `Vehicle ${licensePlate} is not currently out`
        };
      }

      // Create return movement record
      const movement = {
        type: 'guest_return',
        timestamp: new Date().toISOString(),
        valet_id: valetId,
        parking_location: parkingLocation,
        status: 'in' // Vehicle back with valet
      };

      const movements = [...(reservation.movements || []), movement];

      const { data, error } = await supabase
        .from('hotel_in_out_reservations')
        .update({
          current_status: 'checked_in',
          vehicle_location: parkingLocation,
          movements: movements,
          updated_at: new Date().toISOString()
        })
        .eq('id', reservation.id)
        .select()
        .single();

      if (error) throw error;

      // Count number of trips for fun stats
      const tripCount = movements.filter(m => m.type === 'guest_departure').length;

      console.log(`🚗 Guest return: ${reservation.guest_name} (${licensePlate}) - Trip #${tripCount}`);

      return {
        success: true,
        reservation: data,
        message: `Welcome back ${reservation.guest_name}!`,
        display_message: `👋 Welcome Back!\n${reservation.guest_name}\nRoom ${reservation.room_number}\nTrip #${tripCount}\nParked at ${parkingLocation}`,
        is_returning_guest: true,
        trip_number: tripCount
      };

    } catch (error) {
      console.error('Failed to check in returning guest:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to check in. Please try again.'
      };
    }
  }

  /**
   * Final checkout: Guest checks out of hotel
   * Calculate total bill based on nights stayed
   */
  async finalCheckout(licensePlate, valetId) {
    try {
      const reservation = await this.findReservationByPlate(licensePlate);

      if (!reservation) {
        return {
          success: false,
          error: 'NO_RESERVATION',
          message: `No reservation found for plate ${licensePlate}`
        };
      }

      // If vehicle is out, they need to return it first
      if (reservation.current_status === 'out') {
        return {
          success: false,
          error: 'VEHICLE_OUT',
          message: `Vehicle ${licensePlate} is currently out. Guest must return vehicle before checkout.`
        };
      }

      // Calculate final bill
      const totalAmount = reservation.number_of_nights * reservation.nightly_rate;
      const tax = totalAmount * 0.09; // 9% tax
      const grandTotal = totalAmount + tax;

      // Create final movement record
      const movement = {
        type: 'final_checkout',
        timestamp: new Date().toISOString(),
        valet_id: valetId,
        parking_location: reservation.vehicle_location,
        status: 'checked_out'
      };

      const movements = [...(reservation.movements || []), movement];

      // Update reservation with final billing
      const { data, error } = await supabase
        .from('hotel_in_out_reservations')
        .update({
          current_status: 'checked_out',
          vehicle_location: null,
          movements: movements,
          amount_due: grandTotal,
          checked_out_at: new Date().toISOString(),
          checked_out_by: valetId,
          updated_at: new Date().toISOString()
        })
        .eq('id', reservation.id)
        .select()
        .single();

      if (error) throw error;

      // Count total trips
      const tripCount = movements.filter(m => m.type === 'guest_departure').length;

      console.log(`✅ Final checkout: ${reservation.guest_name} (${licensePlate}) - ${reservation.number_of_nights} nights, ${tripCount} trips`);

      return {
        success: true,
        reservation: data,
        billing: {
          nights: reservation.number_of_nights,
          nightly_rate: reservation.nightly_rate,
          subtotal: totalAmount,
          tax: tax,
          total: grandTotal,
          trips: tripCount
        },
        message: `Checkout complete for ${reservation.guest_name}`,
        display_message: `✅ Checkout Complete\n${reservation.guest_name}\n${reservation.number_of_nights} nights @ $${reservation.nightly_rate}/night\n${tripCount} trips\nTotal: $${grandTotal.toFixed(2)}`
      };

    } catch (error) {
      console.error('Failed to checkout guest:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to checkout. Please try again.'
      };
    }
  }

  /**
   * Generate hotel invoice (for hotel, not individual guest)
   * Includes all guests who checked out during billing period
   */
  async generateHotelInvoice(hotelId, startDate, endDate) {
    try {
      // Get all checked-out reservations for this hotel in date range
      const { data: reservations, error } = await supabase
        .from('hotel_in_out_reservations')
        .select('*')
        .eq('hotel_id', hotelId)
        .eq('current_status', 'checked_out')
        .gte('checked_out_at', startDate)
        .lte('checked_out_at', endDate)
        .order('checked_out_at', { ascending: true });

      if (error) throw error;

      if (!reservations || reservations.length === 0) {
        return {
          success: false,
          message: 'No checkouts found for this period'
        };
      }

      // Calculate totals
      const lineItems = reservations.map(res => {
        const subtotal = res.number_of_nights * res.nightly_rate;
        const trips = res.movements.filter(m => m.type === 'guest_departure').length;

        return {
          guest_name: res.guest_name,
          room_number: res.room_number,
          license_plate: res.license_plate,
          check_in_date: res.check_in_date,
          check_out_date: res.check_out_date,
          nights: res.number_of_nights,
          rate: res.nightly_rate,
          trips: trips,
          subtotal: subtotal
        };
      });

      const subtotal = parseFloat(lineItems.reduce((sum, item) => sum + item.subtotal, 0).toFixed(2));
      const taxRate = 0.09;
      const taxAmount = parseFloat((subtotal * taxRate).toFixed(2));
      const total = parseFloat((subtotal + taxAmount).toFixed(2));

      const invoice = {
        id: this.generateInvoiceId(),
        invoice_number: this.generateHotelInvoiceNumber(hotelId, endDate),
        hotel_id: hotelId,
        hotel_name: reservations[0].hotel_name,
        billing_period_start: startDate,
        billing_period_end: endDate,

        // Counts
        total_guests: lineItems.length,
        total_nights: lineItems.reduce((sum, item) => sum + item.nights, 0),
        total_trips: lineItems.reduce((sum, item) => sum + item.trips, 0),

        // Financial
        subtotal: subtotal,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        total_amount: total,

        // Details
        line_items: lineItems,

        // Status
        status: 'ready_for_payment',
        generated_at: new Date().toISOString()
      };

      // Save invoice
      const { data: savedInvoice, error: saveError } = await supabase
        .from('hotel_in_out_invoices')
        .insert([invoice])
        .select()
        .single();

      if (saveError) throw saveError;

      console.log(`📄 Hotel invoice generated: ${invoice.hotel_name} - ${lineItems.length} guests, $${total.toFixed(2)}`);

      return {
        success: true,
        invoice: savedInvoice,
        summary: {
          guests: lineItems.length,
          nights: invoice.total_nights,
          trips: invoice.total_trips,
          total: total
        },
        message: `Invoice generated for ${invoice.hotel_name}: ${lineItems.length} guests, $${total.toFixed(2)}`
      };

    } catch (error) {
      console.error('Failed to generate hotel invoice:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to generate invoice. Please try again.'
      };
    }
  }

  /**
   * Quick hotel guest setup (from Oobeo import)
   * Renaissance, Moxy, Heldrich all use this
   */
  async quickHotelSetup(hotelType, guestData, valetId) {
    const hotels = {
      renaissance: {
        hotel_id: 'HOTEL_RENAISSANCE',
        hotel_name: 'Renaissance Hotel',
        nightly_rate: 30.00,
        billing_method: 'hotel_invoice'
      },
      moxy: {
        hotel_id: 'HOTEL_MOXY',
        hotel_name: 'Moxy Hotel',
        nightly_rate: 30.00,
        billing_method: 'hotel_invoice'
      },
      heldrich: {
        hotel_id: 'HOTEL_HELDRICH',
        hotel_name: 'Heldrich Hotel',
        nightly_rate: 30.00,
        billing_method: 'hotel_invoice'
      }
    };

    const hotel = hotels[hotelType.toLowerCase()];
    if (!hotel) {
      return { success: false, message: 'Invalid hotel type' };
    }

    return await this.createHotelReservation({
      ...hotel,
      ...guestData
    }, valetId);
  }

  /**
   * Request luggage assistance (bellhop service)
   * Guest can request help with luggage when checking out
   */
  async requestLuggageAssistance(licensePlate, luggageNotes, valetId) {
    try {
      const reservation = await this.findReservationByPlate(licensePlate);

      if (!reservation) {
        return {
          success: false,
          error: 'NO_RESERVATION',
          message: `No reservation found for plate ${licensePlate}`
        };
      }

      // Check if we have capacity to help (not too busy)
      if (!reservation.bellhop_available) {
        return {
          success: false,
          error: 'UNAVAILABLE',
          message: 'Sorry, bellhop service is currently unavailable (too busy). We can deliver your vehicle to the front.'
        };
      }

      // Call database function to request assistance
      const { data, error } = await supabase
        .rpc('request_luggage_assistance', {
          p_reservation_id: reservation.id,
          p_luggage_notes: luggageNotes,
          p_bellhop_id: valetId
        });

      if (error) throw error;

      const result = data[0];

      if (!result.success) {
        return {
          success: false,
          message: result.message
        };
      }

      console.log(`🛎️ Luggage assistance requested: ${reservation.guest_name} - Room ${reservation.room_number}`);

      return {
        success: true,
        message: `Bellhop assigned! We'll come up to Room ${reservation.room_number} to assist with your luggage.`,
        display_message: `🛎️ Bellhop Service\n${reservation.guest_name}\nRoom ${reservation.room_number}\n\nWe'll be right up to help with your luggage!`,
        bellhop_assigned: result.bellhop_assigned
      };

    } catch (error) {
      console.error('Failed to request luggage assistance:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to request assistance. Please try again.'
      };
    }
  }

  /**
   * Record daily charge (when guest uses in/out service)
   * Optional: Charge daily instead of waiting for checkout
   */
  async recordDailyCharge(licensePlate, amount, description, paymentMethod = 'pending') {
    try {
      const reservation = await this.findReservationByPlate(licensePlate);

      if (!reservation) {
        return {
          success: false,
          error: 'NO_RESERVATION',
          message: `No reservation found for plate ${licensePlate}`
        };
      }

      // Record the charge
      const { data, error } = await supabase
        .rpc('record_daily_charge', {
          p_reservation_id: reservation.id,
          p_charge_date: new Date().toISOString().split('T')[0],
          p_amount: amount,
          p_description: description,
          p_payment_method: paymentMethod
        });

      if (error) throw error;

      console.log(`💳 Daily charge recorded: ${reservation.guest_name} - $${amount}`);

      return {
        success: true,
        charge: data,
        message: `Charge recorded: $${amount} - ${description}`
      };

    } catch (error) {
      console.error('Failed to record daily charge:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to record charge. Please try again.'
      };
    }
  }

  /**
   * Process payment (either direct or to hotel bill)
   * Guest can choose to pay directly or add to room bill
   */
  async processPayment(licensePlate, amount, paymentMethod, valetId) {
    try {
      const reservation = await this.findReservationByPlate(licensePlate);

      if (!reservation) {
        return {
          success: false,
          error: 'NO_RESERVATION',
          message: `No reservation found for plate ${licensePlate}`
        };
      }

      // Process payment via database function
      const { data, error } = await supabase
        .rpc('process_hotel_payment', {
          p_reservation_id: reservation.id,
          p_amount: amount,
          p_payment_method: paymentMethod, // 'direct' or 'hotel_bill'
          p_processed_by: valetId
        });

      if (error) throw error;

      const result = data[0];

      if (!result.success) {
        return {
          success: false,
          message: result.message
        };
      }

      const paymentTypeLabel = paymentMethod === 'direct' ? 'paid directly' : 'charged to room bill';

      console.log(`💳 Payment processed: ${reservation.guest_name} - $${amount} ${paymentTypeLabel}`);

      return {
        success: true,
        message: result.message,
        remaining_balance: result.remaining_balance,
        display_message: `✅ Payment Processed\n$${amount.toFixed(2)} ${paymentTypeLabel}\nRemaining: $${result.remaining_balance.toFixed(2)}`
      };

    } catch (error) {
      console.error('Failed to process payment:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to process payment. Please try again.'
      };
    }
  }

  /**
   * Generate aggregate invoice for hotel (not guest)
   * Includes all guests who charged to hotel bill in period
   */
  async generateAggregateHotelInvoice(hotelId, startDate, endDate) {
    try {
      // Call database function to generate invoice
      const { data, error } = await supabase
        .rpc('generate_hotel_invoice', {
          p_hotel_id: hotelId,
          p_start_date: startDate,
          p_end_date: endDate
        });

      if (error) throw error;

      const invoiceId = data;

      // Retrieve the generated invoice
      const { data: invoice, error: fetchError } = await supabase
        .from('hotel_in_out_invoices')
        .select('*')
        .eq('id', invoiceId)
        .single();

      if (fetchError) throw fetchError;

      console.log(`📄 Aggregate hotel invoice generated: ${invoice.hotel_name} - $${invoice.total_amount.toFixed(2)}`);

      return {
        success: true,
        invoice: invoice,
        message: `Invoice generated for ${invoice.hotel_name}: ${invoice.total_guests} guests, $${invoice.total_amount.toFixed(2)}`,
        display_message: `📄 Hotel Invoice\n${invoice.hotel_name}\n${invoice.total_guests} guests\n${invoice.total_nights} nights\nTotal: $${invoice.total_amount.toFixed(2)}`
      };

    } catch (error) {
      console.error('Failed to generate aggregate hotel invoice:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to generate invoice. Please try again.'
      };
    }
  }

  /**
   * Get pending hotel billing (charges that need invoicing)
   */
  async getPendingHotelBilling(hotelId = null) {
    try {
      let query = supabase.from('hotel_billing_pending').select('*');

      if (hotelId) {
        query = query.eq('hotel_id', hotelId);
      }

      const { data, error } = await query;

      if (error) throw error;

      return {
        success: true,
        pending_invoices: data,
        total_hotels: data.length,
        total_amount: data.reduce((sum, h) => sum + parseFloat(h.total_to_bill_hotel || 0), 0)
      };

    } catch (error) {
      console.error('Failed to get pending hotel billing:', error);
      return {
        success: false,
        error: error.message,
        message: 'Failed to retrieve pending billing.'
      };
    }
  }

  /**
   * Helper Methods
   */

  async findReservationByPlate(licensePlate) {
    const { data, error } = await supabase
      .from('hotel_in_out_reservations')
      .select('*')
      .eq('license_plate', licensePlate.toUpperCase())
      .neq('current_status', 'checked_out')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    return error ? null : data;
  }

  async findActiveGuestByPlate(licensePlate) {
    const { data, error } = await supabase
      .from('hotel_in_out_reservations')
      .select('*')
      .eq('license_plate', licensePlate.toUpperCase())
      .in('current_status', ['reserved', 'checked_in', 'out'])
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    return error ? null : data;
  }

  async getReservationById(reservationId) {
    const { data, error } = await supabase
      .from('hotel_in_out_reservations')
      .select('*')
      .eq('id', reservationId)
      .single();

    if (error) {
      console.error('Failed to get reservation by ID:', error);
      throw new Error(error.message);
    }

    return data;
  }

  calculateNights(checkInDate, checkOutDate) {
    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);
    const diffTime = Math.abs(checkOut - checkIn);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  }

  generateReservationId() {
    return `HIO_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  generateInvoiceId() {
    return `HINV_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  generateHotelInvoiceNumber(hotelId, endDate) {
    const date = new Date(endDate).toISOString().split('T')[0].replace(/-/g, '');
    const shortHotelId = hotelId.replace('HOTEL_', '').substr(0, 4);
    return `HINV-${shortHotelId}-${date}`;
  }
}

export default HotelInOutService;
