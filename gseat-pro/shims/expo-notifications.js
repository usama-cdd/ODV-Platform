const listeners = new Set();
const responseListeners = new Set();

export const AndroidNotificationPriority = {
  MIN: 'min',
  LOW: 'low',
  DEFAULT: 'default',
  HIGH: 'high',
  MAX: 'max',
};

export const requestPermissionsAsync = async () => ({ status: 'granted' });
export const getPermissionsAsync = async () => ({ status: 'granted' });
export const setNotificationHandler = () => {};

export const addNotificationReceivedListener = (callback) => {
  listeners.add(callback);
  return {
    remove() {
      listeners.delete(callback);
    },
  };
};

export const addNotificationResponseReceivedListener = (callback) => {
  responseListeners.add(callback);
  return {
    remove() {
      responseListeners.delete(callback);
    },
  };
};

export const scheduleNotificationAsync = async () => String(Date.now());
export const cancelAllScheduledNotificationsAsync = async () => {};
export const dismissAllNotificationsAsync = async () => {};

export default {
  AndroidNotificationPriority,
  requestPermissionsAsync,
  getPermissionsAsync,
  setNotificationHandler,
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
  scheduleNotificationAsync,
  cancelAllScheduledNotificationsAsync,
  dismissAllNotificationsAsync,
};
