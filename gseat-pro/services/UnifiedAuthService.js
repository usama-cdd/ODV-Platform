import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../utils/supabase';
// Commented out cross-project import that causes Metro bundler issues
// import baseAuthService from '../../odv-truest/src/lots/shared/services/AuthService.js';

// Simple local auth store for mobile (replaces baseAuthService)
const baseAuthService = {
  currentUser: null,
  initialized: false,

  async initialize() {
    this.initialized = true;
  },

  getCurrentUser() {
    return this.currentUser;
  },

  async setCurrentUser(user) {
    this.currentUser = user ? { firebaseUser: user, userData: user } : null;
  },

  getUserRole() {
    return this.currentUser?.userData?.user_metadata?.role || 'valet';
  },

  async signInWithEmail(email, password) {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        throw error;
      }

      if (data?.user) {
        await this.setCurrentUser(data.user);
        return { success: true, user: data.user };
      }

      return { success: false, error: 'No user returned from sign-in' };
    } catch (error) {
      logger.error('baseAuthService signInWithEmail error:', error);
      throw error;
    }
  },

  async signOut() {
    this.currentUser = null;
    await supabase?.auth?.signOut();
  }
};

import logger from '../utils/logger/LoggerService.js';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';
import appleAuth from '@invertase/react-native-apple-authentication';

const CACHE_KEY = 'auth:cached-user';
const ACTIVITY_TABLE = 'user_activity_logs';
const BADGES_TABLE = 'badge_assignments';
const USERS_TABLE = 'users';

const roleAccessLevels = {
  architect: 3,
  admin: 3,
  council: 3,
  kot: 2,
  captain: 2,
  valet: 1,
  recruit: 0,
};

const featureAccessMatrix = {
  'assignments.manage': ['architect', 'admin', 'kot'],
  'assignments.view': ['architect', 'admin', 'kot', 'captain', 'valet'],
  'radio.transmit': ['architect', 'admin', 'kot', 'captain', 'valet'],
  'radio.listen': ['architect', 'admin', 'kot', 'captain', 'valet', 'recruit'],
  'wallet.payouts': ['architect', 'admin', 'kot', 'captain'],
  'tickets.create': ['architect', 'admin', 'kot', 'captain', 'valet'],
};

class MobileUnifiedAuthService {
  constructor(baseService) {
    this.baseService = baseService;
    this.listeners = new Set();
    this.initialized = false;
    this.cachedUser = null;
    this.authSubscription = null;
  }

  async initialize() {
    if (this.initialized) {
      return;
    }

    try {
      // Initialize OAuth providers
      await this.initializeOAuth();

      await this.baseService.initialize?.();
      await this.loadCachedUser();
      await this.restoreSession();

      if (supabase && !this.authSubscription) {
        this.authSubscription = supabase.auth.onAuthStateChange(
          async () => {
            await this.syncCurrentUser();
            this.notifyListeners();
          },
        );
      }

      this.initialized = true;
    } catch (error) {
      logger.error('UnifiedAuthService initialization failed', error);
    }
  }

  async loadCachedUser() {
    try {
      const raw = await AsyncStorage.getItem(CACHE_KEY);
      this.cachedUser = raw ? JSON.parse(raw) : null;
    } catch (error) {
      logger.warn('UnifiedAuthService could not load cached user', error);
      this.cachedUser = null;
    }
  }

