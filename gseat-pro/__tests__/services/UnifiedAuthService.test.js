/**
 * @jest-environment jsdom
 */

import {AuthService as UnifiedAuthService} from '../../../bricksOS/auth/mobile';

// Mock Firebase Auth
const mockUser = {
  uid: 'testUserId',
  email: 'test@example.com',
  displayName: 'Test User',
  emailVerified: true,
};

const mockUserCredential = {
  user: mockUser,
};

jest.mock('@react-native-firebase/auth', () => ({
  default: () => ({
    onAuthStateChanged: jest.fn(callback => {
      callback(mockUser);
      return jest.fn(); // unsubscribe function
    }),
    signInWithEmailAndPassword: jest.fn(() =>
      Promise.resolve(mockUserCredential),
    ),
    createUserWithEmailAndPassword: jest.fn(() =>
      Promise.resolve(mockUserCredential),
    ),
    signInWithCredential: jest.fn(() => Promise.resolve(mockUserCredential)),
    signOut: jest.fn(() => Promise.resolve()),
    sendPasswordResetEmail: jest.fn(() => Promise.resolve()),
    currentUser: mockUser,
    updateProfile: jest.fn(() => Promise.resolve()),
  }),
}));

jest.mock('@react-native-firebase/firestore', () => ({
  default: () => ({
    collection: jest.fn(() => ({
      doc: jest.fn(() => ({
        set: jest.fn(() => Promise.resolve()),
        get: jest.fn(() =>
          Promise.resolve({
            exists: true,
            data: () => ({
              id: 'testUserId',
              email: 'test@example.com',
              firstName: 'Test',
              lastName: 'User',
              role: 'valet',
              badges: ['parking_pro'],
              isActive: true,
            }),
            id: 'testUserId',
          }),
        ),
        update: jest.fn(() => Promise.resolve()),
        onSnapshot: jest.fn(callback => {
          callback({
            exists: true,
            data: () => ({
              id: 'testUserId',
              email: 'test@example.com',
              firstName: 'Test',
              lastName: 'User',
              role: 'valet',
              badges: ['parking_pro'],
              isActive: true,
            }),
            id: 'testUserId',
          });
          return jest.fn();
        }),
      })),
      where: jest.fn(() => ({
        get: jest.fn(() =>
          Promise.resolve({
            docs: [
              {
                id: 'testUserId',
                data: () => ({
                  email: 'test@example.com',
                  role: 'valet',
                }),
              },
            ],
          }),
        ),
      })),
    })),
  }),
}));

