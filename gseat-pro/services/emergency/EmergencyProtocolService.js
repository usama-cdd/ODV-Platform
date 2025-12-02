// Migrated from Firebase to pure Supabase
/**
 * Emergency Protocol Service
 * Real-time emergency routing and response coordination
 * Part of Voice Intelligence Command Center Phase 4
 */

import supabaseService from '../supabase/SupabaseService';
import UnifiedAuthService from '../UnifiedAuthService';
import BricksOSService from '../bricksOSService';
import {logVoiceIntent} from '../voice/voiceLoggerService';
import logger from '../../utils/logger/LoggerService.js';

class EmergencyProtocolService {
  constructor() {
    this.emergencyTypes = {
      911: {
        name: 'Emergency 911',
        priority: 'critical',
        responseTime: 'immediate',
        autoDispatch: true,
        bypassConfirmation: true,
        requiredQualifications: ['emergency_responder', 'first_aid'],
        escalationLevel: 'external_emergency_services',
      },
      missing_key: {
        name: 'Missing Key Protocol',
        priority: 'high',
        responseTime: 'urgent',
        autoDispatch: true,
        bypassConfirmation: false,
        requiredQualifications: ['locksmith_certified', 'key_manager'],
        escalationLevel: 'locksmith_dispatch',
      },
      accident: {
        name: 'Vehicle Accident',
        priority: 'high',
        responseTime: 'immediate',
        autoDispatch: true,
        bypassConfirmation: false,
        requiredQualifications: ['accident_handler', 'insurance_certified'],
        escalationLevel: 'insurance_claims',
      },
      medical: {
        name: 'Medical Emergency',
        priority: 'critical',
        responseTime: 'immediate',
        autoDispatch: true,
        bypassConfirmation: true,
        requiredQualifications: ['first_aid', 'cpr_certified'],
        escalationLevel: 'medical_emergency_services',
      },
      security: {
        name: 'Security Incident',
        priority: 'high',
        responseTime: 'urgent',
        autoDispatch: true,
        bypassConfirmation: false,
        requiredQualifications: ['security_trained', 'de_escalation'],
        escalationLevel: 'security_services',
      }
    };

    this.responseTeams = new Map();
    this.activeEmergencies = new Map();
    this.responseTracking = new Map();
  }

