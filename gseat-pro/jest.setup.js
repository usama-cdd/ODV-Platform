// Removed gesture handler setup since package is not installed
// import 'react-native-gesture-handler/jestSetup';

// Mock only installed Firebase modules
jest.mock('@react-native-firebase/app', () => ({
  app: () => ({
    delete: jest.fn(() => Promise.resolve()),
  }),
}));

jest.mock('@react-native-firebase/messaging', () => ({
  default: () => ({
    requestPermission: jest.fn(() => Promise.resolve(1)),
    getToken: jest.fn(() => Promise.resolve('mockToken')),
    onMessage: jest.fn(),
    onNotificationOpenedApp: jest.fn(),
    getInitialNotification: jest.fn(() => Promise.resolve(null)),
    setBackgroundMessageHandler: jest.fn(),
  }),
}));

// Skip Firebase storage mock - not installed

// Mock React Navigation
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    dispatch: jest.fn(),
    reset: jest.fn(),
    canGoBack: jest.fn(() => true),
  }),
  useRoute: () => ({
    params: {},
    key: 'mockKey',
    name: 'mockName',
  }),
  useFocusEffect: jest.fn(),
  useIsFocused: () => true,
}));

// Mock React Native modules
jest.mock('react-native/Libraries/EventEmitter/NativeEventEmitter');

jest.mock('react-native-permissions', () => ({
  check: jest.fn(() => Promise.resolve('granted')),
  request: jest.fn(() => Promise.resolve('granted')),
  openSettings: jest.fn(() => Promise.resolve()),
  PERMISSIONS: {
    ANDROID: {
      CAMERA: 'android.permission.CAMERA',
      ACCESS_FINE_LOCATION: 'android.permission.ACCESS_FINE_LOCATION',
      ACCESS_COARSE_LOCATION: 'android.permission.ACCESS_COARSE_LOCATION',
      RECORD_AUDIO: 'android.permission.RECORD_AUDIO',
      POST_NOTIFICATIONS: 'android.permission.POST_NOTIFICATIONS',
    },
    IOS: {
      CAMERA: 'ios.permission.CAMERA',
      LOCATION_WHEN_IN_USE: 'ios.permission.LOCATION_WHEN_IN_USE',
      MICROPHONE: 'ios.permission.MICROPHONE',
      NOTIFICATIONS: 'ios.permission.NOTIFICATIONS',
    },
  },
  RESULTS: {
    UNAVAILABLE: 'unavailable',
    DENIED: 'denied',
    LIMITED: 'limited',
    GRANTED: 'granted',
    BLOCKED: 'blocked',
  },
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(() => Promise.resolve()),
  getItem: jest.fn(() => Promise.resolve(null)),
  removeItem: jest.fn(() => Promise.resolve()),
  multiSet: jest.fn(() => Promise.resolve()),
  multiGet: jest.fn(() => Promise.resolve([])),
  multiRemove: jest.fn(() => Promise.resolve()),
  clear: jest.fn(() => Promise.resolve()),
  getAllKeys: jest.fn(() => Promise.resolve([])),
}));

jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(() => Promise.resolve({isConnected: true})),
  addEventListener: jest.fn(() => jest.fn()),
}));

jest.mock('react-native-vector-icons/MaterialIcons', () => 'Icon');
jest.mock('react-native-vector-icons/FontAwesome', () => 'Icon');
jest.mock('react-native-vector-icons/Ionicons', () => 'Icon');

// Mock native modules
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(),
  launchCamera: jest.fn(),
}));

jest.mock('react-native-document-picker', () => ({
  pick: jest.fn(() => Promise.resolve([{uri: 'mockUri', name: 'mockName'}])),
  types: {
    allFiles: 'public.data',
    images: 'public.image',
  },
}));

jest.mock('@react-native-voice/voice', () => ({
  start: jest.fn(() => Promise.resolve()),
  stop: jest.fn(() => Promise.resolve()),
  cancel: jest.fn(() => Promise.resolve()),
  removeAllListeners: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
  isAvailable: jest.fn(() => Promise.resolve(true)),
}));

jest.mock('react-native-sound', () => {
  const mockSound = {
    play: jest.fn(),
    pause: jest.fn(),
    stop: jest.fn(),
    release: jest.fn(),
    setVolume: jest.fn(),
    getDuration: jest.fn(() => 100),
    getCurrentTime: jest.fn(callback => callback(50)),
  };

  const Sound = jest.fn(() => mockSound);
  Sound.setCategory = jest.fn();
  Sound.setMode = jest.fn();
  Sound.setActive = jest.fn();

  return Sound;
});

// Global test data
global.mockUser = {
  uid: 'mockUserId',
  email: 'test@example.com',
  displayName: 'Test User',
};

global.mockProfile = {
  id: 'mockUserId',
  email: 'test@example.com',
  firstName: 'Test',
  lastName: 'User',
  role: 'valet',
  badges: ['parking_pro', 'customer_service'],
  accessibleGarages: ['garage1'],
  isActive: true,
};

global.mockAssignment = {
  id: 'mockAssignmentId',
  valetId: 'mockUserId',
  clientId: 'mockClientId',
  status: 'assigned',
  location: 'Test Location',
  scheduledDate: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

// Suppress console warnings in tests
const originalWarn = console.warn;
const originalError = console.error;

console.warn = (...args) => {
  if (
    args[0] &&
    (args[0].includes('componentWillReceiveProps') ||
      args[0].includes('componentWillMount') ||
      args[0].includes('ReactDOM.render is no longer supported'))
  ) {
    return;
  }
  originalWarn(...args);
};

console.error = (...args) => {
  if (
    args[0] &&
    (args[0].includes('Warning: ReactDOM.render') ||
      args[0].includes('Warning: componentWillReceiveProps'))
  ) {
    return;
  }
  originalError(...args);
};

// Jest automatically sets NODE_ENV to 'test', no need to set it here
