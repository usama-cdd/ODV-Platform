export const Accuracy = {
  Lowest: 1,
  Low: 2,
  Balanced: 3,
  High: 4,
  Highest: 5,
  BestForNavigation: 6,
};

export const requestForegroundPermissionsAsync = async () => ({ status: 'granted' });
export const requestBackgroundPermissionsAsync = async () => ({ status: 'granted' });
export const requestPermission = async () => ({ status: 'granted' });
export const getCurrentPositionAsync = async () => ({
  coords: {
    latitude: 0,
    longitude: 0,
    accuracy: 50,
  },
  timestamp: Date.now(),
});

export const watchPositionAsync = async (_options, callback) => {
  const location = await getCurrentPositionAsync();
  callback(location);
  return {
    remove() {},
  };
};

export const subscribeToLocationUpdates = (callback) => {
  const location = {
    latitude: 0,
    longitude: 0,
    accuracy: 50,
    timestamp: Date.now(),
  };
  callback(location);
  return {
    remove() {},
  };
};

export const unsubscribeFromLocationUpdates = (subscription) => {
  if (subscription && typeof subscription.remove === 'function') {
    subscription.remove();
  }
};

export const configure = () => {};

export default {
  Accuracy,
  requestForegroundPermissionsAsync,
  requestBackgroundPermissionsAsync,
  requestPermission,
  getCurrentPositionAsync,
  watchPositionAsync,
  subscribeToLocationUpdates,
  unsubscribeFromLocationUpdates,
  configure,
};
