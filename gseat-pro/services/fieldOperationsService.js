// 📂 /valet-pro/services/fieldOperationsService.js
// Field Operations Enhancement Service - Location-aware features and field optimizations

import RNLocation from 'react-native-location';
import {Alert} from 'react-native';
import BricksOSService from './bricksOSService';
import AdvancedCacheService from './advancedCacheService';
import logger from '../utils/logger/LoggerService.js';

/**
 * Field Operations Service - Advanced field-specific features
 * Provides location-aware operations, proximity detection, and field optimizations
 */
class FieldOperationsService {
  constructor() {
    this.currentLocation = null;
    this.watchId = null;
    this.locationUpdateCallbacks = [];
    this.nearbyTickets = [];
    this.workZones = [];
    this.isTrackingLocation = false;

    // Field operation thresholds
    this.PROXIMITY_THRESHOLD = 50; // meters
    this.ZONE_RADIUS = 100; // meters
    this.LOCATION_UPDATE_INTERVAL = 10000; // 10 seconds
  }

  /**
   * Initialize field operations with location permissions
   */
  async initialize() {
    try {
      logger.debug('🏗️ Initializing Field Operations Service...');

      RNLocation.configure({
        desiredAccuracy: {
          ios: 'best',
          android: 'balancedPowerAccuracy',
        },
        distanceFilter: 10,
        interval: this.LOCATION_UPDATE_INTERVAL,
        fastestInterval: this.LOCATION_UPDATE_INTERVAL / 2,
      });

      const hasPermission = await RNLocation.requestPermission({
        ios: 'whenInUse',
        android: {
          detail: 'fine',
        },
      });

      if (!hasPermission) {
        logger.debug('❌ Location permission denied');
        Alert.alert(
      'Location Required',
      'Location access is required for field operations like proximity alerts and location-based features.',
      [
            {text: 'Cancel', style: 'cancel'},
            {text: 'Request Again', onPress: () => this.initialize()},
          ],
        );
        return false;
      }

      // Get initial location
      const location = await RNLocation.getLatestLocation({
        timeout: this.LOCATION_UPDATE_INTERVAL,
      });

      if (location) {
        this.currentLocation = {
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy ?? null,
          timestamp: location.timestamp ?? Date.now(),
        };
      }

      if (this.currentLocation) {
        logger.debug('📍 Initial location acquired:', this.currentLocation);
      } else {
        logger.debug('⚠️ Initial location unavailable');
      }

      // Load work zones for current location
      await this.loadWorkZones();

      // Start location tracking
      this.startLocationTracking();

      logger.debug('✅ Field Operations Service initialized');
      return true;
    } catch (error) {
      logger.error('❌ Field Operations initialization failed:', error);
      return false;
    }
  }

  /**
   * Start location tracking for field operations
   */
  async startLocationTracking() {
    if (this.isTrackingLocation) {return;}

    try {
      this.isTrackingLocation = true;
      logger.debug('📍 Starting location tracking for field operations...');

      this.watchId = RNLocation.subscribeToLocationUpdates(locations => {
        if (locations && locations.length > 0) {
          this.handleLocationUpdate(locations[0]);
        }
      });

      logger.debug('✅ Location tracking started');

    } catch (error) {
      logger.error('❌ Location tracking failed:', error);
      this.isTrackingLocation = false;
    }
  }

  /**
   * Stop location tracking
   */
  stopLocationTracking() {
    if (this.watchId) {
      if (typeof this.watchId === 'function') {
        this.watchId();
      } else if (this.watchId.remove) {
        this.watchId.remove();
      }
      this.watchId = null;
      this.isTrackingLocation = false;
      logger.debug('⏹️ Location tracking stopped');
    }
  }

  /**
   * Handle location updates
   */
  async handleLocationUpdate(location) {
    if (!location) {
      return;
    }

    const latitude = location.latitude ?? location.coords?.latitude;
    const longitude = location.longitude ?? location.coords?.longitude;

    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      logger.debug('⚠️ Received location update without coordinates');
      return;
    }

    const newLocation = {
      latitude,
      longitude,
      accuracy: location.accuracy ?? location.coords?.accuracy ?? null,
      timestamp: location.timestamp ? Number(location.timestamp) : Date.now(),
    };

    // Calculate distance moved
    const distanceMoved = this.calculateDistance(
      this.currentLocation,
      newLocation,
    );

    this.currentLocation = newLocation;

    // Notify callbacks
    this.locationUpdateCallbacks.forEach(callback => {
      try {
        callback(newLocation, distanceMoved);
      } catch (error) {
        logger.error('❌ Location callback error:', error);
      }
    });

