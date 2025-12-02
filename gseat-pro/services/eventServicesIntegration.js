// Migrated from Firebase to pure Supabase
import { supabase } from '../utils/supabase';
import supabaseService from './supabase/SupabaseService';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Event Services Integration for GSeat Pro Mobile App
 *
 * Provides complete mobile access to the event services workflow:
 * - View event inquiries and proposals
 * - Manage event assignments
 * - Track event status
 * - Handle contract signatures
 * - Complete events and generate invoices
 */
class EventServicesIntegration {
  constructor() {
    // Cache for offline support
    this.cacheKey = '@GSeatPro:eventServicesCache';
  }

  /**
   * Initialize service and set up offline capabilities
   */
  async initialize() {
    try {
      // Load cached data
      const cachedData = await AsyncStorage.getItem(this.cacheKey);
      if (cachedData) {
        this.cachedEvents = JSON.parse(cachedData);
      }

      console.log('Event Services Integration initialized');
    } catch (error) {
      console.error('Error initializing Event Services:', error);
    }
  }

  /**
   * Get events assigned to current valet
   */
  async getMyEvents() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {throw new Error('User not authenticated');}

      // Query events with assignments for this valet
      const events = await supabaseService.getMany('events', {
        assignedValets: user.id,
        _orderBy: 'eventDate:asc'
      });

      const eventsWithContracts = [];
      for (const eventData of events) {
        // Get contract status
        const contracts = await supabaseService.getMany('event_contracts', {
          eventId: eventData.id,
          status: 'signed',
          _limit: 1
        });

        eventsWithContracts.push({
          ...eventData,
          hasSignedContract: contracts.length > 0,
          contractId: contracts.length > 0 ? contracts[0].id : null,
        });
      }

      // Cache for offline access
      await this.cacheEvents(eventsWithContracts);