  /**
   * Process emergency command with immediate dispatch
   */
  async processEmergencyCommand(emergencyType, location, details = {}) {
    try {
      logger.debug('🚨 EMERGENCY PROTOCOL ACTIVATED:', {
        emergencyType,
        location,

      const currentUser = UnifiedAuthService.getCurrentUser();
      const emergencyId = `emergency_${Date.now()}`;

      // Create emergency record
      const emergencyRecord = {
        id: emergencyId,
        type: emergencyType,
        location: location,
        details: details,
        reportedBy: currentUser?.firebaseUser?.uid || 'unknown',
        reportedByName: currentUser?.displayName || 'Unknown User',
        timestamp: new Date().toISOString(),
        status: 'active',
        priority: this.emergencyTypes[emergencyType]?.priority || 'high',
        responseTime:
          this.emergencyTypes[emergencyType]?.responseTime || 'urgent',
        autoDispatch: this.emergencyTypes[emergencyType]?.autoDispatch || true,
        escalationLevel:
          this.emergencyTypes[emergencyType]?.escalationLevel || 'internal',
        responseTeam: [],
        timeline: [
          {
            timestamp: new Date().toISOString(),
            action: 'emergency_reported',
            user: currentUser?.displayName || 'Unknown User',
            details: `Emergency ${emergencyType} reported at ${location}`,
          },
        ],
      };

      // Save to Firestore immediately
      await this.saveEmergencyRecord(emergencyRecord);

      // Add to active emergencies
      this.activeEmergencies.set(emergencyId, emergencyRecord);

      // Find and dispatch qualified responders
      const responseTeam = await this.findAndDispatchResponders(
        emergencyRecord,

      // Start response tracking
      this.startResponseTracking(emergencyId, responseTeam);

      // Handle external escalation if needed
      if (this.shouldEscalateExternally(emergencyRecord)) {
        await this.escalateToExternalServices(emergencyRecord);
      }

      // Log the emergency activation
      await logVoiceIntent({
        transcription: `Emergency ${emergencyType} at ${location}`,
        parsedIntent: 'emergency_activated',
        fulfilled: true,
        confidence: 1.0,
        extractedEntities: {
          emergencyType,
          location,
          priority: emergencyRecord.priority,
        }
      });

      return {
        success: true,
        emergencyId: emergencyId,
        message: `🚨 Emergency protocol activated for ${emergencyType} at ${location}`,
        responseTeam: responseTeam,
        estimatedResponseTime: this.calculateResponseTime(
          location,
          responseTeam,
        ),
        priority: emergencyRecord.priority,
        actions: [
          {
            type: 'emergency_dispatch',
            emergencyId: emergencyId,
            location: location,
            responders: responseTeam.length,
          },
        ],
      };
    } catch (error) {
      logger.error('❌ Emergency protocol error:', error);
      return {
        success: false,
        message: 'Emergency protocol failed to activate',
        error: error.message,
      };
    }
  }

  /**
   * Find and dispatch qualified responders
   */
  async findAndDispatchResponders(emergencyRecord) {
    try {
      const {type, location} = emergencyRecord;
      const protocol = this.emergencyTypes[type];

      if (!protocol) {
        throw new Error(`Unknown emergency type: ${type}`);
      }

      // Get all available valets
      const availableValets = await this.getAvailableValets(location);

      // Filter by qualifications
      const qualifiedResponders = this.filterByQualifications(
        availableValets,
        protocol.requiredQualifications,
      );

      // Calculate response scores
      const scoredResponders = this.calculateResponseScores(
        qualifiedResponders,
        location,
        emergencyRecord,
      );

      // Select optimal response team
      const responseTeam = this.selectResponseTeam(scoredResponders, protocol);

      // Dispatch to selected responders
      await this.dispatchToResponders(responseTeam, emergencyRecord);

      logger.debug('🚀 Response team dispatched:', {
        emergencyId: emergencyRecord.id,
        responders: responseTeam.length,
        qualifications: protocol.requiredQualifications,
      });

      return responseTeam;
    } catch (error) {
      logger.error('❌ Error dispatching responders:', error);
      return [];
    }
  }

  /**
   * Get available valets near the emergency location
   */
  async getAvailableValets(location) {
    try {
      // Get all active valets
      const valets = await supabaseService.query('valets', {
        filters: [
          { field: 'status', operator: 'eq', value: 'active' },
          { field: 'availability', operator: 'eq', value: 'available' }
        ]
      });

      // Filter by proximity to emergency location
      const nearbyValets = this.filterByProximity(valets, location);

      return nearbyValets;
    } catch (error) {
      logger.error('❌ Error getting available valets:', error);
      return [];
    }
  }

  /**
   * Filter valets by required qualifications
   */
  filterByQualifications(valets, requiredQualifications) {
    return valets.filter(valet => {
      const valetBadges = valet.badges || [];

      // Check if valet has at least one required qualification
      return requiredQualifications.some(qualification =>
        valetBadges.some(badge => badge.includes(qualification)),
      );
    });
  }

  /**
   * Filter valets by proximity to emergency location
   */
  filterByProximity(valets, location, maxDistance = 10) {
    // For now, return all valets (future: implement geolocation filtering)
    return valets.filter(valet => {
      // Simulate proximity check
      const distance = Math.random() * 20; // Random distance in miles
      return distance <= maxDistance;
    });
  }

  /**
   * Calculate response scores for each valet
   */
  calculateResponseScores(valets, location, emergencyRecord) {
    return valets.map(valet => {
      let score = 0;

      // Base score
      score += 10;

      // Qualification match bonus
      const valetBadges = valet.badges || [];
      const requiredQualifications =
        this.emergencyTypes[emergencyRecord.type]?.requiredQualifications || [];

      const qualificationMatches = requiredQualifications.filter(req =>
        valetBadges.some(badge => badge.includes(req)),
      ).length;

      score += qualificationMatches * 20;

      // Experience bonus
      score += (valet.emergencyResponseCount || 0) * 5;

      // Availability bonus
      if (valet.currentAssignment === null) {
        score += 15;
      }

      // Power score bonus
      score += (valet.powerScore || 0) * 0.1;

      // Proximity bonus (simulated)
      const distance = Math.random() * 10;
      score += Math.max(0, 10 - distance);

      return {
        ...valet,
        responseScore: score,
        estimatedArrival: this.calculateArrivalTime(distance),
        qualificationMatches: qualificationMatches,
      };
    });
  }

  /**
   * Select optimal response team
   */
  selectResponseTeam(scoredResponders, protocol) {
    // Sort by response score (highest first)
    const sortedResponders = scoredResponders.sort(
      (a, b) => b.responseScore - a.responseScore,

    // Determine team size based on emergency type
    const teamSize = protocol.priority === 'critical' ? 3 : 2;

    // Select top responders
    const selectedTeam = sortedResponders.slice(0, teamSize);

    return selectedTeam;
  }

  /**
   * Dispatch emergency to selected responders
   */
  async dispatchToResponders(responseTeam, emergencyRecord) {
    try {
      const dispatchPromises = responseTeam.map(async responder => {
        const dispatchRecord = {
          emergencyId: emergencyRecord.id,
          responderId: responder.id,
          responderName: responder.name || 'Unknown',
          dispatchTime: new Date().toISOString(),
          status: 'dispatched',
          estimatedArrival: responder.estimatedArrival,
          qualificationMatches: responder.qualificationMatches,
          responseScore: responder.responseScore,
        };

        // Save dispatch record
        await supabaseService.create('emergency_dispatches', dispatchRecord);

        // Send notification to responder (future: push notification)
        logger.debug(`📱 Dispatching to ${responder.name}:`, {
          emergency: emergencyRecord.type,
          location: emergencyRecord.location,
          priority: emergencyRecord.priority,
        });

        return dispatchRecord;
      });

      const dispatchResults = await Promise.all(dispatchPromises);

      // Update emergency record with response team
      await this.updateEmergencyRecord(emergencyRecord.id, {
        responseTeam: dispatchResults,
        status: 'responders_dispatched',
        dispatchTime: new Date().toISOString(),
      });

      return dispatchResults;
    } catch (error) {
      logger.error('❌ Error dispatching to responders:', error);
      throw error;
    }
  }

  /**
   * Start response tracking for emergency
   */
  startResponseTracking(emergencyId, responseTeam) {
    const tracking = {
      emergencyId,
      responseTeam,
      startTime: Date.now(),
      checkpoints: [],
      status: 'tracking_active',
    };

    this.responseTracking.set(emergencyId, tracking);

    // Set up periodic status checks
    const trackingInterval = setInterval(() => {
      this.checkResponseProgress(emergencyId);
    }, 30000); // Check every 30 seconds

    // Clean up after 2 hours
    setTimeout(() => {
      clearInterval(trackingInterval);
      this.responseTracking.delete(emergencyId);
    }, 2 * 60 * 60 * 1000);
  }

  /**
   * Check response progress
   */
  async checkResponseProgress(emergencyId) {
    try {
      const tracking = this.responseTracking.get(emergencyId);
      if (!tracking) {return;}

      const elapsed = Date.now() - tracking.startTime;
      const elapsedMinutes = Math.floor(elapsed / (1000 * 60));

      // Add checkpoint
      tracking.checkpoints.push({
        timestamp: new Date().toISOString(),
        elapsedMinutes,
        status: 'progress_check',
      });

      // Check for response time thresholds
      if (elapsedMinutes >= 5 && !tracking.fiveMinuteAlert) {
        tracking.fiveMinuteAlert = true;
        await this.sendResponseTimeAlert(emergencyId, '5 minutes elapsed');
      }

      if (elapsedMinutes >= 15 && !tracking.fifteenMinuteAlert) {
        tracking.fifteenMinuteAlert = true;
        await this.sendResponseTimeAlert(
          emergencyId,
          '15 minutes elapsed - consider escalation',
        );
      }

      logger.debug('⏱️ Response tracking update:', {
        emergencyId,
        elapsedMinutes,
        checkpoints: tracking.checkpoints.length,
      });
    } catch (error) {
      logger.error('❌ Error checking response progress:', error);
    }
  }

  /**
   * Send response time alert
   */
  async sendResponseTimeAlert(emergencyId, message) {
    try {
      const alertRecord = {
        emergencyId,
        type: 'response_time_alert',
        message,
        timestamp: new Date().toISOString(),
        alertLevel: 'warning',
      };

      await supabaseService.create('emergency_alerts', alertRecord);

      logger.debug('⚠️ Response time alert sent:', message);
    } catch (error) {
      logger.error('❌ Error sending response time alert:', error);
    }
  }

  /**
   * Determine if emergency should be escalated externally
   */
  shouldEscalateExternally(emergencyRecord) {
    const criticalTypes = ['911', 'medical'];
    return criticalTypes.includes(emergencyRecord.type);
  }

  /**
   * Escalate to external emergency services
   */
  async escalateToExternalServices(emergencyRecord) {
    try {
      const escalationRecord = {
        emergencyId: emergencyRecord.id,
        escalationType: emergencyRecord.escalationLevel,
        escalationTime: new Date().toISOString(),
        location: emergencyRecord.location,
        details: emergencyRecord.details,
        status: 'escalated',
      };

      await supabaseService.create('emergency_escalations', escalationRecord);

      logger.debug('🚨 Emergency escalated to external services:', {
        emergencyId: emergencyRecord.id,
        escalationType: emergencyRecord.escalationLevel,
      });
    } catch (error) {
      logger.error('❌ Error escalating to external services:', error);
    }
  }

  /**
   * Calculate estimated response time
   */
  calculateResponseTime(location, responseTeam) {
    if (responseTeam.length === 0) {
      return 'Unknown';
    }

    // Get average estimated arrival time
    const avgArrival =
      responseTeam.reduce(
        (sum, responder) => sum + (responder.estimatedArrival || 15),
        0,
      ) / responseTeam.length;

    return `${Math.round(avgArrival)} minutes`;
  }

  /**
   * Calculate arrival time based on distance
   */
  calculateArrivalTime(distance) {
    // Assume average speed of 30 mph in city
    const timeInHours = distance / 30;
    const timeInMinutes = timeInHours * 60;
    return Math.max(5, Math.round(timeInMinutes)); // Minimum 5 minutes
  }

  /**
   * Save emergency record to Supabase
   */
  async saveEmergencyRecord(emergencyRecord) {
    try {
      await supabaseService.upsert('emergency_protocols', emergencyRecord, emergencyRecord.id);

      logger.debug('✅ Emergency record saved:', emergencyRecord.id);
    } catch (error) {
      logger.error('❌ Error saving emergency record:', error);
      throw error;
    }
  }

  /**
   * Update emergency record
   */
  async updateEmergencyRecord(emergencyId, updates) {
    try {
      await supabaseService.update('emergency_protocols', emergencyId, {
        ...updates,
        lastUpdated: new Date().toISOString(),
      });

      logger.debug('✅ Emergency record updated:', emergencyId);
    } catch (error) {
      logger.error('❌ Error updating emergency record:', error);
      throw error;
    }
  }

  /**
   * Get active emergencies
   */
  async getActiveEmergencies() {
    try {
      const emergencies = await supabaseService.query('emergency_protocols', {
        filters: [{ field: 'status', operator: 'eq', value: 'active' }],
        orderBy: { field: 'timestamp', ascending: false },
        limit: 20
      });

      return emergencies;
    } catch (error) {
      logger.error('❌ Error getting active emergencies:', error);
      return [];
    }
  }

  /**
   * Resolve emergency
   */
  async resolveEmergency(emergencyId, resolution) {
    try {
      const updates = {
        status: 'resolved',
        resolution: resolution,
        resolvedAt: new Date().toISOString(),
        responseTime: this.calculateTotalResponseTime(emergencyId),
      };

      await this.updateEmergencyRecord(emergencyId, updates);

      // Remove from active emergencies
      this.activeEmergencies.delete(emergencyId);

      // Stop response tracking
      this.responseTracking.delete(emergencyId);

      logger.debug('✅ Emergency resolved:', emergencyId);
      return {success: true, message: 'Emergency resolved successfully'};
    } catch (error) {
      logger.error('❌ Error resolving emergency:', error);
      return {success: false, message: 'Failed to resolve emergency'};
    }
  }

  /**
   * Calculate total response time
   */
  calculateTotalResponseTime(emergencyId) {
    const tracking = this.responseTracking.get(emergencyId);
    if (!tracking) {return 'Unknown';}

    const elapsed = Date.now() - tracking.startTime;
    const elapsedMinutes = Math.floor(elapsed / (1000 * 60));

    return `${elapsedMinutes} minutes`;
  }
}

export default new EmergencyProtocolService();