  async persistCachedUser(snapshot) {
    try {
      if (snapshot) {
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));
      } else {
        await AsyncStorage.removeItem(CACHE_KEY);
      }
    } catch (error) {
      logger.warn('UnifiedAuthService failed to persist cache', error);
    }
  }

  getCurrentUser() {
    return this.baseService.getCurrentUser?.() || this.cachedUser;
  }

  async syncCurrentUser() {
    const current = this.baseService.getCurrentUser?.() || null;
    this.cachedUser = current;
    await this.persistCachedUser(current);
    return current;
  }

  async restoreSession() {
    try {
      if (!supabase) {
        logger.warn('Supabase client not initialized, skipping session restore');
        return null;
      }

      const { data, error } = await supabase.auth.getSession();
      if (error) {
        throw error;
      }

      if (data?.session?.user) {
        await this.baseService.setCurrentUser?.(data.session.user);
        return this.syncCurrentUser();
      }

      return null;
    } catch (error) {
      logger.warn('UnifiedAuthService restoreSession error', error);
      return null;
    }
  }

  async ensureAuthenticated() {
    const current = this.getCurrentUser();
    if (current) {
      return current;
    }

    return this.restoreSession();
  }

  isAuthenticated() {
    return !!this.getCurrentUser();
  }

  subscribeToAuthState(callback) {
    if (typeof callback !== 'function') {
      return () => undefined;
    }

    this.listeners.add(callback);

    const snapshot = this.getCurrentUser();
    callback(snapshot?.firebaseUser || null, snapshot?.userData || snapshot?.valetProfile || null);

    return () => {
      this.listeners.delete(callback);
    };
  }

  notifyListeners() {
    const snapshot = this.getCurrentUser();
    for (const listener of this.listeners) {
      try {
        listener(
          snapshot?.firebaseUser || null,
          snapshot?.userData || snapshot?.valetProfile || null,
        );
      } catch (error) {
        logger.warn('UnifiedAuthService listener error', error);
      }
    }
  }

  async signInWithEmail(email, password) {
    try {
      // logger.debug('UnifiedAuthService: Starting email sign-in...');
      const result = await this.baseService.signInWithEmail?.(email, password);
      console.log('result:==========>>> ', result);
      
      if (!result || !result.success) {
        // logger.error('UnifiedAuthService: Email sign-in failed', result?.error);
        return result || { success: false, error: 'Sign-in failed' };
      }

      // logger.debug('UnifiedAuthService: Email sign-in successful, syncing user...');
      await this.syncCurrentUser();
      this.notifyListeners();
      // logger.debug('UnifiedAuthService: Auth state updated and listeners notified');
      
      return result;
    } catch (error) {
      logger.error('UnifiedAuthService: Email sign-in error', error);
      return { success: false, error: error.message || 'Sign-in failed' };
    }
  }

  async initializeOAuth() {
    try {
      // Configure Google Sign-in
      await GoogleSignin.configure({
        webClientId: '794285235689-2a8upujnt9vqojgltkbig1ifemhji2oa.apps.googleusercontent.com', // Web client (auto created by Google Service)
        offlineAccess: true,
        hostedDomain: '',
        forceCodeForRefreshToken: true,
        scopes: ['openid', 'email', 'profile'], // Request ID token explicitly
      });

      logger.debug('OAuth providers initialized with scopes: openid, email, profile');
    } catch (error) {
      logger.error('OAuth initialization failed:', error);
    }
  }

  async signInWithGoogle() {
    try {
      logger.debug('Starting Google Sign-in...');

      // Check if device supports Google Play services
      await GoogleSignin.hasPlayServices();

      // Attempt sign-in - v13+ uses different API
      const response = await GoogleSignin.signIn();

      // Log full response structure for debugging
      logger.debug('Google Sign-In raw response:', JSON.stringify(response, null, 2));

      // v13+ structure: response.type and response.data
      if (response.type !== 'success') {
        logger.error('Google Sign-in did not return success type:', response.type);
        throw new Error(`Google Sign-in failed with type: ${response.type}`);
      }

      const { data: googleData } = response;
      const email = googleData?.user?.email || 'unknown';

      // v13+ returns idToken in data.idToken
      const idToken = googleData?.idToken;

      logger.debug('Google Sign-in successful:', email);
      logger.debug('ID Token extracted:', idToken ? 'YES' : 'NO');
      logger.debug('Response type:', response.type);
      logger.debug('Data keys:', googleData ? Object.keys(googleData) : 'no data');

      if (!idToken) {
        logger.error('No ID token in response. Available keys:', Object.keys(response));
        logger.error('response.data keys:', googleData ? Object.keys(googleData) : 'no data');
        logger.error('Possible issue: Web Client ID may not be configured correctly in Google Cloud Console');
        throw new Error('No ID token returned from Google Sign-In');
      }

      // Sign in to Supabase with Google ID token
      logger.debug('Calling Supabase signInWithIdToken...');
      const { data: supabaseData, error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });

      logger.debug('Supabase response:', { hasData: !!supabaseData, hasError: !!error, hasUser: !!supabaseData?.user });

      if (error) {
        logger.error('Supabase auth error:', error);
        throw new Error(`Supabase auth error: ${error.message}`);
      }

      if (!supabaseData?.user) {
        logger.error('No user returned from Supabase');
        throw new Error('Authentication failed: No user returned from Supabase');
      }

      // Update the base service and cache
      logger.debug('Setting current user...');
      await this.baseService.setCurrentUser?.(supabaseData.user);
      await this.syncCurrentUser();
      this.notifyListeners();

      logger.debug('Google OAuth complete, user authenticated:', supabaseData.user.id);
      return { success: true, user: supabaseData.user };

    } catch (error) {
      logger.error('Google Sign-in failed:', error);

      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        return { success: false, error: 'Sign-in cancelled' };
      } else if (error.code === statusCodes.IN_PROGRESS) {
        return { success: false, error: 'Sign-in already in progress' };
      } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        return { success: false, error: 'Google Play Services not available' };
      }

      // Handle DEVELOPER_ERROR - common configuration issue
      const errorMessage = error.message || 'Google Sign-in failed';
      if (errorMessage.includes('DEVELOPER_ERROR') || errorMessage.includes('10:')) {
        logger.error('🔴 DEVELOPER_ERROR detected. This usually means:');
        logger.error('1. SHA-1 fingerprint not registered in Google Cloud Console');
        logger.error('2. Package name mismatch (expected: gseat.pro)');
        logger.error('3. OAuth client ID not properly configured');
        logger.error(`Current SHA-1: 5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`);
        logger.error(`Web Client ID: 794285235689-2a8upujnt9vqojgltkbig1ifemhji2oa.apps.googleusercontent.com`);

        return {
          success: false,
          error: 'Google Sign-in configuration error. Please use Test Mode (bypass auth) or email sign-in instead.',
          code: 'DEVELOPER_ERROR'
        };
      }

      return { success: false, error: errorMessage };
    }
  }

  async signInWithApple() {
    try {
      if (Platform.OS !== 'ios') {
        return { success: false, error: 'Apple Sign-in is only available on iOS' };
      }

      logger.debug('Starting Apple Sign-in...');

      // Perform the sign-in request
      const appleAuthRequestResponse = await appleAuth.performRequest({
        requestedOperation: appleAuth.Operation.LOGIN,
        requestedScopes: [appleAuth.Scope.EMAIL, appleAuth.Scope.FULL_NAME],
      });

      // Ensure we received an authorization code
      if (!appleAuthRequestResponse.authorizationCode) {
        throw new Error('Apple Sign-in failed: No authorization code received');
      }

      logger.debug('Apple Sign-in successful');

      // Sign in to Supabase with Apple
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: appleAuthRequestResponse.identityToken,
      });

      if (error) {
        throw new Error(`Supabase auth error: ${error.message}`);
      }

      // Update the base service and cache
      await this.baseService.setCurrentUser?.(data.user);
      await this.syncCurrentUser();
      this.notifyListeners();

      logger.debug('Apple OAuth complete, user authenticated');
      return { success: true, user: data.user };

    } catch (error) {
      logger.error('Apple Sign-in failed:', error);

      if (error.code === appleAuth.Error.CANCELED) {
        return { success: false, error: 'Sign-in cancelled' };
      }

      return { success: false, error: error.message || 'Apple Sign-in failed' };
    }
  }

  async signInWithCredential() {
    return {
      success: false,
      error: 'signInWithCredential is not supported in the current mobile flow. Use signInWithEmail instead.',
    };
  }

  async createUser(email, password, profile = {}) {
    try {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        throw error;
      }

      if (data?.user) {
        await this.createUserProfile(data.user.id, {
          email,
          ...profile,
        });
      }

      return { success: true, user: data?.user || null };
    } catch (error) {
      logger.error('UnifiedAuthService createUser error', error);
      return { success: false, error: error.message };
    }
  }

  async createUserProfile(userId, profile) {
    if (!userId) {
      throw new Error('createUserProfile requires a userId');
    }

    const payload = {
      id: userId,
      ...profile,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from(USERS_TABLE).upsert(payload, { onConflict: 'id' });
    if (error) {
      throw error;
    }

    if (this.getCurrentUser()?.firebaseUser?.uid === userId) {
      await this.syncCurrentUser();
      this.notifyListeners();
    }

    return payload;
  }

  async updateUserProfile(userId, updates) {
    if (!userId) {
      throw new Error('updateUserProfile requires a userId');
    }

    const payload = {
      ...updates,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from(USERS_TABLE)
      .update(payload)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    if (this.getCurrentUser()?.firebaseUser?.uid === userId) {
      await this.syncCurrentUser();
      this.notifyListeners();
    }

    return data;
  }

  async getUserProfile(userId) {
    const id = userId || this.getCurrentUser()?.firebaseUser?.uid;
    if (!id) {
      throw new Error('getUserProfile requires a userId');
    }

    const { data, error } = await supabase
      .from(USERS_TABLE)
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    return data;
  }

  async getUserRole(userId) {
    const profile = await this.getUserProfile(userId);
    return (profile?.accountType || profile?.role || 'valet').toLowerCase();
  }

  async hasRole(userId, role) {
    const currentRole = await this.getUserRole(userId);
    return currentRole === role.toLowerCase();
  }

  async getUserBadges(userId) {
    const id = userId || this.getCurrentUser()?.firebaseUser?.uid;
    if (!id) {
      return [];
    }

    const { data, error } = await supabase
      .from(BADGES_TABLE)
      .select(`
        *,
        badge_definitions (
          id,
          badge_type,
          name,
          description,
          icon,
          color,
          category,
          xp_value,
          rarity,
          requirements,
          metadata
        )
      `)
      .eq('user_id', id)
      .eq('is_active', true);

    if (error) {
      throw error;
    }

    return data || [];
  }

  async hasBadge(userIdOrBadge, maybeBadge) {
    const badgeName = maybeBadge ? maybeBadge : userIdOrBadge;
    const userId = maybeBadge ? userIdOrBadge : this.getCurrentUser()?.firebaseUser?.uid;

    if (!userId) {
      return false;
    }

    const badges = await this.getUserBadges(userId);
    return badges.some(badge => {
      const comparator = badge.badge_id || badge.badge_type || badge.name;
      return comparator?.toLowerCase() === badgeName.toLowerCase();
    });
  }

  getFeatureAccessLevel() {
    const role = this.getCurrentUser()?.role || this.baseService.getUserRole?.();
    return roleAccessLevels[String(role || 'valet').toLowerCase()] ?? 0;
  }

  async hasFeatureAccess(feature) {
    const role = (this.getCurrentUser()?.role || this.baseService.getUserRole?.() || 'valet').toLowerCase();
    const allowedRoles = featureAccessMatrix[feature];
    if (!allowedRoles) {
      return this.getFeatureAccessLevel() >= 1;
    }

    return allowedRoles.includes(role);
  }

  async updateUserActivity(action, metadata = {}) {
    const current = this.getCurrentUser();
    if (!current?.firebaseUser?.uid) {
      return false;
    }

    const payload = {
      user_id: current.firebaseUser.uid,
      action,
      metadata,
      platform: 'gseat-pro',
      occurred_at: new Date().toISOString(),
    };

    const { error } = await supabase.from(ACTIVITY_TABLE).insert(payload);
    if (error) {
      logger.warn('Failed to record user activity', error);
      throw error;
    }

    return true;
  }

  async logUserAction(action, metadata = {}) {
    return this.updateUserActivity(action, metadata);
  }

  async sendPasswordResetEmail(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: 'https://app.opendoorvalet.com/reset-password',
    });

    if (error) {
      throw error;
    }

    return true;
  }

  async signOut() {
    const result = await this.baseService.signOut?.();
    await this.syncCurrentUser();
    this.notifyListeners();
    return result;
  }

  /**
   * 🧪 TEST BYPASS: Simulate authenticated user for testing
   * Creates a mock user and bypasses all authentication
   */
  async testBypass() {
    logger.warn('⚠️ TEST BYPASS ACTIVATED - Using mock authentication');

    // Use the test valet UUID from Supabase with real Capital Grille locations
    const testValetId = '00000000-0000-0000-0000-000000000001';

    const mockUser = {
      id: testValetId,
      aud: 'authenticated',
      role: 'authenticated',
      email: 'gseat-test@opendoorvalet.com',
      email_confirmed_at: new Date().toISOString(),
      phone: '',
      confirmed_at: new Date().toISOString(),
      last_sign_in_at: new Date().toISOString(),
      app_metadata: {
        provider: 'test-bypass',
        providers: ['test-bypass']
      },
      user_metadata: {
        role: 'valet',
        firstName: 'GSeat',
        lastName: 'Tester',
        fullName: 'GSeat Tester (Test Mode)'
      },
      identities: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const mockSnapshot = {
      firebaseUser: mockUser,
      userData: {
        id: testValetId,
        email: 'gseat-test@opendoorvalet.com',
        role: 'valet',
        firstName: 'GSeat',
        lastName: 'Tester',
        isActive: true
      },
      valetProfile: null
    };

    // Set the user in baseService
    await this.baseService.setCurrentUser?.(mockUser);

    // Update cache
    this.cachedUser = mockSnapshot;
    await this.persistCachedUser(mockSnapshot);

    // Notify all listeners (this triggers App.js navigation)
    this.notifyListeners();

    logger.debug('✅ Test bypass complete - auth state updated');
    return { success: true, message: 'Test bypass activated' };
  }
}

const authServiceInstance = new MobileUnifiedAuthService(baseAuthService);

authServiceInstance.initialize().catch(error => {
  logger.error('UnifiedAuthService failed to auto-initialize', error);
});

export const AuthService = authServiceInstance;
export default authServiceInstance;
