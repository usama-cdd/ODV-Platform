/**
 * STARK CALENDAR SYNC SERVICE
 * Google Calendar and iCal integration for assignment scheduling
 * Auto-adds confirmed assignments to valet's personal calendar
 *
 * @author Stark (GSeat Pro Field Operations Expert)
 */

import {Linking, Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {authorize, refresh} from 'react-native-app-auth';
// Conditional import for calendar events
let RNCalendarEvents = null;
try {
  RNCalendarEvents = require('react-native-calendar-events');
} catch (e) {
  console.warn('Calendar events not available:', e.message);
}
import supabaseService from './supabase/SupabaseService';
import moment from 'moment';
import logger from '../utils/logger/LoggerService.js';

class CalendarSyncService {
  constructor() {
    this.isInitialized = false;
    this.googleAccessToken = null;
    this.calendarId = 'primary';
    this.syncEnabled = false;
    this.nativeCalendarId = null;

    // Google OAuth2 configuration
    this.googleAuthConfig = {
      issuer: 'https://accounts.google.com',
      clientId: Platform.select({
        ios: 'YOUR_IOS_CLIENT_ID.apps.googleusercontent.com',
        android: 'YOUR_ANDROID_CLIENT_ID.apps.googleusercontent.com',
      }),
      redirectUrl: 'com.opendoorvalet.gseatpro://oauth',
      scopes: ['https://www.googleapis.com/auth/calendar'],
      additionalParameters: {},
      customHeaders: {},
      // Use PKCE for security
      usePKCE: true,
      useNonce: true,
    };

    // Calendar event templates
    this.eventTemplates = {
      assignment: {
        reminderMinutes: [30, 10], // 30 and 10 minutes before
        color: '#AEA36D', // Vegas Gold
        availability: 'busy',
      },
      shift: {
        reminderMinutes: [60, 15],
        color: '#FFD700',
        availability: 'busy',
      },
    };
  }

  /**
   * Initialize calendar sync service
   */
  async initialize() {
    try {
      logger.debug('[STARK] Initializing Calendar Sync Service');

      // Load saved preferences
      await this.loadPreferences();

      // Request native calendar permissions
      await this.requestCalendarPermissions();

      // Check for existing Google auth
      await this.checkGoogleAuth();

      this.isInitialized = true;
      logger.debug('[STARK] Calendar Sync Service initialized');

      return true;
    } catch (error) {
      logger.error('[STARK] Failed to initialize calendar sync:', error);
      return false;
    }
  }

  /**
   * Request native calendar permissions
   */
  async requestCalendarPermissions() {
    try {
      if (!RNCalendarEvents) {
        return 'denied';
      }
      const status = await RNCalendarEvents.requestPermissions();

      if (status === 'authorized') {
        logger.debug('[STARK] Calendar permissions granted');

        // Find or create ODV calendar
        await this.setupNativeCalendar();
        return true;
      } else {
        logger.warn('[STARK] Calendar permissions denied');
        return false;
      }
    } catch (error) {
      logger.error('[STARK] Error requesting calendar permissions:', error);
      return false;
    }
  }

  /**
   * Setup native calendar for ODV events
   */
  async setupNativeCalendar() {
    try {
      if (!RNCalendarEvents) {
        return;
      }
      const calendars = await RNCalendarEvents.findCalendars();

      // Look for existing ODV calendar
      let odvCalendar = calendars.find(cal => cal.title === 'ODV Assignments');

      if (!odvCalendar && Platform.OS === 'ios') {
        // Create calendar on iOS (Android uses default)
        const calendarId = await RNCalendarEvents.saveCalendar({
          title: 'ODV Assignments',
          color: '#AEA36D',
          entityType: 'event',
          source: {
            name: 'GSeat Pro',
            type: 'LOCAL',
          },
          name: 'ODV Assignments',
          accessLevel: 'read',
          ownerAccount: 'GSeat Pro',
          visible: true,
        });

        this.nativeCalendarId = calendarId;
      } else if (odvCalendar) {
        this.nativeCalendarId = odvCalendar.id;
      } else {
        // Use default calendar on Android
        const defaultCalendar = calendars.find(
          cal => cal.isPrimary || cal.allowsModifications,
        );
        this.nativeCalendarId = defaultCalendar?.id;
      }

      logger.debug(
        '[STARK] Native calendar setup complete:',
        this.nativeCalendarId,
      );
    } catch (error) {
      logger.error('[STARK] Failed to setup native calendar:', error);
    }
  }

  /**
   * Authenticate with Google Calendar
   */
  async authenticateGoogle() {
    try {
      logger.debug('[STARK] Starting Google Calendar authentication');

      // Perform OAuth2 authentication
      const result = await authorize(this.googleAuthConfig);

      // Save tokens
      this.googleAccessToken = result.accessToken;
      await AsyncStorage.setItem('@google_refresh_token', result.refreshToken);
      await AsyncStorage.setItem('@google_access_token', result.accessToken);

      // Save auth timestamp
      await AsyncStorage.setItem('@google_auth_time', Date.now().toString());

      logger.debug('[STARK] Google Calendar authenticated successfully');
      return true;
    } catch (error) {
      logger.error('[STARK] Google Calendar authentication failed:', error);
      return false;
    }
  }

  /**
   * Check existing Google authentication
   */
  async checkGoogleAuth() {
    try {
      const refreshToken = await AsyncStorage.getItem('@google_refresh_token');

      if (refreshToken) {
        // Try to refresh the access token
        const result = await refresh(this.googleAuthConfig, {
          refreshToken,
        });

        this.googleAccessToken = result.accessToken;
        await AsyncStorage.setItem('@google_access_token', result.accessToken);

        logger.debug('[STARK] Google Calendar token refreshed');
        return true;
      }
    } catch (error) {
      logger.error('[STARK] Failed to refresh Google token:', error);
      this.googleAccessToken = null;
    }

    return false;
  }

  /**
   * Add assignment to calendar
   */
  async addAssignmentToCalendar(assignment) {
    if (!this.syncEnabled) {
      logger.debug('[STARK] Calendar sync disabled, skipping');
      return null;
    }

    try {
      const eventData = this.createEventFromAssignment(assignment);

      // Try Google Calendar first if authenticated
      if (this.googleAccessToken) {
        const googleEventId = await this.addToGoogleCalendar(eventData);
        if (googleEventId) {
          await this.saveEventMapping(assignment.id, googleEventId, 'google');
          return googleEventId;
        }
      }

      // Fall back to native calendar
      if (this.nativeCalendarId) {
        const nativeEventId = await this.addToNativeCalendar(eventData);
        if (nativeEventId) {
          await this.saveEventMapping(assignment.id, nativeEventId, 'native');
          return nativeEventId;
        }
      }

      logger.warn('[STARK] Failed to add assignment to any calendar');
      return null;
    } catch (error) {
      logger.error('[STARK] Error adding assignment to calendar:', error);
      return null;
    }
  }

  /**
   * Create calendar event from assignment
   */
  createEventFromAssignment(assignment) {
    const startDate = moment(assignment.startTime);
    const endDate = moment(assignment.endTime);

    return {
      title: `${assignment.clientName} - ${assignment.position || 'Valet'}`,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      location: assignment.clientAddress || assignment.clientName,
      notes:
        `Assignment ID: ${assignment.id}\n` +
        `Position: ${assignment.position || 'Valet'}\n` +
        `Rate: $${assignment.rate}/hr\n` +
        `Parking Lot: ${assignment.parkingLot || 'TBD'}\n\n` +
        'Check in via GSeat Pro app',
      alarms: this.eventTemplates.assignment.reminderMinutes.map(minutes => ({
        date: startDate.clone().subtract(minutes, 'minutes').toISOString(),
      })),
      calendar: {
        id: this.nativeCalendarId,
        color: this.eventTemplates.assignment.color,
      },
    };
  }

  /**
   * Add event to Google Calendar
   */
  async addToGoogleCalendar(eventData) {
    if (!this.googleAccessToken) {
      return null;
    }

    try {
      const googleEvent = {
        summary: eventData.title,
        location: eventData.location,
        description: eventData.notes,
        start: {
          dateTime: eventData.startDate,
          timeZone: 'America/Los_Angeles',
        },
        end: {
          dateTime: eventData.endDate,
          timeZone: 'America/Los_Angeles',
        },
        reminders: {
          useDefault: false,
          overrides: eventData.alarms.map(alarm => ({
            method: 'popup',
            minutes: moment(eventData.startDate).diff(
              moment(alarm.date),
              'minutes',
            ),
          })),
        },
        colorId: '9', // Vegas Gold-ish in Google Calendar
      };

      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${this.calendarId}/events`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.googleAccessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(googleEvent),
        },
      );

      if (response.ok) {
        const result = await response.json();
        logger.debug('[STARK] Added to Google Calendar:', result.id);
        return result.id;
      } else {
        logger.error(
          '[STARK] Google Calendar API error:',
          await response.text(),
        );
        return null;
      }
    } catch (error) {
      logger.error('[STARK] Failed to add to Google Calendar:', error);
      return null;
    }
  }

  /**
   * Add event to native calendar
   */
  async addToNativeCalendar(eventData) {
    try {
      if (!RNCalendarEvents) {
        return null;
      }
      const eventId = await RNCalendarEvents.saveEvent(eventData.title, {
        calendarId: this.nativeCalendarId,
        startDate: eventData.startDate,
        endDate: eventData.endDate,
        location: eventData.location,
        notes: eventData.notes,
        alarms: eventData.alarms,
        description: eventData.notes,
      });

      logger.debug('[STARK] Added to native calendar:', eventId);
      return eventId;
    } catch (error) {
      logger.error('[STARK] Failed to add to native calendar:', error);
      return null;
    }
  }

  /**
   * Remove assignment from calendar
   */
  async removeAssignmentFromCalendar(assignmentId) {
    try {
      const mapping = await this.getEventMapping(assignmentId);

      if (!mapping) {
        logger.debug(
          '[STARK] No calendar event found for assignment:',
          assignmentId,
        );
        return;
      }

      if (mapping.type === 'google' && this.googleAccessToken) {
        await this.removeFromGoogleCalendar(mapping.eventId);
      } else if (mapping.type === 'native') {
        await this.removeFromNativeCalendar(mapping.eventId);
      }

      await this.deleteEventMapping(assignmentId);
    } catch (error) {
      logger.error('[STARK] Error removing assignment from calendar:', error);
    }
  }

  /**
   * Remove event from Google Calendar
   */
  async removeFromGoogleCalendar(eventId) {
    if (!this.googleAccessToken) {
      return;
    }

    try {
      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${this.calendarId}/events/${eventId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${this.googleAccessToken}`,
          },
        },
      );

      if (response.ok) {
        logger.debug('[STARK] Removed from Google Calendar:', eventId);
      } else {
        logger.error(
          '[STARK] Failed to remove from Google Calendar:',
          await response.text(),
        );
      }
    } catch (error) {
      logger.error('[STARK] Error removing from Google Calendar:', error);
    }
  }

  /**
   * Remove event from native calendar
   */
  async removeFromNativeCalendar(eventId) {
    try {
      if (!RNCalendarEvents) {
        return;
      }
      await RNCalendarEvents.removeEvent(eventId);
      logger.debug('[STARK] Removed from native calendar:', eventId);
    } catch (error) {
      logger.error('[STARK] Error removing from native calendar:', error);
    }
  }

  /**
   * Generate iCal format for assignment
   */
  generateICalFormat(assignment) {
    const startDate = moment(assignment.startTime);
    const endDate = moment(assignment.endTime);
    const now = moment();

    const ical = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Open Door Valet//GSeat Pro//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${assignment.id}@gseatpro.opendoorvalet.com`,
      `DTSTAMP:${now.format('YYYYMMDDTHHmmss')}Z`,
      `DTSTART:${startDate.format('YYYYMMDDTHHmmss')}`,
      `DTEND:${endDate.format('YYYYMMDDTHHmmss')}`,
      `SUMMARY:${assignment.clientName} - ${assignment.position || 'Valet'}`,
      `LOCATION:${assignment.clientAddress || assignment.clientName}`,
      `DESCRIPTION:Assignment ID: ${assignment.id}\\n` +
        `Position: ${assignment.position || 'Valet'}\\n` +
        `Rate: $${assignment.rate}/hr\\n` +
        'Check in via GSeat Pro',
      'STATUS:CONFIRMED',
      'TRANSP:OPAQUE',
      'BEGIN:VALARM',
      'TRIGGER:-PT30M',
      'ACTION:DISPLAY',
      'DESCRIPTION:Assignment starting in 30 minutes',
      'END:VALARM',
      'BEGIN:VALARM',
      'TRIGGER:-PT10M',
      'ACTION:DISPLAY',
      'DESCRIPTION:Assignment starting in 10 minutes',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    return ical;
  }

  /**
   * Export assignment as iCal file
   */
  async exportAsICal(assignment) {
    const ical = this.generateICalFormat(assignment);
    const filename = `odv-assignment-${assignment.id}.ics`;

    // Create a data URL
    const dataUrl = `data:text/calendar;charset=utf-8,${encodeURIComponent(
      ical,
    )}`;

    // Open in default calendar app
    Linking.openURL(dataUrl).catch(err => {
      logger.error('[STARK] Failed to export iCal:', err);
    });

    return filename;
  }

  /**
   * Save event mapping to storage
   */
  async saveEventMapping(assignmentId, eventId, type) {
    try {
      const mappings = await this.getEventMappings();
      mappings[assignmentId] = {eventId, type, createdAt: Date.now()};
      await AsyncStorage.setItem(
        '@calendar_mappings',
        JSON.stringify(mappings),
      );
    } catch (error) {
      logger.error('[STARK] Failed to save event mapping:', error);
    }
  }

  /**
   * Get event mapping for assignment
   */
  async getEventMapping(assignmentId) {
    try {
      const mappings = await this.getEventMappings();
      return mappings[assignmentId] || null;
    } catch (error) {
      logger.error('[STARK] Failed to get event mapping:', error);
      return null;
    }
  }

  /**
   * Get all event mappings
   */
  async getEventMappings() {
    try {
      const mappingsStr = await AsyncStorage.getItem('@calendar_mappings');
      return mappingsStr ? JSON.parse(mappingsStr) : {};
    } catch (error) {
      logger.error('[STARK] Failed to get event mappings:', error);
      return {};
    }
  }

  /**
   * Delete event mapping
   */
  async deleteEventMapping(assignmentId) {
    try {
      const mappings = await this.getEventMappings();
      delete mappings[assignmentId];
      await AsyncStorage.setItem(
        '@calendar_mappings',
        JSON.stringify(mappings),
      );
    } catch (error) {
      logger.error('[STARK] Failed to delete event mapping:', error);
    }
  }

  /**
   * Load user preferences
   */
  async loadPreferences() {
    try {
      const prefs = await AsyncStorage.getItem('@calendar_preferences');
      if (prefs) {
        const preferences = JSON.parse(prefs);
        this.syncEnabled = preferences.syncEnabled || false;
        this.calendarId = preferences.calendarId || 'primary';
      }
    } catch (error) {
      logger.error('[STARK] Failed to load calendar preferences:', error);
    }
  }

  /**
   * Save user preferences
   */
  async savePreferences(preferences) {
    try {
      await AsyncStorage.setItem(
        '@calendar_preferences',
        JSON.stringify(preferences),
      );
      this.syncEnabled = preferences.syncEnabled || false;
      this.calendarId = preferences.calendarId || 'primary';
    } catch (error) {
      logger.error('[STARK] Failed to save calendar preferences:', error);
    }
  }

  /**
   * Process voice command for calendar
   */
  async processVoiceCommand(command) {
    const lowerCommand = command.toLowerCase();

    if (lowerCommand.includes('add') && lowerCommand.includes('calendar')) {
      return {
        action: 'sync_all',
        message: 'Adding all your confirmed assignments to calendar',
      };
    }

    if (lowerCommand.includes('remove') && lowerCommand.includes('calendar')) {
      return {
        action: 'unsync_all',
        message: 'Removing assignments from calendar',
      };
    }

    if (lowerCommand.includes('sync') && lowerCommand.includes('calendar')) {
      return {
        action: 'enable_sync',
        message: 'Calendar sync enabled',
      };
    }

    return null;
  }

  /**
   * Sync all confirmed assignments
   */
  async syncAllAssignments(valetId) {
    try {
      const assignmentsSnapshot = await firestore
        .collection('assignments')
        .where('valetId', '==', valetId)
        .where('status', 'in', ['confirmed', 'accepted'])
        .where('startTime', '>', new Date())
        .get();

      let synced = 0;
      for (const doc of assignmentsSnapshot.docs) {
        const assignment = {id: doc.id, ...doc.data};
        const eventId = await this.addAssignmentToCalendar(assignment);
        if (eventId) {
          synced++;
        }
      }

      logger.debug(`[STARK] Synced ${synced} assignments to calendar`);
      return synced;
    } catch (error) {
      logger.error('[STARK] Failed to sync all assignments:', error);
      return 0;
    }
  }

  /**
   * Get service metrics
   */
  getMetrics() {
    return {
      isInitialized: this.isInitialized,
      syncEnabled: this.syncEnabled,
      googleAuthenticated: !!this.googleAccessToken,
      nativeCalendarReady: !!this.nativeCalendarId,
    };
  }
}

// Export singleton instance
export default new CalendarSyncService();
