/**
 * ParkingLocationService - Manages parking location data and layout
 */
import {supabase} from '../config/supabaseConfig';

class ParkingLocationService {
  /**
   * Get parking layout (zones, spots) for a location
   * @param {string} locationId - Location identifier
   * @returns {Promise<Object>} Parking layout with zones
   */
  static async getParkingLayout(locationId) {
    try {
      const {data, error} = await supabase
        .from('parking_zones')
        .select('*')
        .eq('location_id', locationId)
        .eq('is_active', true)
        .order('zone_code');

      if (error) {
        console.error('[ParkingLocationService] Error loading parking zones:', error);
        return {zones: null}; // Return null to use default zones
      }

      // Transform database format to component format
      const zones = data
        .map(zone => ({
          id: zone.id,
          name: zone.zone_name,
          color: zone.zone_color,
          coordinates: zone.zone_coordinates
            ? zone.zone_coordinates.map(coord => ({
                latitude: coord.latitude,
                longitude: coord.longitude,
              }))
            : null,
        }))
        .filter(zone => zone.coordinates !== null); // Only return zones with coordinates

      console.log(`[ParkingLocationService] Loaded ${zones.length} parking zones for location ${locationId}`);

      return {zones: zones.length > 0 ? zones : null};
    } catch (err) {
      console.error('[ParkingLocationService] Error in getParkingLayout:', err);
      return {zones: null}; // Return null to use default zones
    }
  }

  /**
   * Get nearby parked vehicles with coordinates
   * @param {string} locationId - Location identifier
   * @returns {Promise<Array>} Array of parked vehicle markers
   */
  static async getNearbyParkedVehicles(locationId) {
    try {
      const {data, error} = await supabase
        .from('tickets')
        .select(`
          id,
          vehicle_make,
          vehicle_model,
          parking_coordinates,
          parking_location,
          parking_spot,
          parked_by,
          parker:parked_by(id, name, display_name)
        `)
        .eq('location_id', locationId)
        .in('status', ['parked', 'requested'])
        .not('parking_coordinates', 'is', null);

      if (error) {
        console.error('[ParkingLocationService] Error loading parked vehicles:', error);
        return [];
      }

      // Transform to marker format
      const spots = data.map(ticket => ({
        id: ticket.id,
        coordinates: {
          latitude: ticket.parking_coordinates.latitude,
          longitude: ticket.parking_coordinates.longitude,
        },
        vehicleMake: ticket.vehicle_make,
        vehicleModel: ticket.vehicle_model,
        valetName: ticket.parker?.display_name || ticket.parker?.name || 'Unknown',
        spot: ticket.parking_spot,
        zone: ticket.parking_location,
      }));

      console.log(`[ParkingLocationService] Loaded ${spots.length} parked vehicles for location ${locationId}`);

      return spots;
    } catch (err) {
      console.error('[ParkingLocationService] Error in getNearbyParkedVehicles:', err);
      return [];
    }
  }
}

export default ParkingLocationService;
