// /screens/auth/LoginScreen.jsx

import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  ImageBackground,
  Animated,
  Easing,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import {
  GoogleSignin,
  GoogleSigninButton,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { useAuth } from '../../contexts/AuthContext';
import logger from '../../utils/logger/LoggerService.js';

const VEGAS_GOLD = '#AEA36D';

// We'll configure GoogleSignin directly in the useEffect

const LoginScreen = ({navigation}) => {
  const { signIn, signInWithGoogle, testBypass, user, loading } = useAuth();
  const [isSigninInProgress, setIsSigninInProgress] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Configure Google Sign-In directly in the useEffect
    logger.debug('Configuring GoogleSignin...');
    GoogleSignin.configure({
      webClientId:
        '794285235689-2a8upujnt9vqojgltkbig1ifemhji2oa.apps.googleusercontent.com', // Web client (required for ID token)
      offlineAccess: true,
      forceCodeForRefreshToken: true,
    });

    // Check if user is already logged in
    if (user) {
      logger.debug('User already signed in, redirecting');
      // Navigation will be handled by App.js auth state
    }
  }, [user]);

  const handleEmailSignIn = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter both email and password');
      return;
    }

    setError(null);
    setIsSigninInProgress(true);

    try {
      logger.debug('Signing in with email:', email);
      await signIn(email, password);
      logger.debug('Email sign-in successful');
      // Navigation will happen automatically via auth state listener
    } catch (error) {
      // logger.error('Email sign-in error:', error);
      console.log('Email sign-in error:', error);
      let errorMessage = 'Sign in failed';

      // Handle Supabase auth errors
      if (error.message) {
        if (error.message.includes('Invalid login credentials')) {
          errorMessage = 'Invalid email or password';
        } else if (error.message.includes('Email not confirmed')) {
          errorMessage = 'Please check your email and confirm your account';
        } else if (error.message.includes('Too many requests')) {
          errorMessage = 'Too many attempts. Please try again later';
        } else {
          errorMessage = error.message;
        }
      }

      // Alert.alert('Sign In Error', errorMessage);
      setError(errorMessage);
    } finally {
      setIsSigninInProgress(false);
    }
  };

  const handleTestBypass = async () => {
    setError(null);
    setIsSigninInProgress(true);

    try {
      logger.warn('🧪 TEST BYPASS: Activating test mode');
      const result = await testBypass();
      if (result.success) {
        logger.debug('✅ Test bypass successful');
        // Navigation will happen automatically via auth state listener
      } else {
        throw new Error('Test bypass failed');
      }
    } catch (error) {
      logger.error('Test bypass error:', error);
      setError('Test bypass failed: ' + error.message);
    } finally {
      setIsSigninInProgress(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsSigninInProgress(true);

    try {
      logger.debug('LoginScreen: Starting Google Sign-In process...');

      // Sign in with Google through AuthContext
      const result = await signInWithGoogle();

      if (!result.success) {
        throw new Error(result.error || 'Failed to sign in with Google');
      }

      logger.debug('LoginScreen: Google sign-in successful');

      // Navigation will happen automatically via the auth state listener
    } catch (error) {
      logger.error('LoginScreen: Google Sign-In Error:', error);

      if (error.code === statusCodes.SIGN_IN_CANCELLED || error.message?.includes('cancelled')) {
        setError('Sign in was cancelled');
      } else if (error.code === statusCodes.IN_PROGRESS || error.message?.includes('in progress')) {
        setError('Sign in is already in progress');
      } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE || error.message?.includes('Play Services')) {
        setError('Play services not available');
      } else {
        setError('Sign in failed: ' + (error.message || 'Unknown error'));
      }
    } finally {
      setIsSigninInProgress(false);
    }
  };

  // State for email sign-in
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showEmailSignIn, setShowEmailSignIn] = useState(false);

  // Animation state
  const [valetLifeText, setValetLifeText] = useState('');
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const text = '#VALETLIFE';
    let currentIndex = 0;
    let typingInterval;

    // Delay start of animation to ensure it's visible
    const timeout = setTimeout(() => {
      typingInterval = setInterval(() => {
        if (currentIndex <= text.length) {
          setValetLifeText(text.substring(0, currentIndex));
          currentIndex++;
        } else {
          clearInterval(typingInterval);
          // Fade in the sign-in options after typing completes
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 800,
            easing: Easing.ease,
            useNativeDriver: true,
          }).start();
        }
      }, 180); // typing speed - 180ms per character
    }, 800); // delay start by 800ms

    return () => {
      clearTimeout(timeout);
      if (typingInterval) {
        clearInterval(typingInterval);
      }
    };
  }, [fadeAnim]);

  return (
    <ImageBackground
      source={require('../../assets/images/parking-aesthetic.jpg')}
      style={styles.container}>
      <View style={styles.overlay} />

      <KeyboardAvoidingView
        style={styles.keyboardAvoidingContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/images/odv-logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.valetLifeTitle}>{valetLifeText}</Text>
        </View>

        <Animated.View style={[styles.buttonContainer, {opacity: fadeAnim}]}>
          {!showEmailSignIn ? (
          <>
            <TouchableOpacity
              style={styles.customGoogleButton}
              onPress={handleGoogleSignIn}
              disabled={isSigninInProgress || loading}>
              <View style={styles.googleIconContainer}>
                <Text style={styles.googleG}>G</Text>
              </View>
              <Text style={styles.buttonText}>ENTER WITH GOOGLE</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.customEmailButton}
              onPress={() => setShowEmailSignIn(true)}>
              <Text style={styles.emailIcon}>✉</Text>
              <Text style={styles.buttonText}>ENTER WITH EMAIL</Text>
            </TouchableOpacity>

            {/* 🧪 TEST BYPASS BUTTON - Always visible for testing */}
            <TouchableOpacity
              style={styles.testBypassButton}
              onPress={handleTestBypass}
              disabled={isSigninInProgress || loading}>
              <Text style={styles.testBypassIcon}>🧪</Text>
              <Text style={styles.testBypassText}>TEST MODE (BYPASS AUTH)</Text>
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.emailFormContainer}>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>EMAIL</Text>
              <TextInput
                style={styles.input}
                placeholder="youremail@example.com"
                placeholderTextColor="#999"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>PASSWORD</Text>
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor="#999"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
            </View>
            <View style={styles.emailButtonsRow}>
              <TouchableOpacity
                style={[styles.emailActionButton, styles.backButton]}
                onPress={() => setShowEmailSignIn(false)}>
                <Text style={styles.buttonText}>BACK</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.emailActionButton, styles.signInButton]}
                onPress={handleEmailSignIn}
                disabled={isSigninInProgress || loading}>
                <Text style={styles.buttonText}>SIGN IN</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {(isSigninInProgress || loading) && (
          <ActivityIndicator
            size="large"
            color={VEGAS_GOLD}
            style={styles.loader}
          />
        )}

        {error && <Text style={styles.errorText}>{error}</Text>}
        </Animated.View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            2025 Valet Life. All rights reserved.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  keyboardAvoidingContainer: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)', // Dark overlay for better text visibility
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 30,
    marginTop: -100, // Move logo and text up more to make room for login form
  },
  logo: {
    width: 360,
    height: 360,
    marginBottom: 20,
  },

  valetLifeTitle: {
    fontSize: 52,
    fontWeight: '900',
    color: VEGAS_GOLD,
    marginBottom: 20,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: {width: 3, height: 3},
    textShadowRadius: 6,
    letterSpacing: 2,
    fontFamily: 'serif',
  },
  buttonContainer: {
    width: '100%',
    alignItems: 'center',
  },
  customGoogleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1A1A',
    borderWidth: 2,
    borderColor: VEGAS_GOLD,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginBottom: 16,
    width: '80%',
    maxWidth: 300,
  },
  customEmailButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1A1A',
    borderWidth: 2,
    borderColor: VEGAS_GOLD,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    width: '80%',
    maxWidth: 300,
  },
  testBypassButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2A1A0A',
    borderWidth: 2,
    borderColor: '#FF6B00',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: 24,
    width: '80%',
    maxWidth: 300,
  },
  testBypassIcon: {
    color: '#FF6B00',
    fontSize: 24,
    marginRight: 12,
  },
  testBypassText: {
    color: '#FF6B00',
    fontSize: 14,
    fontWeight: 'bold',
    fontFamily: 'monospace',
    letterSpacing: 1,
  },
  buttonIconContainer: {
    width: 28,
    height: 28,
    marginRight: 12,
    backgroundColor: VEGAS_GOLD,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconFallback: {
    color: '#1A1A1A',
    fontSize: 14,
    fontWeight: 'bold',
  },
  emailIcon: {
    color: VEGAS_GOLD,
    fontSize: 38, // Increased by 20% from 32px
    marginRight: 12,
    lineHeight: 40, // Align with text vertically
  },
  googleIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#4285F4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  googleG: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: 'bold',
    fontFamily: 'sans-serif',
  },
  buttonText: {
    // color: VEGAS_GOLD,
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'monospace', // Similar to Rokkitt
    letterSpacing: 1,
  },
  emailFormContainer: {
    width: '80%',
    maxWidth: 300,
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    color: VEGAS_GOLD,
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 6,
    fontFamily: 'monospace', // Similar to Rokkitt
    letterSpacing: 1,
  },
  input: {
    backgroundColor: '#1A1A1A',
    borderWidth: 2,
    borderColor: VEGAS_GOLD,
    borderRadius: 8,
    color: '#FFFFFF',
    paddingHorizontal: 15,
    paddingVertical: 12,
    width: '100%',
    fontFamily: 'monospace', // Similar to Rokkitt
  },
  emailButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  emailActionButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
  },
  backButton: {
    marginRight: 8,
    backgroundColor: '#333333',
    borderColor: VEGAS_GOLD,
  },
  signInButton: {
    marginLeft: 8,
    backgroundColor: VEGAS_GOLD,
    borderColor: VEGAS_GOLD,
  },
  googleButton: {
    width: 240,
    height: 60,
    display: 'none', // Hide the original Google button
  },
  loader: {
    marginTop: 20,
  },
  errorText: {
    color: '#FF6B6B',
    marginTop: 20,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: 20,
  },
  footerText: {
    color: '#777777',
    fontSize: 12,
  },
});

export default LoginScreen;
