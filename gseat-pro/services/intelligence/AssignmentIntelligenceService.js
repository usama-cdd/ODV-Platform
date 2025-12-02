/**
 * Assignment Intelligence Service
 * Smart conflict detection and assignment optimization
 * Part of Voice Intelligence Command Center Phase 4
 */

import supabaseService from '../supabase/SupabaseService';
import UnifiedAuthService from '../UnifiedAuthService';
import BricksOSService from '../bricksOSService';
import logger from '../../utils/logger/LoggerService.js';

class AssignmentIntelligenceService {
  constructor() {
    this.conflictTypes = {
      time_overlap: {
        name: 'Time Overlap',
        severity: 'high',
        description: 'Valet has overlapping assignment times',
        autoResolve: false,
      },
      location_conflict: {
        name: 'Location Conflict',
        severity: 'medium',
        description: 'Valet assigned to multiple locations simultaneously',
        autoResolve: false,
      },
      skill_mismatch: {
        name: 'Skill Mismatch',
        severity: 'low',
        description: 'Valet lacks required skills for assignment',
        autoResolve: true,
      },
      availability_conflict: {
        name: 'Availability Conflict',
        severity: 'high',
        description: 'Valet not available during assignment time',
        autoResolve: false,
      },
      workload_overload: {
        name: 'Workload Overload',
        severity: 'medium',
        description: 'Valet assigned too many hours in a day',
        autoResolve: true,
      }
    };
  }

