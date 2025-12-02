/**
 * Notification Hooks
 * Provides easy-to-use hooks for push notifications and local notifications
 */

import {useState, useEffect, useCallback} from 'react';
import PushNotificationService from '../services/PushNotificationService';
import logger from '../utils/logger/LoggerService.js';

/**
 * Hook for managing push notifications
 */
export const useNotifications = () => {
  const [isEnabled, setIsEnabled] = useState(false);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initializeNotifications = async () => {
      try {
        const initialized = await PushNotificationService.initialize();
        const enabled = await PushNotificationService.isEnabled();
        const fcmToken = PushNotificationService.getToken();

        setIsEnabled(enabled);
        setToken(fcmToken);
        setLoading(false);

        logger.debug('📱 Notifications initialized:', {
          initialized,
          enabled,
          token: fcmToken,
        });
      } catch (error) {
        logger.error('Error initializing notifications:', error);
        setLoading(false);
      }
    };

    initializeNotifications();
  }, []);

  const requestPermission = useCallback(async () => {
    setLoading(true);
    try {
      const granted = await PushNotificationService.requestPermission();
      setIsEnabled(granted);

      if (granted) {
        const fcmToken = await PushNotificationService.getFCMToken();
        setToken(fcmToken);
      }

      setLoading(false);
      return granted;
    } catch (error) {
      logger.error('Error requesting notification permission:', error);
      setLoading(false);
      return false;
    }
  }, []);

  const sendLocalNotification = useCallback((title, message, data = {}) => {
    PushNotificationService.sendLocalNotification(title, message, data);
  }, []);

  const scheduleNotification = useCallback(
    (title, message, date, data = {}) => {
      PushNotificationService.scheduleNotification(title, message, date, data);
    },
    [],
  );

  const cancelAllNotifications = useCallback(() => {
    PushNotificationService.cancelAllNotifications();
  }, []);

  const registerHandler = useCallback((type, handler) => {
    PushNotificationService.registerHandler(type, handler);
  }, []);

  return {
    isEnabled,
    token,
    loading,
    requestPermission,
    sendLocalNotification,
    scheduleNotification,
    cancelAllNotifications,
    registerHandler,
  };
};

/**
 * Hook for assignment notifications
 */
export const useAssignmentNotifications = () => {
  const {registerHandler, sendLocalNotification, scheduleNotification} =
    useNotifications();

  useEffect(() => {
    // Register handler for assignment notifications
    registerHandler('assignment', data => {
      logger.debug('📱 Assignment notification received:', data);

      switch (data.action) {
        case 'new_assignment':
          sendLocalNotification(
            'New Assignment',
            `You have a new assignment at ${data.location}`,
            {type: 'assignment', assignmentId: data.assignmentId},
          );
          break;
        case 'assignment_updated':
          sendLocalNotification(
            'Assignment Updated',
            `Your assignment at ${data.location} has been updated`,
            {type: 'assignment', assignmentId: data.assignmentId},
          );
          break;
        case 'assignment_cancelled':
          sendLocalNotification(
            'Assignment Cancelled',
            `Your assignment at ${data.location} has been cancelled`,
            {type: 'assignment', assignmentId: data.assignmentId},
          );
          break;
        case 'reminder':
          sendLocalNotification(
            'Assignment Reminder',
            `Your assignment at ${data.location} starts in ${data.timeUntil}`,
            {type: 'assignment', assignmentId: data.assignmentId},
          );
          break;
      }
    });
  }, [registerHandler, sendLocalNotification]);

  const scheduleAssignmentReminder = useCallback(
    (assignment, minutesBefore = 30) => {
      const reminderTime = new Date(assignment.startTime);
      reminderTime.setMinutes(reminderTime.getMinutes() - minutesBefore);

      scheduleNotification(
        'Assignment Reminder',
        `Your assignment at ${assignment.location} starts in ${minutesBefore} minutes`,
        reminderTime,
        {type: 'assignment', assignmentId: assignment.id},
      );
    },
    [scheduleNotification],
  );

  return {
    scheduleAssignmentReminder,
  };
};

/**
 * Hook for payout notifications
 */
export const usePayoutNotifications = () => {
  const {registerHandler, sendLocalNotification} = useNotifications();

  useEffect(() => {
    registerHandler('payout', data => {
      logger.debug('📱 Payout notification received:', data);

      switch (data.action) {
        case 'payout_processed':
          sendLocalNotification(
            'Payout Processed',
            `Your payout of $${data.amount} has been processed`,
            {type: 'payout', payoutId: data.payoutId},
          );
          break;
        case 'payout_pending':
          sendLocalNotification(
            'Payout Pending',
            `Your payout of $${data.amount} is being processed`,
            {type: 'payout', payoutId: data.payoutId},
          );
          break;
      }
    });
  }, [registerHandler, sendLocalNotification]);
};

/**
 * Hook for ticket notifications
 */
export const useTicketNotifications = () => {
  const {registerHandler, sendLocalNotification} = useNotifications();

  useEffect(() => {
    registerHandler('ticket', data => {
      logger.debug('📱 Ticket notification received:', data);

      switch (data.action) {
        case 'ticket_assigned':
          sendLocalNotification(
            'Ticket Assigned',
            `You have been assigned ticket #${data.ticketNumber}`,
            {type: 'ticket', ticketId: data.ticketId},
          );
          break;
        case 'ticket_updated':
          sendLocalNotification(
            'Ticket Updated',
            `Ticket #${data.ticketNumber} has been updated`,
            {type: 'ticket', ticketId: data.ticketId},
          );
          break;
      }
    });
  }, [registerHandler, sendLocalNotification]);
};

/**
 * Hook for general app notifications
 */
export const useAppNotifications = () => {
  const {registerHandler, sendLocalNotification} = useNotifications();

  useEffect(() => {
    registerHandler('general', data => {
      logger.debug('📱 General notification received:', data);

      sendLocalNotification(
        data.title || 'ODV Notification',
        data.message || 'You have a new notification',
        {type: 'general', ...data},
      );
    });
  }, [registerHandler, sendLocalNotification]);

  const sendWelcomeNotification = useCallback(() => {
    sendLocalNotification(
      'Welcome to GSeat Pro!',
      "You're all set up to receive assignment notifications",
      {type: 'general'},
    );
  }, [sendLocalNotification]);

  const sendMaintenanceNotification = useCallback(
    message => {
      sendLocalNotification('App Maintenance', message, {type: 'general'});
    },
    [sendLocalNotification],
  );

  return {
    sendWelcomeNotification,
    sendMaintenanceNotification,
  };
};
