import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import UnifiedAuthService from '../services/UnifiedAuthService.js';
import logger from '../utils/logger/LoggerService.js';

const CACHE_KEY = 'auth:userProfile';

const AuthContext = createContext({
  user: null,
  userProfile: null,
  loading: true,
  isAuthenticated: false,
  signIn: async () => ({success: false, error: 'not-initialised'}),
  signInWithGoogle: async () => ({success: false, error: 'not-initialised'}),
  signOut: async () => ({success: false, error: 'not-initialised'}),
});

export const useAuth = () => useContext(AuthContext);

const deriveState = currentUser => {
  if (!currentUser) {
    return {user: null, profile: null};
  }

  return {
    user: currentUser.firebaseUser || null,
    profile: currentUser.userData || currentUser.valetProfile || null,
  };
};

export const AuthProvider = ({children}) => {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const hydrateFromCache = async () => {
      try {
        const cached = await AsyncStorage.getItem(CACHE_KEY);
        if (!cached || !mounted) {
          return;
        }

        const parsed = JSON.parse(cached);
        setUser(parsed.user || null);
        setUserProfile(parsed.profile || null);
      } catch (error) {
        logger.warn('Failed to hydrate auth cache', error);
      }
    };

    const applyCurrentState = async () => {
      const current = UnifiedAuthService.getCurrentUser?.();
      if (!mounted) {
        return;
      }

      if (current) {
        const {user: newUser, profile} = deriveState(current);
        setUser(newUser);
        setUserProfile(profile);
        try {
          await AsyncStorage.setItem(
            CACHE_KEY,
            JSON.stringify({user: newUser, profile}),
          );
        } catch (error) {
          logger.warn('Unable to cache auth snapshot', error);
        }
      }
      setLoading(false);
    };

    const initialise = async () => {
      try {
        await hydrateFromCache();
        await UnifiedAuthService.initialize?.();
        await applyCurrentState();
      } catch (error) {
        logger.error('AuthProvider failed to initialise', error);
        setLoading(false);
      }
    };

    const unsubscribe = UnifiedAuthService.subscribeToAuthState?.(
      async (firebaseUser, profile) => {
        if (!mounted) {
          return;
        }

        setUser(firebaseUser || null);
        setUserProfile(profile || null);
        setLoading(false);

        try {
          await AsyncStorage.setItem(
            CACHE_KEY,
            JSON.stringify({user: firebaseUser, profile}),
          );
        } catch (error) {
          logger.warn('Unable to update cached auth snapshot', error);
        }
      },
    );

    initialise();

    return () => {
      mounted = false;
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  const signIn = useCallback(async (email, password) => {
    try {
      logger.debug('AuthContext: Starting email sign-in...');
      const result = await UnifiedAuthService.signInWithEmail?.(email, password);
      
      if (!result?.success) {
        logger.error('AuthContext: Sign-in failed', result?.error);
        throw new Error(result?.error || 'Sign-in failed');
      }
      
      // logger.debug('AuthContext: Sign-in successful, updating local state...');
      const current = UnifiedAuthService.getCurrentUser?.();
      console.log('current:=======>>>> ', current);
      const {user: newUser, profile} = deriveState(current);
      setUser(newUser);
      setUserProfile(profile);
      // logger.debug('AuthContext: Local state updated with user', newUser?.uid);
      
      return result;
    } catch (error) {
      logger.error('AuthProvider signIn error', error);
      throw error; // Re-throw to let LoginScreen handle it
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    try {
      logger.debug('AuthProvider: Starting Google sign-in');
      const result = await UnifiedAuthService.signInWithGoogle?.();
      if (!result?.success) {
        logger.error('AuthProvider: Google sign-in failed', result.error);
        return result;
      }
      logger.debug('AuthProvider: Google sign-in successful, updating state');
      const current = UnifiedAuthService.getCurrentUser?.();
      const {user: newUser, profile} = deriveState(current);
      setUser(newUser);
      setUserProfile(profile);
      logger.debug('AuthProvider: State updated with user', newUser?.uid);
      return result;
    } catch (error) {
      logger.error('AuthProvider signInWithGoogle error', error);
      return {success: false, error: error.message};
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      const result = await UnifiedAuthService.signOut?.();
      setUser(null);
      setUserProfile(null);
      await AsyncStorage.removeItem(CACHE_KEY);
      return result;
    } catch (error) {
      logger.error('AuthProvider signOut error', error);
      return {success: false, error: error.message};
    }
  }, []);

  // 🧪 TEST BYPASS: Simulate authenticated user for testing
  // Delegates to UnifiedAuthService which handles auth state properly
  const testBypass = useCallback(async () => {
    logger.warn('⚠️ AuthContext: Delegating to UnifiedAuthService.testBypass()');

    try {
      const result = await UnifiedAuthService.testBypass();

      if (result.success) {
        // Let UnifiedAuthService handle the state update
        // The auth state listener will pick up the change
        logger.debug('✅ AuthContext: Bypass delegation successful');
      }

      return result;
    } catch (error) {
      logger.error('AuthContext: Test bypass failed', error);
      return { success: false, message: error.message };
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      userProfile,
      loading,
      signIn,
      signInWithGoogle,
      signOut,
      testBypass, // 🧪 Test bypass method
      isAuthenticated: !!user,
    }),
    [loading, signIn, signInWithGoogle, signOut, testBypass, user, userProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
