/**
 * Apple Authentication Shim for Android builds
 * Provides mock implementation when Apple Auth is not available
 */

export default {
  Operation: {
    LOGIN: 'LOGIN',
  },
  Scope: {
    EMAIL: 'EMAIL',
    FULL_NAME: 'FULL_NAME',
  },
  Error: {
    CANCELED: 'CANCELED',
  },
  performRequest: () => {
    throw new Error('Apple Sign-in is only available on iOS');
  },
};