    // Check for proximity alerts
    await this.checkProximityAlerts();

    // Update nearby tickets
    await this.updateNearbyTickets();

    logger.debug(`📍 Location updated (moved ${distanceMoved.toFixed(1)}m)`);
  }

  /**
   * Add location update callback
   */
  addLocationUpdateCallback(callback) {
    this.locationUpdateCallbacks.push(callback);

    return () => {
      const index = this.locationUpdateCallbacks.indexOf(callback);
      if (index > -1) {
        this.locationUpdateCallbacks.splice(index, 1);
      }
    };
  }

  /**
   * Get nearby tickets based on current location
   */
  async getNearbyTickets(radiusMeters = this.ZONE_RADIUS) {
    if (!this.currentLocation) {
      logger.debug('⚠️ No current location for nearby tickets');
      return [];
    }

    try {
      // Get all tickets with location data
      const allTickets = await BricksOSService.getTickets(null, 200);

      const nearbyTickets = allTickets
        .filter(ticket => {
          if (
            !ticket.location ||
            !ticket.location.latitude ||
            !ticket.location.longitude
          ) {
            return false;
          }

          const distance = this.calculateDistance(
            this.currentLocation,
            ticket.location,
          );

          return distance <= radiusMeters;
        })
        .map(ticket => ({
          ...ticket,
          distanceFromUser: this.calculateDistance(
            this.currentLocation,
            ticket.location,
          ),
        }))
        .sort((a, b) => a.distanceFromUser - b.distanceFromUser);

      logger.debug(`🎯 Found ${nearbyTickets.length} nearby tickets within ${radiusMeters}m`,
);
 );
      return nearbyTickets;

    } catch (error) {
      logger.error('❌ Error getting nearby tickets:', error);
      return [];
    }
  }

  /**
   * Update nearby tickets cache
   */
  async updateNearbyTickets() {
    try {
      this.nearbyTickets = await this.getNearbyTickets();

      // Cache nearby tickets for offline use
      await AdvancedCacheService.getCachedData(
        'nearbyTickets',
        () => Promise.resolve(this.nearbyTickets),
        {maxAge: 2 * 60 * 1000, priority: 'high'}, // 2 minutes
      );

    } catch (error) {
      logger.error('❌ Error updating nearby tickets:', error);
    }
  }

  /**
   * Check for proximity alerts
   */
  async checkProximityAlerts() {
    if (!this.currentLocation || this.nearbyTickets.length === 0) {return;}

    const urgentTickets = this.nearbyTickets.filter(ticket => {
      return (
        ticket.distanceFromUser <= this.PROXIMITY_THRESHOLD &&
        (ticket.status === 'requested' || ticket.priority === 'high')
      );
    });

    if (urgentTickets.length > 0) {
      const ticket = urgentTickets[0]; // Closest urgent ticket

      logger.debug(
        `🚨 Proximity alert: ${
          ticket.displayStatus
        } ticket ${ticket.distanceFromUser.toFixed(0)}m away`,

      // Add to sync queue for logging
      await AdvancedCacheService.addToSyncQueue(
        'proximityAlert',
        {
          ticketId: ticket.id,
          distance: ticket.distanceFromUser,
          timestamp: Date.now(),
          location: this.currentLocation,
        },
        {priority: 'normal'},
      );
    }
  }

  /**
   * Load work zones for location-based operations
   */
  async loadWorkZones() {
    try {
      // This would typically load from BricksOS or a configuration service
      this.workZones = [
        {
          id: 'main-entrance',
          name: 'Main Entrance',
          center: {latitude: 40.7128, longitude: -74.006}, // Example coordinates
          radius: 50,
          type: 'pickup',
        },
        {
          id: 'vip-section',
          name: 'VIP Section',
          center: {latitude: 40.713, longitude: -74.0058},
          radius: 30,
          type: 'vip',
        }
      ];

      logger.debug(`📍 Loaded ${this.workZones.length} work zones`);
    } catch (error) {
      logger.error('❌ Error loading work zones:', error);
    }
  }

  /**
   * Get current work zone based on location
   */
  getCurrentWorkZone() {
    if (!this.currentLocation) {return null;}

    for (const zone of this.workZones) {
      const distance = this.calculateDistance(
        this.currentLocation,
        zone.center,
      );
      if (distance <= zone.radius) {
        return {
          ...zone,
          distanceFromCenter: distance,
        };
      }
    }

    return null;
  }

  /**
   * Calculate distance between two coordinates (Haversine formula)
   */
  calculateDistance(point1, point2) {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (point1.latitude * Math.PI) / 180;
    const φ2 = (point2.latitude * Math.PI) / 180;
    const Δφ = ((point2.latitude - point1.latitude) * Math.PI) / 180;
    const Δλ = ((point2.longitude - point1.longitude) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  }

  /**
   * Get location-optimized assignments
   */
  async getLocationOptimizedAssignments() {
    if (!this.currentLocation) {
      logger.debug('⚠️ No location available for optimization');
      return await BricksOSService.getAssignments();
    }

    try {
      const assignments = await BricksOSService.getAssignments(100, {
        priority: 'high',

      // Add distance and sort by proximity
      const optimizedAssignments = assignments
        .map(assignment => {
          if (
            assignment.location &&
            assignment.location.latitude &&
            assignment.location.longitude
          ) {
            assignment.distanceFromUser = this.calculateDistance(
              this.currentLocation,
              assignment.location,
            );
          } else {
            assignment.distanceFromUser = Infinity; // Unknown locations go to end
          }
          return assignment;
        })
        .sort((a, b) => {
          // Sort by priority first, then distance
          if (a.priority === 'high' && b.priority !== 'high') {return -1;}
          if (b.priority === 'high' && a.priority !== 'high') {return 1;}
          return a.distanceFromUser - b.distanceFromUser;
        });

      logger.debug(`🎯 Optimized ${optimizedAssignments.length} assignments by location`,
);
 );
      return optimizedAssignments;

    } catch (error) {
      logger.error('❌ Error getting location-optimized assignments:', error);
      return await BricksOSService.getAssignments();
    }
  }

  /**
   * Quick action for nearby operations
   */
  async performQuickAction(action, targetLocation = null) {
    const location = targetLocation || this.currentLocation;

    if (!location) {
      throw new Error('No location available for quick action');
    }

    logger.debug(`⚡ Performing quick action: ${action}`);

    switch (action) {
      case 'checkInLocation':
        return await this.checkInAtLocation(location);

      case 'reportIssue':
        return await this.reportLocationIssue(location);

      case 'requestBackup':
        return await this.requestBackupAtLocation(location);

      default:
        throw new Error(`Unknown quick action: ${action}`);
    }
  }

  /**
   * Check in at current location
   */
  async checkInAtLocation(location) {
    const workZone = this.getCurrentWorkZone();

    const checkInData = {
      location,
      workZone: workZone?.id || null,
      timestamp: Date.now(),
      accuracy: location.accuracy,
    };

    // Add to sync queue
    await AdvancedCacheService.addToSyncQueue('locationCheckIn', checkInData, {
      priority: 'high',
    });

    logger.debug('✅ Location check-in queued for sync');
    return checkInData;
  }

  /**
   * Report issue at location
   */
  async reportLocationIssue(location, issueType = 'general', description = '') {
    const issueData = {
      location,
      issueType,
      description,
      timestamp: Date.now(),
      severity: 'medium',
    };

    // Add to sync queue
    await AdvancedCacheService.addToSyncQueue('reportIssue', issueData, {
      priority: 'high',
    });

    logger.debug('🚨 Issue report queued for sync');
    return issueData;
  }

  /**
   * Request backup at location
   */
  async requestBackupAtLocation(location, urgency = 'normal') {
    const backupRequest = {
      location,
      urgency,
      requestedBy: 'current_user', // Would be actual user ID
      timestamp: Date.now(),
      workZone: this.getCurrentWorkZone()?.id || null,
    };

    // Add to sync queue with high priority
    await AdvancedCacheService.addToSyncQueue('requestBackup', backupRequest, {
      priority: 'high',
    });

    logger.debug('🆘 Backup request queued for sync');
    return backupRequest;
  }

  /**
   * Get field operation statistics
   */
  getFieldStats() {
    const currentZone = this.getCurrentWorkZone();

    return {
      currentLocation: this.currentLocation,
      currentWorkZone: currentZone,
      nearbyTicketsCount: this.nearbyTickets.length,
      isTrackingLocation: this.isTrackingLocation,
      workZonesAvailable: this.workZones.length,
      locationAccuracy: this.currentLocation?.accuracy || null,
      lastLocationUpdate: this.currentLocation?.timestamp || null,
    };
  }

  /**
   * Cleanup resources
   */
  cleanup() {
    this.stopLocationTracking();
    this.locationUpdateCallbacks = [];
    this.nearbyTickets = [];
    logger.debug('🧹 Field Operations Service cleaned up');
  }
}

// Export singleton instance
export default new FieldOperationsService();
)
)
}