      return eventsWithContracts;
    } catch (error) {
      console.error('Error fetching my events:', error);

      // Return cached data if available
      if (this.cachedEvents) {
        return this.cachedEvents;
      }

      throw error;
    }
  }

  /**
   * Get event details with real-time updates
   */
  subscribeToEvent(eventId, onUpdate, onError) {
    const unsubscribe = supabaseService.subscribe(
      'events',
      eventId,
      async (eventData) => {
        if (eventData) {
          // Get contract status
          const contracts = await supabaseService.getMany('event_contracts', {
            eventId: eventId,
            status: 'signed',
            _limit: 1
          });

          eventData.hasSignedContract = contracts.length > 0;
          eventData.contractId = contracts.length > 0 ? contracts[0].id : null;

          onUpdate(eventData);
        }
      },
      error => {
        console.error('Event subscription error:', error);
        if (onError) {onError(error);}
      },
    );

    return unsubscribe;
  }

  /**
   * Check in to event assignment
   */
  async checkInToEvent(eventId, location) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {throw new Error('User not authenticated');}

      // Create check-in record
      const checkIn = {
        eventId,
        valetId: user.id,
        checkInTime: new Date().toISOString(),
        location: `POINT(${location.longitude} ${location.latitude})`,
        status: 'checked_in',
      };

      // Update event with check-in
      await supabaseService.update('events', eventId, {
        [`valetCheckIns.${user.id}`]: checkIn,
        lastUpdated: new Date().toISOString(),
      });

      // Update assignment status if exists
      const assignments = await supabaseService.getMany('assignments', {
        eventId: eventId,
        valetId: user.id,
        _limit: 1
      });

      if (assignments.length > 0) {
        await supabaseService.update('assignments', assignments[0].id, {
          status: 'in_progress',
          checkInTime: new Date().toISOString(),
        });
      }

      return {success: true, checkIn};
    } catch (error) {
      console.error('Error checking in to event:', error);
      throw error;
    }
  }

  /**
   * Check out from event assignment
   */
  async checkOutFromEvent(eventId, summary) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {throw new Error('User not authenticated');}

      // Update check-out
      const checkOut = {
        checkOutTime: new Date().toISOString(),
        summary,
        status: 'checked_out',
      };

      await supabaseService.update('events', eventId, {
        [`valetCheckIns.${user.id}.checkOutTime`]: checkOut.checkOutTime,
        [`valetCheckIns.${user.id}.summary`]: summary,
        [`valetCheckIns.${user.id}.status`]: 'checked_out',
        lastUpdated: new Date().toISOString(),
      });

      // Update assignment
      const assignments = await supabaseService.getMany('assignments', {
        eventId: eventId,
        valetId: user.id,
        _limit: 1
      });

      if (assignments.length > 0) {
        await supabaseService.update('assignments', assignments[0].id, {
          status: 'completed',
          checkOutTime: new Date().toISOString(),
          summary,
        });
      }

      return {success: true, checkOut};
    } catch (error) {
      console.error('Error checking out from event:', error);
      throw error;
    }
  }

  /**
   * View contract for event
   */
  async getEventContract(eventId) {
    try {
      const contracts = await supabaseService.getMany('event_contracts', {
        eventId: eventId,
        _limit: 1
      });

      if (contracts.length === 0) {
        return null;
      }

      return contracts[0];
    } catch (error) {
      console.error('Error fetching event contract:', error);
      throw error;
    }
  }

  /**
   * Submit event completion report
   */
  async submitCompletionReport(eventId, report) {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {throw new Error('User not authenticated');}

      const completionData = {
        eventId,
        submittedBy: user.id,
        submittedAt: new Date().toISOString(),
        carsParked: report.carsParked || 0,
        hoursWorked: report.hoursWorked || 0,
        issues: report.issues || '',
        notes: report.notes || '',
        photos: report.photos || [],
        valetRatings: report.valetRatings || {},
        clientSatisfaction: report.clientSatisfaction || 5,
      };

      // Add completion report
      const reportDoc = await supabaseService.create('event_completions', completionData);

      // Update event status
      await supabaseService.update('events', eventId, {
        status: 'completed',
        completionReportId: reportDoc.id,
        completedAt: new Date().toISOString(),
      });

      return {success: true, reportId: reportDoc.id};
    } catch (error) {
      console.error('Error submitting completion report:', error);
      throw error;
    }
  }

  /**
   * Get upcoming events for the week
   */
  async getUpcomingEvents() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {throw new Error('User not authenticated');}

      const startOfWeek = new Date();
      startOfWeek.setHours(0, 0, 0, 0);

      const endOfWeek = new Date();
      endOfWeek.setDate(endOfWeek.getDate() + 7);
      endOfWeek.setHours(23, 59, 59, 999);

      const events = await supabaseService.getMany('events', {
        assignedValets: user.id,
        eventDate: { _gte: startOfWeek.toISOString(), _lte: endOfWeek.toISOString() },
        _orderBy: 'eventDate:asc'
      });

      return events;
    } catch (error) {
      console.error('Error fetching upcoming events:', error);
      throw error;
    }
  }

  /**
   * Cache events for offline access
   */
  async cacheEvents(events) {
    try {
      await AsyncStorage.setItem(this.cacheKey, JSON.stringify(events));
      this.cachedEvents = events;
    } catch (error) {
      console.error('Error caching events:', error);
    }
  }

  /**
   * Clear cache
   */
  async clearCache() {
    try {
      await AsyncStorage.removeItem(this.cacheKey);
      this.cachedEvents = null;
    } catch (error) {
      console.error('Error clearing cache:', error);
    }
  }

  /**
   * Get event statistics for valet
   */
  async getMyEventStats() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {throw new Error('User not authenticated');}

      const events = await supabaseService.getMany('events', {
        assignedValets: user.id
      });

      const stats = {
        total: events.length,
        completed: 0,
        upcoming: 0,
        inProgress: 0,
        totalCarsParked: 0,
        averageRating: 0,
      };

      const now = new Date();
      let totalRating = 0;
      let ratingCount = 0;

      events.forEach(event => {
        if (event.status === 'completed') {
          stats.completed++;

          // Count cars parked
          if (event.completionReport?.carsParked) {
            stats.totalCarsParked += event.completionReport.carsParked;
          }

          // Calculate rating
          if (event.completionReport?.valetRatings?.[user.id]) {
            totalRating += event.completionReport.valetRatings[user.id];
            ratingCount++;
          }
        } else if (event.eventDate && new Date(event.eventDate) > now) {
          stats.upcoming++;
        } else {
          stats.inProgress++;
        }
      });

      if (ratingCount > 0) {
        stats.averageRating = (totalRating / ratingCount).toFixed(1);
      }

      return stats;
    } catch (error) {
      console.error('Error fetching event stats:', error);
      throw error;
    }
  }
}

// Export singleton instance
export default new EventServicesIntegration();