  /**
   * Analyze assignment request for conflicts
   */
  async analyzeAssignmentRequest(assignmentRequest) {
    try {
      logger.debug('🔍 Analyzing assignment request:', assignmentRequest);

      const {valetId, clientId, startTime, endTime, location, requiredSkills} =
        assignmentRequest;

      // Get valet information
      const valet = await this.getValetDetails(valetId);
      if (!valet) {
        return {
          success: false,
          message: 'Valet not found',
          conflicts: [],
        };
      }

      // Get existing assignments for valet
      const existingAssignments = await this.getValetAssignments(
        valetId,
        startTime,
        endTime,

      // Get client requirements
      const clientRequirements = await this.getClientRequirements(clientId);

      // Run conflict detection
      const conflicts = await this.detectConflicts(
        assignmentRequest,
        valet,
        existingAssignments,
        clientRequirements,
      );

      // Generate suggestions
      const suggestions = await this.generateSuggestions(
        assignmentRequest,
        conflicts,
        valet,
        existingAssignments,
      );

      // Calculate assignment score
      const assignmentScore = this.calculateAssignmentScore(
        assignmentRequest,
        valet,
        conflicts,
      );

      return {
        success: true,
        conflicts: conflicts,
        suggestions: suggestions,
        assignmentScore: assignmentScore,
        valet: valet,
        canProceed: conflicts.filter(c => c.severity === 'high').length === 0,
        message: this.generateAnalysisMessage(conflicts, suggestions),
      };
    } catch (error) {
      logger.error('❌ Error analyzing assignment request:', error);
      return {
        success: false,
        message: 'Assignment analysis failed',
        error: error.message,
      };
    }
  }

  /**
   * Detect conflicts in assignment request
   */
  async detectConflicts(
    assignmentRequest,
    valet,
    existingAssignments,
    clientRequirements,
  ) {
    const conflicts = [];

    // Check for time overlaps
    const timeConflicts = this.detectTimeOverlaps(
      assignmentRequest,
      existingAssignments,
    );
    conflicts.push(...timeConflicts);

    // Check for location conflicts
    const locationConflicts = this.detectLocationConflicts(
      assignmentRequest,
      existingAssignments,
    );
    conflicts.push(...locationConflicts);

    // Check for skill mismatches
    const skillConflicts = this.detectSkillMismatches(
      assignmentRequest,
      valet,
      clientRequirements,
    );
    conflicts.push(...skillConflicts);

    // Check for availability conflicts
    const availabilityConflicts = this.detectAvailabilityConflicts(
      assignmentRequest,
      valet,
    );
    conflicts.push(...availabilityConflicts);

    // Check for workload overload
    const workloadConflicts = this.detectWorkloadOverload(
      assignmentRequest,
      valet,
      existingAssignments,
    );
    conflicts.push(...workloadConflicts);

    return conflicts;
  }

  /**
   * Detect time overlap conflicts
   */
  detectTimeOverlaps(assignmentRequest, existingAssignments) {
    const conflicts = [];
    const requestStart = new Date(assignmentRequest.startTime);
    const requestEnd = new Date(assignmentRequest.endTime);

    existingAssignments.forEach(existing => {
      const existingStart = new Date(existing.startTime);
      const existingEnd = new Date(existing.endTime);

      // Check for overlap
      if (requestStart < existingEnd && requestEnd > existingStart) {
        conflicts.push({
          type: 'time_overlap',
          severity: 'high',
          message: `Overlaps with existing assignment at ${existing.clientName}`,
          conflictingAssignment: existing,
          overlapDuration: this.calculateOverlapDuration(
            requestStart,
            requestEnd,
            existingStart,
            existingEnd,
          ),
          autoResolve: false,
          suggestions: [
            'Adjust start/end times',
            'Reassign to different valet',
            'Split assignment',
          ]
        });
      }
    });

    return conflicts;
  }

  /**
   * Detect location conflicts
   */
  detectLocationConflicts(assignmentRequest, existingAssignments) {
    const conflicts = [];

    existingAssignments.forEach(existing => {
      const distance = this.calculateDistance(
        assignmentRequest.location,
        existing.location,
      );
      const timeGap = this.calculateTimeGap(assignmentRequest, existing);

      // If assignments are too close in time and too far apart
      if (timeGap < 30 && distance > 10) {
        // 30 minutes, 10 miles
        conflicts.push({
          type: 'location_conflict',
          severity: 'medium',
          message: `${distance} miles from ${existing.clientName} with only ${timeGap} minutes gap`,
          conflictingAssignment: existing,
          distance: distance,
          timeGap: timeGap,
          autoResolve: false,
          suggestions: [
            'Add travel time buffer',
            'Reassign closer valet',
            'Adjust timing',
          ]
        });
      }
    });

    return conflicts;
  }

  /**
   * Detect skill mismatches
   */
  detectSkillMismatches(assignmentRequest, valet, clientRequirements) {
    const conflicts = [];
    const valetSkills = valet.badges || [];
    const requiredSkills = clientRequirements.requiredSkills || [];

    const missingSkills = requiredSkills.filter(
      skill => !valetSkills.some(badge => badge.includes(skill)),
    );

    if (missingSkills.length > 0) {
      conflicts.push({
        type: 'skill_mismatch',
        severity: 'low',
        message: `Missing required skills: ${missingSkills.join(', ')}`,
        missingSkills: missingSkills,
        valetSkills: valetSkills,
        autoResolve: true,
        suggestions: [
          'Assign skilled valet',
          'Provide training',
          'Assign as learning opportunity',
        ]
      });
    }

    return conflicts;
  }

  /**
   * Detect availability conflicts
   */
  detectAvailabilityConflicts(assignmentRequest, valet) {
    const conflicts = [];

    // Check if valet is available during requested time
    if (valet.availability === 'unavailable') {
      conflicts.push({
        type: 'availability_conflict',
        severity: 'high',
        message: 'Valet is marked as unavailable',
        autoResolve: false,
        suggestions: [
          'Choose available valet',
          'Adjust timing',
          'Check availability manually',
        ]
      });
    }

    // Check vacation/time off
    if (valet.timeOff) {
      const requestDate = new Date(assignmentRequest.startTime);
      const hasTimeOff = valet.timeOff.some(timeOff => {
        const startDate = new Date(timeOff.startDate);
        const endDate = new Date(timeOff.endDate);
        return requestDate >= startDate && requestDate <= endDate;
      });

      if (hasTimeOff) {
        conflicts.push({
          type: 'availability_conflict',
          severity: 'high',
          message: 'Valet has approved time off',
          autoResolve: false,
          suggestions: [
            'Choose different valet',
            'Adjust timing',
            'Contact valet for override',
          ]
        });
      }
    }

    return conflicts;
  }

  /**
   * Detect workload overload
   */
  detectWorkloadOverload(assignmentRequest, valet, existingAssignments) {
    const conflicts = [];

    // Calculate total hours for the day
    const requestDate = new Date(assignmentRequest.startTime).toDateString();
    const dayAssignments = existingAssignments.filter(
      assignment =>
        new Date(assignment.startTime).toDateString() === requestDate,
    );

    const totalHours = dayAssignments.reduce((sum, assignment) => {
      const duration =
        (new Date(assignment.endTime) - new Date(assignment.startTime)) /
        (1000 * 60 * 60);
      return sum + duration;
    }, 0);

    const requestDuration =
      (new Date(assignmentRequest.endTime) -
        new Date(assignmentRequest.startTime)) /
      (1000 * 60 * 60);
    const totalWithRequest = totalHours + requestDuration;

    // Check for overload (more than 10 hours per day)
    if (totalWithRequest > 10) {
      conflicts.push({
        type: 'workload_overload',
        severity: 'medium',
        message: `Would result in ${totalWithRequest.toFixed(
          1,
        )} hours on ${requestDate}`,
        totalHours: totalWithRequest,
        maxRecommended: 10,
        autoResolve: true,
        suggestions: [
          'Split assignment',
          'Assign to different valet',
          'Adjust timing',
        ]
      });
    }

    return conflicts;
  }

  /**
   * Generate suggestions for assignment optimization
   */
  async generateSuggestions(
    assignmentRequest,
    conflicts,
    valet,
    existingAssignments,
  ) {
    const suggestions = [];

    // If there are conflicts, suggest alternatives
    if (conflicts.length > 0) {
      // Suggest alternative valets
      const alternativeValets = await this.findAlternativeValets(
        assignmentRequest,
        conflicts,
      );
      if (alternativeValets.length > 0) {
        suggestions.push({
          type: 'alternative_valets',
          message: `Found ${alternativeValets.length} alternative valets`,
          alternatives: alternativeValets,
        });
      }

      // Suggest timing adjustments
      const timingAdjustments = this.suggestTimingAdjustments(
        assignmentRequest,
        conflicts,
      );
      if (timingAdjustments.length > 0) {
        suggestions.push({
          type: 'timing_adjustments',
          message: 'Suggested timing adjustments',
          adjustments: timingAdjustments,
        });
      }
    }

    // Suggest optimizations even without conflicts
    const optimizations = this.suggestOptimizations(
      assignmentRequest,
      valet,
      existingAssignments,
    );
    suggestions.push(...optimizations);

    return suggestions;
  }

  /**
   * Find alternative valets for assignment
   */
  async findAlternativeValets(assignmentRequest, conflicts) {
    try {
      // Get all available valets
      const valets = await supabaseService.getMany('valets', {
        status: 'active',
        availability: 'available',
      });

      // Filter and score alternatives
      const alternatives = [];

      for (const valet of valets) {
        if (valet.id === assignmentRequest.valetId) {continue;}

        // Check if this valet would have conflicts
        const valetAssignments = await this.getValetAssignments(
          valet.id,
          assignmentRequest.startTime,
          assignmentRequest.endTime,
        );
        const valetConflicts = await this.detectConflicts(
          {...assignmentRequest, valetId: valet.id},
          valet,
          valetAssignments,
          {},
        );

        // Calculate alternative score
        const score = this.calculateAlternativeScore(
          valet,
          valetConflicts,
          assignmentRequest,

        if (valetConflicts.filter(c => c.severity === 'high').length === 0) {
          alternatives.push({
            valet: valet,
            conflicts: valetConflicts,
            score: score,
            distance: this.calculateDistance(
              assignmentRequest.location,
              valet.baseLocation,
            ),
          });
        }
      }

      // Sort by score and return top 3
      return alternatives.sort((a, b) => b.score - a.score).slice(0, 3);

    } catch (error) {
      logger.error('❌ Error finding alternative valets:', error);
      return [];
    }
  }

  /**
   * Suggest timing adjustments
   */
  suggestTimingAdjustments(assignmentRequest, conflicts) {
    const adjustments = [];

    conflicts.forEach(conflict => {
      switch (conflict.type) {
        case 'time_overlap':
          adjustments.push({
            type: 'shift_timing',
            message: 'Shift assignment to avoid overlap',
            suggestedStartTime: new Date(
              conflict.conflictingAssignment.endTime,
            ),
            reason: 'Avoids overlap with existing assignment',
          });
          break;

        case 'location_conflict':
          adjustments.push({
            type: 'add_travel_time',
            message: 'Add travel time buffer',
            suggestedStartTime: new Date(
              new Date(assignmentRequest.startTime).getTime() + 30 * 60 * 1000,
            ),
            reason: 'Allows adequate travel time',
          });
          break;
      }
    });

    return adjustments;
  }

  /**
   * Suggest general optimizations
   */
  suggestOptimizations(assignmentRequest, valet, existingAssignments) {
    const optimizations = [];

    // Suggest assignment batching
    const nearbyAssignments = existingAssignments.filter(assignment => {
      const distance = this.calculateDistance(
        assignmentRequest.location,
        assignment.location,
      );
      return distance < 5; // Within 5 miles
    });

    if (nearbyAssignments.length > 0) {
      optimizations.push({
        type: 'assignment_batching',
        message: 'Consider batching with nearby assignments',
        nearbyAssignments: nearbyAssignments,
      });
    }

    // Suggest skill development
    if (valet.powerScore < 80) {
      optimizations.push({
        type: 'skill_development',
        message: 'Good opportunity for skill development',
        currentPowerScore: valet.powerScore,
      });
    }

    return optimizations;
  }

  /**
   * Calculate assignment score
   */
  calculateAssignmentScore(assignmentRequest, valet, conflicts) {
    let score = 100;

    // Deduct points for conflicts
    conflicts.forEach(conflict => {
      switch (conflict.severity) {
        case 'high':
          score -= 30;
          break;
        case 'medium':
          score -= 15;
          break;
        case 'low':
          score -= 5;
          break;
      }
    });

    // Add points for valet qualifications
    score += (valet.powerScore || 0) * 0.2;

    // Add points for availability
    if (valet.availability === 'available') {
      score += 10;
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Calculate alternative score
   */
  calculateAlternativeScore(valet, conflicts, assignmentRequest) {
    let score = 50;

    // Deduct for conflicts
    conflicts.forEach(conflict => {
      switch (conflict.severity) {
        case 'high':
          score -= 20;
          break;
        case 'medium':
          score -= 10;
          break;
        case 'low':
          score -= 3;
          break;
      }
    });

    // Add for qualifications
    score += (valet.powerScore || 0) * 0.3;

    // Add for proximity
    const distance = this.calculateDistance(
      assignmentRequest.location,
      valet.baseLocation,
    );
    score += Math.max(0, 20 - distance);

    return Math.max(0, score);
  }

  /**
   * Utility methods
   */
  async getValetDetails(valetId) {
    try {
      return await supabaseService.getById('valets', valetId);
    } catch (error) {
      logger.error('❌ Error getting valet details:', error);
      return null;
    }
  }

  async getValetAssignments(valetId, startTime, endTime) {
    try {
      return await supabaseService.getMany('assignments', {
        valetId,
        startTime_gte: startTime,
        startTime_lte: endTime,
      });
    } catch (error) {
      logger.error('❌ Error getting valet assignments:', error);
      return [];
    }
  }

  async getClientRequirements(clientId) {
    try {
      const client = await supabaseService.getById('clients', clientId);
      return client || {};
    } catch (error) {
      logger.error('❌ Error getting client requirements:', error);
      return {};
    }
  }

  calculateDistance(location1, location2) {
    // Simplified distance calculation (in reality, use geolocation)
    return Math.random() * 20; // 0-20 miles
  }

  calculateTimeGap(assignment1, assignment2) {
    const end1 = new Date(assignment1.endTime);
    const start2 = new Date(assignment2.startTime);
    return Math.abs(start2 - end1) / (1000 * 60); // Minutes
  }

  calculateOverlapDuration(start1, end1, start2, end2) {
    const overlapStart = new Date(Math.max(start1, start2));
    const overlapEnd = new Date(Math.min(end1, end2));
    return Math.max(0, overlapEnd - overlapStart) / (1000 * 60); // Minutes
  }

  generateAnalysisMessage(conflicts, suggestions) {
    if (conflicts.length === 0) {
      return 'No conflicts detected. Assignment can proceed.';
    }

    const highConflicts = conflicts.filter(c => c.severity === 'high').length;
    const mediumConflicts = conflicts.filter(
      c => c.severity === 'medium',
    ).length;
    const lowConflicts = conflicts.filter(c => c.severity === 'low').length;

    let message = `Found ${conflicts.length} conflict(s): `;

    if (highConflicts > 0) {
      message += `${highConflicts} high`;
    }
    if (mediumConflicts > 0) {
      message += `${highConflicts > 0 ? ', ' : ''}${mediumConflicts} medium`;
    }
    if (lowConflicts > 0) {
      message += `${
        highConflicts > 0 || mediumConflicts > 0 ? ', ' : ''
      }${lowConflicts} low`;
    }

    message += `. ${suggestions.length} suggestion(s) available.`;

    return message;
  }
}

export default new AssignmentIntelligenceService();
