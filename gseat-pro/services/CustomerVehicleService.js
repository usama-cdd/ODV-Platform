import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

/**
 * CustomerVehicleService - Manages customer and vehicle registry lookups
 *
 * Features:
 * - Lookup customers by phone number
 * - Lookup vehicles by license plate
 * - Auto-populate ticket data from registry
 * - Track customer and vehicle visit history
 * - Support for multi-owner vehicles
 */
class CustomerVehicleService {
  /**
   * Look up customer by phone number
   * Returns customer data if found, including their vehicles
   */
  async lookupCustomerByPhone(phone) {
    try {
      logger.debug(`🔍 Looking up customer by phone: ${phone}`);

      const { data: customer, error } = await supabase
        .from('customers')
        .select(`
          *,
          vehicle_owners (
            vehicle:vehicles (*)
          )
        `)
        .eq('phone', phone)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // Not found - this is normal for new customers
          logger.debug('Customer not found - new customer');
          return null;
        }
        throw error;
      }

      logger.debug(`✅ Found customer: ${customer.name || 'Unknown'} with ${customer.vehicle_owners?.length || 0} vehicles`);
      return customer;
    } catch (error) {
      logger.error('Error looking up customer:', error);
      return null;
    }
  }

  /**
   * Look up vehicle by license plate
   * Returns vehicle data if found, including all owners
   */
  async lookupVehicleByPlate(licensePlate) {
    try {
      logger.debug(`🔍 Looking up vehicle by plate: ${licensePlate}`);

      const { data: vehicle, error } = await supabase
        .from('vehicles')
        .select(`
          *,
          make_info:vehicle_makes(*),
          vehicle_owners (
            customer:customers (*)
          )
        `)
        .eq('license_plate', licensePlate)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // Not found - this is normal for new vehicles
          logger.debug('Vehicle not found - new vehicle');
          return null;
        }
        throw error;
      }

      logger.debug(`✅ Found vehicle: ${vehicle.make} ${vehicle.model} with ${vehicle.vehicle_owners?.length || 0} owners`);
      return vehicle;
    } catch (error) {
      logger.error('Error looking up vehicle:', error);
      return null;
    }
  }

  /**
   * Get complete ticket data by looking up phone and plate
   * This is the main function to use when creating a ticket
   */
  async getTicketDataFromPlateAndPhone(licensePlate, phone) {
    try {
      logger.debug(`🎫 Getting ticket data for plate: ${licensePlate}, phone: ${phone}`);

      const [customer, vehicle] = await Promise.all([
        phone ? this.lookupCustomerByPhone(phone) : null,
        licensePlate ? this.lookupVehicleByPlate(licensePlate) : null,
      ]);

      const result = {
        isReturningCustomer: !!customer,
        isKnownVehicle: !!vehicle,
        customer: customer ? {
          id: customer.id,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          totalVisits: customer.total_visits,
          lastVisit: customer.last_visit_at,
          preferredContact: customer.preferred_contact_method,
          notes: customer.notes,
        } : null,
        vehicle: vehicle ? {
          id: vehicle.id,
          licensePlate: vehicle.license_plate,
          make: vehicle.make,
          model: vehicle.model,
          color: vehicle.color,
          year: vehicle.year,
          totalVisits: vehicle.total_visits,
          lastVisit: vehicle.last_visit_at,
          primaryPhoto: vehicle.primary_photo_url,
          logo: vehicle.make_info?.logo_svg,
          notes: vehicle.notes,
          isFlagged: vehicle.is_flagged,
          flagReason: vehicle.flag_reason,
        } : null,
        relationship: null,
      };

      // Check if customer and vehicle are linked
      if (customer && vehicle) {
        const link = vehicle.vehicle_owners?.find(
          vo => vo.customer.id === customer.id
        );
        if (link) {
          result.relationship = {
            isPrimaryOwner: link.is_primary_owner,
            relationship: link.relationship,
          };
        }
      }

      logger.debug(`📊 Ticket data lookup complete:`, {
        returning: result.isReturningCustomer,
        known: result.isKnownVehicle,
        linked: !!result.relationship,
      });

      return result;
    } catch (error) {
      logger.error('Error getting ticket data:', error);
      throw error;
    }
  }

  /**
   * Create or update customer
   */
  async upsertCustomer(customerData) {
    try {
      const { data, error } = await supabase
        .from('customers')
        .upsert({
          phone: customerData.phone,
          name: customerData.name,
          email: customerData.email,
          preferred_contact_method: customerData.preferredContact,
          notes: customerData.notes,
        }, {
          onConflict: 'phone',
        })
        .select()
        .single();

      if (error) throw error;

      logger.debug(`✅ Upserted customer: ${data.name || data.phone}`);
      return data;
    } catch (error) {
      logger.error('Error upserting customer:', error);
      throw error;
    }
  }

  /**
   * Create or update vehicle
   */
  async upsertVehicle(vehicleData) {
    try {
      // Try to find make_id if make is provided
      let makeId = null;
      if (vehicleData.make) {
        const { data: makeInfo } = await supabase
          .from('vehicle_makes')
          .select('id')
          .or(`make_name.ilike.%${vehicleData.make}%,normalized_name.ilike.%${vehicleData.make.toLowerCase().replace(/[^a-z0-9]/g, '')}%`)
          .limit(1)
          .single();

        makeId = makeInfo?.id;
      }

      const { data, error } = await supabase
        .from('vehicles')
        .upsert({
          license_plate: vehicleData.licensePlate,
          make: vehicleData.make,
          model: vehicleData.model,
          color: vehicleData.color,
          year: vehicleData.year,
          state: vehicleData.state,
          vin: vehicleData.vin,
          primary_photo_url: vehicleData.primaryPhoto,
          notes: vehicleData.notes,
          make_id: makeId,
        }, {
          onConflict: 'license_plate',
        })
        .select()
        .single();

      if (error) throw error;

      logger.debug(`✅ Upserted vehicle: ${data.license_plate}`);
      return data;
    } catch (error) {
      logger.error('Error upserting vehicle:', error);
      throw error;
    }
  }

  /**
   * Link customer to vehicle
   */
  async linkCustomerToVehicle(customerId, vehicleId, isPrimary = true, relationship = 'owner') {
    try {
      const { data, error } = await supabase
        .from('vehicle_owners')
        .upsert({
          customer_id: customerId,
          vehicle_id: vehicleId,
          is_primary_owner: isPrimary,
          relationship: relationship,
        }, {
          onConflict: 'vehicle_id,customer_id',
        })
        .select()
        .single();

      if (error) throw error;

      logger.debug(`✅ Linked customer to vehicle`);
      return data;
    } catch (error) {
      logger.error('Error linking customer to vehicle:', error);
      throw error;
    }
  }

  /**
   * Get customer visit history
   */
  async getCustomerHistory(customerId, limit = 10) {
    try {
      const { data, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Error getting customer history:', error);
      return [];
    }
  }

  /**
   * Get vehicle history
   */
  async getVehicleHistory(vehicleId, limit = 10) {
    try {
      const { data, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('vehicle_id', vehicleId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Error getting vehicle history:', error);
      return [];
    }
  }

  /**
   * Search customers by name, phone, or email
   */
  async searchCustomers(query, limit = 10) {
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .or(`name.ilike.%${query}%,phone.ilike.%${query}%,email.ilike.%${query}%`)
        .limit(limit);

      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Error searching customers:', error);
      return [];
    }
  }

  /**
   * Search vehicles by plate, make, model, or color
   */
  async searchVehicles(query, limit = 10) {
    try {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*, make_info:vehicle_makes(*)')
        .or(`license_plate.ilike.%${query}%,make.ilike.%${query}%,model.ilike.%${query}%,color.ilike.%${query}%`)
        .limit(limit);

      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Error searching vehicles:', error);
      return [];
    }
  }

  /**
   * Get all vehicles for a customer
   */
  async getCustomerVehicles(customerId) {
    try {
      const { data, error } = await supabase
        .from('vehicle_owners')
        .select('vehicle:vehicles(*, make_info:vehicle_makes(*))')
        .eq('customer_id', customerId);

      if (error) throw error;

      return data.map(vo => vo.vehicle);
    } catch (error) {
      logger.error('Error getting customer vehicles:', error);
      return [];
    }
  }

  /**
   * Get all owners for a vehicle
   */
  async getVehicleOwners(vehicleId) {
    try {
      const { data, error } = await supabase
        .from('vehicle_owners')
        .select('customer:customers(*), is_primary_owner, relationship')
        .eq('vehicle_id', vehicleId);

      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Error getting vehicle owners:', error);
      return [];
    }
  }
}

// Export singleton instance
export default new CustomerVehicleService();
