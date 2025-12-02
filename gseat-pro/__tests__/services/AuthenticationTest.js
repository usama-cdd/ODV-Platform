/**
 * Authentication System Test Suite
 * Tests Firebase auth, Google Sign-In, and user profile creation
 */

import {jest} from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock Google Sign-In at top level with mock prefix
const mockGoogleSignin = {
  configure: jest.fn(),
  hasPlayServices: jest.fn().mockResolvedValue(true),
  signIn: jest.fn().mockResolvedValue({
    idToken: 'mock-id-token',
    user: {email: 'test@gmail.com', name: 'Test User'},
  }),
};

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: mockGoogleSignin,
}));

// Mock Firebase auth
const mockFirebaseAuth = {
  signInWithEmailAndPassword: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  signInWithCredential: jest.fn(),
  signOut: jest.fn(),
  onAuthStateChanged: jest.fn(),
  currentUser: null,
};

jest.mock('@react-native-firebase/auth', () => () => mockFirebaseAuth);
jest.mock('@react-native-firebase/firestore', () => () => ({
  collection: jest.fn(() => ({
    doc: jest.fn(() => ({
      set: jest.fn().mockResolvedValue({}),
      get: jest
        .fn()
        .mockResolvedValue({exists: true, data: () => mockUserData}),
    })),
  })),
}));

const mockUserData = {
  uid: 'test-user-123',
  email: 'test@gseat.pro',
  displayName: 'Test Valet',
  role: 'valet',
  accessibleGarages: ['garage-1'],
  badges: ['valet-certified'],
};

describe('Authentication System', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    AsyncStorage.clear();
  });

  describe('Email/Password Authentication', () => {
    test('should authenticate with valid credentials', async () => {
      // Mock successful login
      mockFirebaseAuth.signInWithEmailAndPassword.mockResolvedValue({
        user: {uid: 'test-user-123', email: 'test@gseat.pro'},
      });

      const UnifiedAuthService =
        require('../../services/UnifiedAuthService').default;
      const result = await UnifiedAuthService.signInWithEmail(
        'test@gseat.pro',
        'password123',
      );

      expect(result.success).toBe(true);
      expect(result.user.uid).toBe('test-user-123');
      expect(mockFirebaseAuth.signInWithEmailAndPassword).toHaveBeenCalledWith(
        'test@gseat.pro',
        'password123',
      );
    });

    test('should handle authentication errors gracefully', async () => {
      mockFirebaseAuth.signInWithEmailAndPassword.mockRejectedValue(
        new Error('auth/invalid-credential'),
      );

      const UnifiedAuthService =
        require('../../services/UnifiedAuthService').default;
      const result = await UnifiedAuthService.signInWithEmail(
        'invalid@test.com',
        'wrongpass',
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('auth/invalid-credential');
    });
  });

  describe('Google Sign-In Integration', () => {
    test('should authenticate with Google successfully', async () => {
      mockFirebaseAuth.signInWithCredential.mockResolvedValue({
        user: {uid: 'google-user-123', email: 'test@gmail.com'},
      });

      const UnifiedAuthService =
        require('../../services/UnifiedAuthService').default;
      const result = await UnifiedAuthService.signInWithGoogle();

      expect(result.success).toBe(true);
      expect(mockFirebaseAuth.signInWithCredential).toHaveBeenCalled();
    });
  });

  describe('User Profile Management', () => {
    test('should create user profile for new users', async () => {
      const mockFirestore = require('@react-native-firebase/firestore')();
      const newUser = {
        uid: 'new-user-123',
        email: 'newuser@gseat.pro',
        displayName: 'New Valet',
      };

      const UnifiedAuthService =
        require('../../services/UnifiedAuthService').default;
      await UnifiedAuthService.createUserProfile(newUser);

      expect(mockFirestore.collection).toHaveBeenCalledWith('users');
      expect(mockFirestore.collection().doc).toHaveBeenCalledWith(
        'new-user-123',
      );
    });

    test('should load existing user profile', async () => {
      const UnifiedAuthService =
        require('../../services/UnifiedAuthService').default;
      const profile = await UnifiedAuthService.getUserProfile('test-user-123');

      expect(profile).toEqual(mockUserData);
    });
  });

  describe('Session Persistence', () => {
    test('should persist auth state to AsyncStorage', async () => {
      const authState = {
        isAuthenticated: true,
        user: mockUserData,
        lastLoginTime: Date.now(),
      };

      await AsyncStorage.setItem('auth_state', JSON.stringify(authState));
      const stored = await AsyncStorage.getItem('auth_state');
      const parsed = JSON.parse(stored);

      expect(parsed.isAuthenticated).toBe(true);
      expect(parsed.user.uid).toBe('test-user-123');
    });

    test('should handle session restoration', async () => {
      const mockAuthState = {
        isAuthenticated: true,
        user: mockUserData,
        lastLoginTime: Date.now() - 1000, // 1 second ago
      };

      await AsyncStorage.setItem('auth_state', JSON.stringify(mockAuthState));

      const UnifiedAuthService =
        require('../../services/UnifiedAuthService').default;
      const restored = await UnifiedAuthService.restoreSession();

      expect(restored.isAuthenticated).toBe(true);
      expect(restored.user.uid).toBe('test-user-123');
    });
  });

  describe('Role-Based Access Control', () => {
    test('should validate user has required badges for features', () => {
      const UnifiedAuthService =
        require('../../services/UnifiedAuthService').default;
      const hasAccess = UnifiedAuthService.hasFeatureAccess(
        mockUserData,
        'assignment-management',
      );

      expect(hasAccess).toBe(true);
    });

    test('should deny access for insufficient permissions', () => {
      const limitedUser = {...mockUserData, badges: []};
      const UnifiedAuthService =
        require('../../services/UnifiedAuthService').default;
      const hasAccess = UnifiedAuthService.hasFeatureAccess(
        limitedUser,
        'supervisor-override',
      );

      expect(hasAccess).toBe(false);
    });
  });

  describe('Security & Logout', () => {
    test('should clear all data on logout', async () => {
      await AsyncStorage.setItem('auth_state', JSON.stringify(mockUserData));
      await AsyncStorage.setItem('cached_assignments', JSON.stringify([]));

      mockFirebaseAuth.signOut.mockResolvedValue();

      const UnifiedAuthService =
        require('../../services/UnifiedAuthService').default;
      await UnifiedAuthService.signOut();

      const authState = await AsyncStorage.getItem('auth_state');
      expect(authState).toBeNull();
      expect(mockFirebaseAuth.signOut).toHaveBeenCalled();
    });
  });
});

// Integration test helper
export const createTestUser = (overrides = {}) => ({
  uid: 'test-user-123',
  email: 'test@gseat.pro',
  displayName: 'Test Valet',
  role: 'valet',
  accessibleGarages: ['garage-1'],
  badges: ['valet-certified'],
  ...overrides,
});

export const mockAuthSuccess = (user = createTestUser()) => {
  mockFirebaseAuth.currentUser = user;
  mockFirebaseAuth.onAuthStateChanged.mockImplementation(callback => {
    callback(user);
    return jest.fn(); // unsubscribe function
  });
};

export const mockAuthFailure = () => {
  mockFirebaseAuth.currentUser = null;
  mockFirebaseAuth.onAuthStateChanged.mockImplementation(callback => {
    callback(null);
    return jest.fn();
  });
};
