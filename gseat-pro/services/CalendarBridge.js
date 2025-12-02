import {Alert, Platform} from 'react-native';
import logger from '../utils/logger/LoggerService.js';
// Note: Need to install react-native-add-calendar-event
// npm install react-native-add-calendar-event
// For now, using a mock implementation until package is installed
const Calendar = {
  presentEventCreatingDialog: async eventConfig => {
    logger.debug('Calendar integration - event config:', eventConfig);
    // This would show the native calendar dialog
    return {action: 'saved', eventIdentifier: `mock_${Date.now()}`};
  },
};

/**
 * React Native Calendar Bridge
 *
 * Handles native calendar integration for iOS and Android
 * Works with CalendarIntegrationService for web compatibility
 */
class CalendarBridge {
  /**
   * Add event to native device calendar
   */
  async addEventToNativeCalendar(eventData) {
    try {
      if (Platform.OS === 'ios') {
        return await this.addToiOSCalendar(eventData);
      } else if (Platform.OS === 'android') {
        return await this.addToAndroidCalendar(eventData);
      } else {
        throw new Error('Native calendar not supported on this platform');
      }
    } catch (error) {
      logger.error('Native calendar error:', error);
      return {success: false, error: error.message};
    }
  }

  /**
   * iOS Calendar integration using EventKit
   */
  async addToiOSCalendar(eventData) {
    try {
      const eventConfig = {
        title: eventData.summary,
        startDate: eventData.start.dateTime,
        endDate: eventData.end.dateTime,
        location: eventData.location,
        notes: eventData.description,
        navigationBarIOS: {
          tintColor: '#AEA36D', // ODV Vegas Gold
          backgroundColor: 'white',
          titleColor: 'black',
        },
      };

      const eventInfo = await Calendar.presentEventCreatingDialog(eventConfig);

      if (eventInfo.action === 'saved') {
        return {
          success: true,
          platform: 'ios_native',
          eventId: eventInfo.eventIdentifier,
          calendarItemIdentifier: eventInfo.calendarItemIdentifier,
        };
      } else {
        return {
          success: false,
          platform: 'ios_native',
          cancelled: true,
        };
      }
    } catch (error) {
      logger.error('iOS Calendar error:', error);

      // Show helpful error message
      if (error.message.includes('permission')) {
        Alert.alert(
          'Calendar Permission Required',
          'Please enable calendar access in Settings > Privacy & Security > Calendars to add assignments to your calendar.',
          [{text: 'OK'}],
        );
      }

      return {success: false, platform: 'ios_native', error: error.message};
    }
  }

  /**
   * Android Calendar integration
   */
  async addToAndroidCalendar(eventData) {
    try {
      const eventConfig = {
        title: eventData.summary,
        startDate: eventData.start.dateTime,
        endDate: eventData.end.dateTime,
        location: eventData.location,
        notes: eventData.description,
      };

      const eventInfo = await Calendar.presentEventCreatingDialog(eventConfig);

      if (eventInfo.action === 'saved') {
        return {
          success: true,
          platform: 'android_native',
          eventId: eventInfo.eventIdentifier,
        };
      } else {
        return {
          success: false,
          platform: 'android_native',
          cancelled: true,
        };
      }
    } catch (error) {
      logger.error('Android Calendar error:', error);

      // Show helpful error message
      if (error.message.includes('permission')) {
        Alert.alert(
          'Calendar Permission Required',
          'Please grant calendar access to add assignments to your calendar.',
          [{text: 'OK'}],
        );
      }

      return {success: false, platform: 'android_native', error: error.message};
    }
  }

  /**
   * Check if native calendar is available
   */
  async checkCalendarPermissions() {
    try {
      if (Platform.OS === 'ios') {
        // iOS will prompt for permissions when we try to add event
        return {available: true, platform: 'ios'};
      } else if (Platform.OS === 'android') {
        // Android will prompt for permissions when we try to add event
        return {available: true, platform: 'android'};
      } else {
        return {available: false, platform: 'unknown'};
      }
    } catch (error) {
      return {available: false, error: error.message};
    }
  }

  /**
   * Format assignment data for native calendar
   */
  formatAssignmentForCalendar(assignment) {
    const startDateTime = new Date(
      `${assignment.date} ${assignment.startTime}`,
    );
    const endDateTime = new Date(`${assignment.date} ${assignment.endTime}`);

    return {
      summary: `Valet Assignment - ${assignment.clientName}`,
      description: `
Location: ${assignment.locationName}
Client: ${assignment.clientName}
Assignment ID: ${assignment.id}
Instructions: ${assignment.notes || 'Standard valet service'}

🚗 ODV Assignment - Use GSeat-Pro to check in
      `.trim(),
      start: {
        dateTime: startDateTime.toISOString(),
      },
      end: {
        dateTime: endDateTime.toISOString(),
      },
      location: assignment.address || assignment.locationName,
    };
  }

  /**
   * Handle calendar integration from assignment acceptance
   */
  async handleAssignmentCalendarIntegration(assignment, valetId) {
    try {
      // Format assignment for calendar
      const calendarEvent = this.formatAssignmentForCalendar(assignment);

      // Add to native calendar
      const result = await this.addEventToNativeCalendar(calendarEvent);

      // Log result (could send to analytics)
      logger.debug('Assignment calendar integration:', {
        assignmentId: assignment.id,
        valetId,
        result,
      });

      return result;
    } catch (error) {
      logger.error('Assignment calendar integration error:', error);
      return {success: false, error: error.message};
    }
  }
}

export default new CalendarBridge();
