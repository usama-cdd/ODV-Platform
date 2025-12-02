import React, {useState, useEffect} from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Alert,
  Platform,
  Modal,
} from 'react-native';
import {
  Fingerprint,
  Scan,
  Shield,
  Lock,
  Unlock,
  Eye,
  AlertCircle,
  CheckCircle,
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Note: These would be actual biometric libraries in production
// For demo purposes, we'll simulate the functionality
interface BiometricResult {
  success: boolean;
  error?: string;
  biometryType?: 'TouchID' | 'FaceID' | 'Biometrics' | 'none';
}

interface BiometricConfig {
  enabled: boolean;
  type: 'fingerprint' | 'face' | 'both' | 'none';
  fallbackToPin: boolean;
  autoLockTimeout: number; // minutes
  requireBiometricOnStart: boolean;
  requireBiometricForPayments: boolean;
  requireBiometricForSettings: boolean;
}

interface BiometricAuthProps {
  onSuccess: (method: string) => void;
  onError: (error: string) => void;
  onCancel?: () => void;
  reason?: string;
  fallbackTitle?: string;
  cancelTitle?: string;
  visible: boolean;
  requireBiometric?: boolean;
}

export const BiometricAuth: React.FC<BiometricAuthProps> = ({
  onSuccess,
  onError,
  onCancel,
  reason = 'Authenticate to continue',
  fallbackTitle = 'Use PIN',
  cancelTitle = 'Cancel',
  visible,
  requireBiometric = false,
}) => {
  const [biometricType, setBiometricType] = useState<string>('none');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [showPinFallback, setShowPinFallback] = useState(false);
  const [pin, setPin] = useState('');
  const [pinAttempts, setPinAttempts] = useState(0);
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    if (visible) {
      checkBiometricAvailability();
    }
  }, [visible]);

  /**
   * Check what biometric methods are available
   */
  const checkBiometricAvailability = async (): Promise<void> => {
    try {
      // Simulate biometric availability check
      // In production, use react-native-biometrics or similar
      const availability = await simulateBiometricCheck();
      setBiometricType(availability.biometryType || 'none');

      if (availability.biometryType !== 'none' && !requireBiometric) {
        // Automatically start biometric authentication
        setTimeout(() => authenticateWithBiometric(), 500);
      } else if (availability.biometryType === 'none') {
        // Fall back to PIN
        setShowPinFallback(true);
      }
    } catch (error) {
      console.error('Biometric check error:', error);
      setShowPinFallback(true);
    }
  };

  /**
   * Simulate biometric availability check
   */
  const simulateBiometricCheck = async (): Promise<BiometricResult> => {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 100));

    // Simulate different device capabilities
    const capabilities = ['TouchID', 'FaceID', 'Biometrics', 'none'];
    const randomCapability =
      capabilities[Math.floor(Math.random() * capabilities.length)];

    return {
      success: true,
      biometryType: randomCapability as any,
    };
  };

  /**
   * Authenticate using biometric
   */
  const authenticateWithBiometric = async (): Promise<void> => {
    setIsAuthenticating(true);

    try {
      const result = await simulateBiometricAuth();

      if (result.success) {
        onSuccess(biometricType);
      } else {
        throw new Error(result.error || 'Biometric authentication failed');
      }
    } catch (error: any) {
      console.error('Biometric authentication error:', error);

      if (error.message.includes('cancelled')) {
        onCancel?.();
      } else if (error.message.includes('lockout')) {
        Alert.alert(
          'Too Many Attempts',
          'Biometric authentication is temporarily disabled. Please try again later.',
          [{text: 'OK', onPress: () => setShowPinFallback(true)}],
        );
      } else {
        Alert.alert(
          'Authentication Failed',
          'Biometric authentication failed. Would you like to use PIN instead?',
          [
            {text: 'Cancel', onPress: onCancel},
            {text: 'Use PIN', onPress: () => setShowPinFallback(true)},
          ],
        );
      }

      onError(error.message);
    } finally {
      setIsAuthenticating(false);
    }
  };

  /**
   * Simulate biometric authentication
   */
  const simulateBiometricAuth = async (): Promise<BiometricResult> => {
    // Simulate authentication delay
    await new Promise(resolve => setTimeout(resolve, 1500));

    // Simulate success/failure (90% success rate)
    const success = Math.random() < 0.9;

    if (success) {
      return {success: true};
    } else {
      const errors = [
        'Authentication failed',
        'Sensor dirty, please clean and try again',
        'Too many failed attempts',
        'Authentication cancelled',
      ];
      const randomError = errors[Math.floor(Math.random() * errors.length)];

      return {
        success: false,
        error: randomError,
      };
    }
  };

  /**
   * Handle PIN entry
   */
  const handlePinEntry = (digit: string): void => {
    if (pin.length < 4) {
      const newPin = pin + digit;
      setPin(newPin);

      if (newPin.length === 4) {
        setTimeout(() => validatePin(newPin), 100);
      }
    }
  };

  /**
   * Validate entered PIN
   */
  const validatePin = async (enteredPin: string): Promise<void> => {
    try {
      const storedPin = await getStoredPin();

      if (enteredPin === storedPin) {
        onSuccess('PIN');
      } else {
        setPinAttempts(prev => prev + 1);
        setPin('');

        if (pinAttempts >= 2) {
          setIsLocked(true);
          Alert.alert('Too Many Attempts', 'Please try again in 30 seconds.', [
            {text: 'OK'},
          ]);

          // Auto-unlock after 30 seconds
          setTimeout(() => {
            setIsLocked(false);
            setPinAttempts(0);
          }, 30000);

          onError('Too many PIN attempts');
        } else {
          Alert.alert(
            'Incorrect PIN',
            `${3 - pinAttempts - 1} attempts remaining`,
            [{text: 'OK'}],
          );
        }
      }
    } catch (error) {
      console.error('PIN validation error:', error);
      onError('PIN validation failed');
    }
  };

  /**
   * Get stored PIN (in production, this would be securely encrypted)
   */
  const getStoredPin = async (): Promise<string> => {
    try {
      const storedPin = await AsyncStorage.getItem('@GSeatPro:UserPIN');
      return storedPin || '1234'; // Default PIN for demo
    } catch (error) {
      console.error('Failed to get stored PIN:', error);
      return '1234';
    }
  };

  /**
   * Clear PIN entry
   */
  const clearPin = (): void => {
    setPin('');
  };

  /**
   * Delete last PIN digit
   */
  const deleteLastDigit = (): void => {
    setPin(prev => prev.slice(0, -1));
  };

  const getBiometricIcon = () => {
    switch (biometricType) {
      case 'TouchID':
        return Fingerprint;
      case 'FaceID':
        return Scan;
      case 'Biometrics':
        return Fingerprint;
      default:
        return Lock;
    }
  };

  const getBiometricTitle = () => {
    switch (biometricType) {
      case 'TouchID':
        return 'Touch ID';
      case 'FaceID':
        return 'Face ID';
      case 'Biometrics':
        return 'Biometric';
      default:
        return 'Authentication';
    }
  };

  if (!visible) {return null;}

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.container}>
          {!showPinFallback ? (
            // Biometric Authentication UI
            <View style={styles.biometricContainer}>
              <View style={styles.iconContainer}>
                {React.createElement(getBiometricIcon(), {
                  size: 64,
                  color: isAuthenticating ? '#007AFF' : '#666',
                })}
              </View>

              <Text style={styles.title}>{getBiometricTitle()}</Text>
              <Text style={styles.subtitle}>{reason}</Text>

              {isAuthenticating && (
                <Text style={styles.authenticatingText}>Authenticating...</Text>
              )}

              <View style={styles.buttonContainer}>
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={authenticateWithBiometric}
                  disabled={isAuthenticating}>
                  <Text style={styles.primaryButtonText}>
                    {isAuthenticating
                      ? 'Authenticating...'
                      : `Use ${getBiometricTitle()}`}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={() => setShowPinFallback(true)}>
                  <Text style={styles.secondaryButtonText}>
                    {fallbackTitle}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={onCancel}>
                  <Text style={styles.cancelButtonText}>{cancelTitle}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            // PIN Entry UI
            <View style={styles.pinContainer}>
              <View style={styles.iconContainer}>
                <Lock size={64} color="#666" />
              </View>

              <Text style={styles.title}>Enter PIN</Text>
              <Text style={styles.subtitle}>
                Enter your 4-digit PIN to continue

              {isLocked && (
                <View style={styles.lockedContainer}>
                  <AlertCircle size={24} color="#FF3B30" />
                  <Text style={styles.lockedText}>
                    Account temporarily locked
                  </Text>
                </View>
              )}

              {/* PIN Display */}
              <View style={styles.pinDisplay}>
                {[0, 1, 2, 3].map(index => (
                  <View
                    key={index}
                    style={[
                      styles.pinDot,
                      pin.length > index && styles.pinDotFilled,
                    ]}
                  />
                ))}
              </View>

              {/* PIN Keypad */}
              <View style={styles.keypad}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(digit => (
                  <TouchableOpacity
                    key={digit}
                    style={styles.keypadButton}
                    onPress={() =>
                      !isLocked && handlePinEntry(digit.toString())
                    }
                    disabled={isLocked}>
                    <Text style={styles.keypadButtonText}>{digit}</Text>
                  </TouchableOpacity>
                ))}

                <TouchableOpacity
                  style={styles.keypadButton}
                  onPress={() => !isLocked && clearPin()}
                  disabled={isLocked}>
                  <Text style={styles.keypadButtonText}>Clear</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.keypadButton}
                  onPress={() => !isLocked && handlePinEntry('0')}
                  disabled={isLocked}>
                  <Text style={styles.keypadButtonText}>0</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.keypadButton}
                  onPress={() => !isLocked && deleteLastDigit()}
                  disabled={isLocked}>
                  <Text style={styles.keypadButtonText}>⌫</Text>
                </TouchableOpacity>
              </View>

              {/* Back to Biometric */}
              {biometricType !== 'none' && (
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={() => setShowPinFallback(false)}>
                  <Text style={styles.secondaryButtonText}>
                    Use {getBiometricTitle()}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
                <Text style={styles.cancelButtonText}>{cancelTitle}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

/**
 * Biometric Settings Component
 */
interface BiometricSettingsProps {
  config: BiometricConfig;
  onConfigUpdate: (config: BiometricConfig) => void;
}

export const BiometricSettings: React.FC<BiometricSettingsProps> = ({
  config,
  onConfigUpdate,
}) => {
  const [available, setAvailable] = useState<string>('none');

  useEffect(() => {
    checkBiometricAvailability();
  }, []);

  const checkBiometricAvailability = async () => {
    try {
      // Simulate checking availability
      const result = await new Promise<BiometricResult>(resolve => {
        setTimeout(() => {
          resolve({
            success: true,
            biometryType: 'TouchID', // or 'FaceID', 'Biometrics'
          });
        }, 100);
      });

      setAvailable(result.biometryType || 'none');
    } catch (error) {
      setAvailable('none');
    }
  };

  const updateConfig = (updates: Partial<BiometricConfig>) => {
    onConfigUpdate({...config, ...updates});
  };

  return (
    <View style={styles.settingsContainer}>
      <Text style={styles.settingsTitle}>Biometric Authentication</Text>

      <View style={styles.settingItem}>
        <View style={styles.settingInfo}>
          <Shield size={24} color="#007AFF" />
          <View style={styles.settingTextContainer}>
            <Text style={styles.settingTitle}>Enable Biometrics</Text>
            <Text style={styles.settingSubtitle}>
              Use{' '}
              {available === 'TouchID'
                ? 'Touch ID'
                : available === 'FaceID'
                ? 'Face ID'
                : 'biometric authentication'}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          style={[styles.toggle, config.enabled && styles.toggleActive]}
          onPress={() => updateConfig({enabled: !config.enabled})}
          disabled={available === 'none'}>
          <View
            style={[
              styles.toggleIndicator,
              config.enabled && styles.toggleIndicatorActive,
            ]}
          />
        </TouchableOpacity>
      </View>

      {config.enabled && (
        <>
          <View style={styles.settingItem}>
            <View style={styles.settingInfo}>
              <Lock size={24} color="#666" />
              <View style={styles.settingTextContainer}>
                <Text style={styles.settingTitle}>Auto-lock timeout</Text>
                <Text style={styles.settingSubtitle}>
                  Lock app after {config.autoLockTimeout} minutes of inactivity
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.settingItem}>
            <View style={styles.settingInfo}>
              <DollarSign size={24} color="#666" />
              <View style={styles.settingTextContainer}>
                <Text style={styles.settingTitle}>Require for payments</Text>
                <Text style={styles.settingSubtitle}>
                  Authentication required for payment processing
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={[
                styles.toggle,
                config.requireBiometricForPayments && styles.toggleActive,
              ]}
              onPress={() =>
                updateConfig({
                  requireBiometricForPayments:
                    !config.requireBiometricForPayments,
                })
              }>
              <View
                style={[
                  styles.toggleIndicator,
                  config.requireBiometricForPayments &&
                    styles.toggleIndicatorActive,
                ]}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.settingItem}>
            <View style={styles.settingInfo}>
              <Settings size={24} color="#666" />
              <View style={styles.settingTextContainer}>
                <Text style={styles.settingTitle}>Require for settings</Text>
                <Text style={styles.settingSubtitle}>
                  Authentication required to change settings
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={[
                styles.toggle,
                config.requireBiometricForSettings && styles.toggleActive,
              ]}
              onPress={() =>
                updateConfig({
                  requireBiometricForSettings:
                    !config.requireBiometricForSettings,
                })
              }>
              <View
                style={[
                  styles.toggleIndicator,
                  config.requireBiometricForSettings &&
                    styles.toggleIndicatorActive,
                ]}
              />
            </TouchableOpacity>
          </View>
        </>
      )}

      {available === 'none' && (
        <View style={styles.unavailableContainer}>
          <AlertCircle size={24} color="#FF9500" />
          <Text style={styles.unavailableText}>
            Biometric authentication is not available on this device
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 30,
    width: '90%',
    maxWidth: 400,
    alignItems: 'center',
  },
  biometricContainer: {
    alignItems: 'center',
    width: '100%',
  },
  pinContainer: {
    alignItems: 'center',
    width: '100%',
  },
  iconContainer: {
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 30,
  },
  authenticatingText: {
    fontSize: 14,
    color: '#007AFF',
    marginBottom: 20,
  },
  buttonContainer: {
    width: '100%',
    gap: 15,
  },
  primaryButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#007AFF',
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '500',
  },
  cancelButton: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 16,
  },
  lockedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff2f0',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 8,
    marginBottom: 20,
    gap: 8,
  },
  lockedText: {
    color: '#FF3B30',
    fontSize: 14,
    fontWeight: '500',
  },
  pinDisplay: {
    flexDirection: 'row',
    gap: 15,
    marginBottom: 30,
  },
  pinDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#ddd',
  },
  pinDotFilled: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 240,
    marginBottom: 20,
  },
  keypadButton: {
    width: 80,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    margin: 5,
    borderRadius: 10,
    backgroundColor: '#f8f9fa',
  },
  keypadButtonText: {
    fontSize: 24,
    fontWeight: '500',
    color: '#333',
  },
  // Settings styles
  settingsContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    margin: 15,
  },
  settingsTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 20,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingTextContainer: {
    marginLeft: 15,
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  settingSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  toggle: {
    width: 50,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleActive: {
    backgroundColor: '#007AFF',
  },
  toggleIndicator: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  toggleIndicatorActive: {
    transform: [{translateX: 20}],
  },
  unavailableContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff8f0',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginTop: 20,
    gap: 10,
  },
  unavailableText: {
    color: '#FF9500',
    fontSize: 14,
    flex: 1,
  },
});

export default BiometricAuth;
