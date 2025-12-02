/**
 * Shared Equipment Service Adapter for GSEAT Pro
 * Uses the shared equipment service logic with mobile-compatible imports
 */

import { supabase } from '../utils/supabase';

export class EquipmentService {
  constructor() {
    this.tableName = 'equipment'; // Use base table directly
  }

  // Equipment Categories
  static CATEGORIES = {
    SIGNAGE: 'signage',
    TRAFFIC_CONTROL: 'traffic_control',
    PODIUMS: 'podiums',
    EVENT_EQUIPMENT: 'event_equipment',
    ACCESS: 'access',
    WEATHER: 'weather'
  };

  // Equipment Status
  static STATUSES = {
    AVAILABLE: 'available',
    IN_USE: 'in_use',
    CHECKED_OUT: 'checked_out',
    MAINTENANCE: 'maintenance',
    LOST: 'lost',
    RETIRED: 'retired'
  };

  // Equipment Condition
  static CONDITIONS = {
    EXCELLENT: 'excellent',
    GOOD: 'good',
    FAIR: 'fair',
    POOR: 'poor',
    DAMAGED: 'damaged'
  };

  /**
   * Get equipment by location (most equipment is stationary)
   */
  async getEquipmentByLocation(locationId, filters = {}) {
    try {
      let query = supabase
        .from(this.tableName)
        .select('*')
        .eq('location_id', locationId);

      if (filters.category) {
        query = query.eq('type', filters.category); // Use 'type' field
      }

      if (filters.status) {
        query = query.eq('status', filters.status);
      }

      const { data, error } = await query.order('type', { ascending: true });

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      return { data: [], error: error.message };
    }
  }

  /**
   * Create equipment with location assignment
   */
  async createEquipment(equipmentData) {
    try {
      const newEquipment = {
        ...equipmentData,
        status: equipmentData.status || EquipmentService.STATUSES.AVAILABLE,
        condition: equipmentData.condition || EquipmentService.CONDITIONS.GOOD,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from(this.tableName)
        .insert(newEquipment)
        .select()
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  /**
   * Update equipment
   */
  async updateEquipment(equipmentId, updates) {
    try {
      const { data, error } = await supabase
        .from(this.tableName)
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('id', equipmentId)
        .select()
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  /**
   * Search equipment by name, type, or tracking ID
   */
  async searchEquipment(query, locationId = null) {
    try {
      let supabaseQuery = supabase
        .from(this.tableName)
        .select('*');

      if (query) {
        supabaseQuery = supabaseQuery.or(
          `name.ilike.%${query}%,type.ilike.%${query}%,current_location.ilike.%${query}%`
        );
      }

      if (locationId) {
        supabaseQuery = supabaseQuery.eq('location_id', locationId);
      }

      const { data, error } = await supabaseQuery
        .order('name')
        .limit(50);

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      return { data: [], error: error.message };
    }
  }

  /**
   * Get equipment inventory
   */
  async getEquipmentInventory(filters = {}) {
    try {
      let query = supabase
        .from(this.tableName)
        .select('*');

      if (filters.status) {
        query = query.eq('status', filters.status);
      }

      if (filters.category) {
        query = query.eq('type', filters.category); // type field in actual schema
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;

      // Manually fetch location data if needed
      const equipmentWithLocations = await Promise.all((data || []).map(async (item) => {
        if (item.location_id) {
          try {
            const { data: location, error: locError } = await supabase
              .from('locations')
              .select('name, address')
              .eq('id', item.location_id)
              .maybeSingle(); // Use maybeSingle instead of single

            if (!locError && location) {
              return { ...item, location };
            }
          } catch (err) {
            // Location not found, continue without it
            console.warn('Location not found for equipment:', item.id);
          }
        }
        return item;
      }));

      return { data: equipmentWithLocations, error: null };
    } catch (error) {
      return { data: [], error: error.message };
    }
  }

  /**
   * Create equipment request
   */
  async createEquipmentRequest(requestData) {
    try {
      const request = {
        ...requestData,
        status: 'pending',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('equipment_requests')
        .insert(request)
        .select()
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  /**
   * Get equipment requests for user
   */
  async getEquipmentRequests(userId, filters = {}) {
    try {
      let query = supabase
        .from('equipment_requests')
        .select('*')
        .eq('requester_id', userId);

      if (filters.status) {
        query = query.eq('status', filters.status);
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      return { data: [], error: error.message };
    }
  }

  /**
   * Update equipment request status
   */
  async updateEquipmentRequestStatus(requestId, status, notes = '') {
    try {
      const { data, error } = await supabase
        .from('equipment_requests')
        .update({
          status,
          notes,
          updated_at: new Date().toISOString()
        })
        .eq('id', requestId)
        .select()
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  /**
   * Delete equipment
   */
  async deleteEquipment(equipmentId) {
    try {
      const { error } = await supabase
        .from(this.tableName)
        .delete()
        .eq('id', equipmentId);

      if (error) throw error;
      return { data: true, error: null };
    } catch (error) {
      return { data: false, error: error.message };
    }
  }
}

export default new EquipmentService();