describe('UnifiedAuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Authentication State Management', () => {
    test('should subscribe to auth state changes', () => {
      const mockCallback = jest.fn();
      const unsubscribe = UnifiedAuthService.subscribeToAuthState(mockCallback);

      expect(typeof unsubscribe).toBe('function');
      expect(mockCallback).toHaveBeenCalledWith(mockUser, expect.any(Object));
    });

    test('should get current user', async () => {
      const user = await UnifiedAuthService.getCurrentUser();
      expect(user).toBeDefined();
      expect(user.uid).toBe('testUserId');
    });

    test('should check if user is authenticated', async () => {
      const isAuthenticated = await UnifiedAuthService.isAuthenticated();
      expect(isAuthenticated).toBe(true);
    });
  });

  describe('Sign In Operations', () => {
    test('should sign in with email and password', async () => {
      const email = 'test@example.com';
      const password = 'password123';

      const result = await UnifiedAuthService.signInWithEmail(email, password);
      expect(result).toBeDefined();
      expect(result.user.uid).toBe('testUserId');
    });

    test('should handle sign in errors', async () => {
      const mockAuth = require('@react-native-firebase/auth').default();
      mockAuth.signInWithEmailAndPassword.mockRejectedValueOnce(
        new Error('Invalid credentials'),
      );

      const email = 'invalid@example.com';
      const password = 'wrongpassword';

      await expect(
        UnifiedAuthService.signInWithEmail(email, password),
      ).rejects.toThrow('Invalid credentials');
    });

    test('should sign in with Google credential', async () => {
      const mockCredential = {providerId: 'google.com'};

      const result = await UnifiedAuthService.signInWithCredential(
        mockCredential,
      );
      expect(result).toBeDefined();
      expect(result.user.uid).toBe('testUserId');
    });
  });

  describe('Sign Up Operations', () => {
    test('should create user with email and password', async () => {
      const email = 'newuser@example.com';
      const password = 'password123';
      const profile = {
        firstName: 'New',
        lastName: 'User',
        role: 'valet',
      };

      const result = await UnifiedAuthService.createUser(
        email,
        password,
        profile,
      );
      expect(result).toBeDefined();
      expect(result.user.uid).toBe('testUserId');
    });

    test('should handle user creation errors', async () => {
      const mockAuth = require('@react-native-firebase/auth').default();
      mockAuth.createUserWithEmailAndPassword.mockRejectedValueOnce(
        new Error('Email already in use'),
      );

      const email = 'existing@example.com';
      const password = 'password123';
      const profile = {firstName: 'Test', lastName: 'User', role: 'valet'};

      await expect(
        UnifiedAuthService.createUser(email, password, profile),
      ).rejects.toThrow('Email already in use');
    });
  });

  describe('Profile Management', () => {
    test('should get user profile', async () => {
      const userId = 'testUserId';
      const profile = await UnifiedAuthService.getUserProfile(userId);

      expect(profile).toBeDefined();
      expect(profile.id).toBe('testUserId');
      expect(profile.role).toBe('valet');
      expect(profile.badges).toContain('parking_pro');
    });

    test('should update user profile', async () => {
      const userId = 'testUserId';
      const updates = {
        firstName: 'Updated',
        lastName: 'Name',
      };

      await expect(
        UnifiedAuthService.updateUserProfile(userId, updates),
      ).resolves.not.toThrow();
    });

    test('should create user profile after registration', async () => {
      const userId = 'newUserId';
      const profileData = {
        firstName: 'New',
        lastName: 'User',
        email: 'newuser@example.com',
        role: 'valet',
      };

      await expect(
        UnifiedAuthService.createUserProfile(userId, profileData),
      ).resolves.not.toThrow();
    });

    test('should handle profile not found', async () => {
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore.collection().doc().get.mockResolvedValueOnce({
        exists: false,
      });

      const userId = 'nonexistentuser';
      const profile = await UnifiedAuthService.getUserProfile(userId);

      expect(profile).toBeNull();
    });
  });

  describe('Role and Permission Management', () => {
    test('should check user role', async () => {
      const userId = 'testUserId';
      const role = await UnifiedAuthService.getUserRole(userId);

      expect(role).toBe('valet');
    });

    test('should check if user has required role', async () => {
      const userId = 'testUserId';
      const hasRole = await UnifiedAuthService.hasRole(userId, 'valet');

      expect(hasRole).toBe(true);
    });

    test('should check user badges', async () => {
      const userId = 'testUserId';
      const badges = await UnifiedAuthService.getUserBadges(userId);

      expect(Array.isArray(badges)).toBe(true);
      expect(badges).toContain('parking_pro');
    });

    test('should check if user has specific badge', async () => {
      const userId = 'testUserId';
      const hasBadge = await UnifiedAuthService.hasBadge(userId, 'parking_pro');

      expect(hasBadge).toBe(true);
    });
  });

  describe('Activity Tracking', () => {
    test('should update user activity', async () => {
      const activity = 'app_open';

      await expect(
        UnifiedAuthService.updateUserActivity(activity),
      ).resolves.not.toThrow();
    });

    test('should log user action', async () => {
      const action = 'ticket_created';
      const metadata = {ticketId: 'ticket123'};

      await expect(
        UnifiedAuthService.logUserAction(action, metadata),
      ).resolves.not.toThrow();
    });
  });

  describe('Sign Out Operations', () => {
    test('should sign out user', async () => {
      await expect(UnifiedAuthService.signOut()).resolves.not.toThrow();
    });

    test('should handle sign out errors', async () => {
      const mockAuth = require('@react-native-firebase/auth').default();
      mockAuth.signOut.mockRejectedValueOnce(new Error('Sign out failed'));

      await expect(UnifiedAuthService.signOut()).rejects.toThrow(
        'Sign out failed',
      );
    });
  });

  describe('Password Management', () => {
    test('should send password reset email', async () => {
      const email = 'test@example.com';

      await expect(
        UnifiedAuthService.sendPasswordResetEmail(email),
      ).resolves.not.toThrow();
    });

    test('should handle password reset errors', async () => {
      const mockAuth = require('@react-native-firebase/auth').default();
      mockAuth.sendPasswordResetEmail.mockRejectedValueOnce(
        new Error('User not found'),
      );

      const email = 'nonexistent@example.com';

      await expect(
        UnifiedAuthService.sendPasswordResetEmail(email),
      ).rejects.toThrow('User not found');
    });
  });

  describe('Error Handling', () => {
    test('should handle network errors gracefully', async () => {
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore
        .collection()
        .doc()
        .get.mockRejectedValueOnce(new Error('Network error'));

      const userId = 'testUserId';
      await expect(UnifiedAuthService.getUserProfile(userId)).rejects.toThrow(
        'Network error',
      );
    });

    test('should handle Firestore permission errors', async () => {
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore
        .collection()
        .doc()
        .update.mockRejectedValueOnce(new Error('Permission denied'));

      const userId = 'testUserId';
      const updates = {firstName: 'Updated'};

      await expect(
        UnifiedAuthService.updateUserProfile(userId, updates),
      ).rejects.toThrow('Permission denied');
    });
  });

  describe('Offline Support', () => {
    test('should handle offline mode', async () => {
      // Mock offline state
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore
        .collection()
        .doc()
        .get.mockRejectedValueOnce(new Error('Offline'));

      const userId = 'testUserId';
      const profile = await UnifiedAuthService.getUserProfile(userId);

      // Should handle gracefully or return cached data
      expect(profile).toBeDefined();
    });
  });
});
