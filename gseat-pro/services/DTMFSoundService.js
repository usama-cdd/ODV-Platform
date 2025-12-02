/**
 * DTMFSoundService - Dual-Tone Multi-Frequency phone button sounds
 *
 * Generates authentic phone dialer sounds when pressing number buttons.
 * React Native compatible version using system sounds and haptic feedback.
 *
 * @author ODV Platform Team
 */

import { Platform, Vibration } from 'react-native';
import logger from '../utils/logger/LoggerService';

// Try to import react-native-sound if available
let Sound = null;
let soundAvailable = false;
try {
  Sound = require('react-native-sound');
  // Check if Sound has the required methods
  if (Sound && typeof Sound.setCategory === 'function') {
    soundAvailable = true;
    logger.debug('react-native-sound available and functional');
  } else {
    Sound = null;
    logger.debug('react-native-sound imported but missing required methods');
  }
} catch (error) {
  Sound = null;
  logger.debug('react-native-sound not available, using haptic feedback only');
}

class DTMFSoundService {
  constructor() {
    this.isInitialized = false;
    this.isEnabled = true;
    this.sounds = {};
    this.useHapticFeedback = true;

    // DTMF tone mapping for different approaches
    this.dtmfMapping = {
      '1': { frequency: [697, 1209], systemSound: 'dtmf_1' },
      '2': { frequency: [697, 1336], systemSound: 'dtmf_2' },
      '3': { frequency: [697, 1477], systemSound: 'dtmf_3' },
      '4': { frequency: [770, 1209], systemSound: 'dtmf_4' },
      '5': { frequency: [770, 1336], systemSound: 'dtmf_5' },
      '6': { frequency: [770, 1477], systemSound: 'dtmf_6' },
      '7': { frequency: [852, 1209], systemSound: 'dtmf_7' },
      '8': { frequency: [852, 1336], systemSound: 'dtmf_8' },
      '9': { frequency: [852, 1477], systemSound: 'dtmf_9' },
      '*': { frequency: [941, 1209], systemSound: 'dtmf_star' },
      '0': { frequency: [941, 1336], systemSound: 'dtmf_0' },
      '#': { frequency: [941, 1477], systemSound: 'dtmf_pound' }
    };
  }

  /**
   * Initialize the sound service
   */
  async initialize() {
    if (this.isInitialized) return;

    try {
      // Initialize react-native-sound if available and functional
      if (soundAvailable && Sound) {
        try {
          Sound.setCategory('Playback');
          await this.loadDTMFSounds();
          logger.debug('🔊 DTMF Sound Service initialized with react-native-sound');
        } catch (soundError) {
          logger.debug('react-native-sound initialization failed, falling back to haptic:', soundError);
          soundAvailable = false;
          Sound = null;
        }
      }

      if (!soundAvailable) {
        // Fallback to system sounds and haptic feedback only
        logger.debug('🔊 DTMF Sound Service initialized with haptic feedback only');
      }

      this.isInitialized = true;
      this.isEnabled = true;

    } catch (error) {
      logger.error('Error initializing DTMF Sound Service:', error);
      // Don't disable the service, just use haptic feedback
      this.isInitialized = true;
      this.isEnabled = true;
    }
  }

  /**
   * Load DTMF sound files (if using react-native-sound)
   */
  async loadDTMFSounds() {
    if (!soundAvailable || !Sound) return;

    try {
      const soundPromises = Object.keys(this.dtmfMapping).map(key => {
        return new Promise((resolve) => {
          try {
            // Try to load custom DTMF sounds, fallback to system beep
            const sound = new Sound('beep.mp3', Sound.MAIN_BUNDLE, (error) => {
              if (error) {
                logger.debug(`Could not load sound for ${key}, will use haptic feedback`);
              }
              this.sounds[key] = sound;
              resolve();
            });
          } catch (error) {
            logger.debug(`Error creating sound for ${key}:`, error);
            resolve();
          }
        });
      });

      await Promise.all(soundPromises);
      logger.debug('DTMF sounds loading completed');
    } catch (error) {
      logger.debug('Error loading DTMF sounds:', error);
      // Clear sounds object if loading failed
      this.sounds = {};
    }
  }

  /**
   * Play DTMF tone for a specific digit
   * @param {string} digit - The digit to play (0-9, *, #)
   * @param {number} duration - Duration in milliseconds (default: 150ms)
   */
  async playTone(digit, duration = 150) {
    if (!this.isEnabled || !this.isInitialized) {
      await this.initialize();
      if (!this.isEnabled) return;
    }

    const dtmfInfo = this.dtmfMapping[digit];
    if (!dtmfInfo) {
      logger.warn(`🔊 No DTMF mapping defined for digit: ${digit}`);
      return;
    }

    try {
      // Method 1: Try to play custom sound if available
      if (soundAvailable && Sound && this.sounds[digit]) {
        try {
          this.sounds[digit].play((success) => {
            if (!success) {
              logger.debug(`Failed to play sound for ${digit}, using haptic feedback`);
            }
            // Always provide haptic feedback as well for better UX
            this.playHapticFeedback(digit);
          });
          return;
        } catch (soundError) {
          logger.debug(`Error playing sound for ${digit}:`, soundError);
          // Continue to haptic feedback
        }
      }

      // Method 2: Use system beep sound (iOS/Android) - Optional
      try {
        if (Platform.OS === 'ios') {
          this.playSystemSound(digit);
        } else if (Platform.OS === 'android') {
          this.playSystemSound(digit);
        }
      } catch (systemSoundError) {
        logger.debug('System sound not available:', systemSoundError);
      }

      // Method 3: Always provide haptic feedback (primary method)
      this.playHapticFeedback(digit);

    } catch (error) {
      logger.debug('Error in playTone, using haptic feedback only:', error);
      // Fallback to haptic feedback only
      try {
        this.playHapticFeedback(digit);
      } catch (hapticError) {
        logger.debug('Haptic feedback also failed:', hapticError);
        // Silent failure - don't crash the app
      }
    }
  }

  /**
   * Play system sound (iOS/Android)
   */
  playSystemSound(digit) {
    try {
      if (Platform.OS === 'ios') {
        // iOS system sound IDs for keypad tones
        const systemSoundID = this.getIOSSystemSoundID(digit);
        if (systemSoundID) {
          // Note: This would require react-native-system-sounds or similar
          logger.debug(`Playing iOS system sound ${systemSoundID} for digit ${digit}`);
        }
      } else if (Platform.OS === 'android') {
        // Android system sounds
        logger.debug(`Playing Android system sound for digit ${digit}`);
        // Note: This would require native Android sound pool implementation
      }
    } catch (error) {
      logger.debug('System sound not available:', error);
    }
  }

  /**
   * Get iOS system sound ID for digit
   */
  getIOSSystemSoundID(digit) {
    // iOS system sound IDs for DTMF tones (if available)
    const soundIDs = {
      '0': 1200, '1': 1201, '2': 1202, '3': 1203, '4': 1204,
      '5': 1205, '6': 1206, '7': 1207, '8': 1208, '9': 1209,
      '*': 1210, '#': 1211
    };
    return soundIDs[digit];
  }

  /**
   * Play haptic feedback
   */
  playHapticFeedback(digit) {
    if (!this.useHapticFeedback) return;

    try {
      // Different vibration patterns for different digits
      const vibrationPattern = this.getVibrationPattern(digit);

      if (Platform.OS === 'android') {
        Vibration.vibrate(vibrationPattern);
      } else if (Platform.OS === 'ios') {
        // iOS uses a simpler vibration API
        Vibration.vibrate();
      }

      logger.debug(`🔊 Haptic feedback for digit: ${digit}`);
    } catch (error) {
      logger.debug('Haptic feedback not available:', error);
    }
  }

  /**
   * Get vibration pattern for digit
   */
  getVibrationPattern(digit) {
    // Different patterns for different types of digits
    const patterns = {
      '0': [50],           // Single short vibration
      '1': [30], '2': [30], '3': [30],  // Short for numbers 1-3
      '4': [40], '5': [40], '6': [40],  // Medium for numbers 4-6
      '7': [50], '8': [50], '9': [50],  // Longer for numbers 7-9
      '*': [30, 30, 30],   // Triple short for star
      '#': [80]            // Long for pound
    };
    return patterns[digit] || [40];
  }

  /**
   * Enable/disable DTMF sounds
   */
  setEnabled(enabled) {
    this.isEnabled = enabled;
    logger.debug(`🔊 DTMF sounds ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Enable/disable haptic feedback
   */
  setHapticEnabled(enabled) {
    this.useHapticFeedback = enabled;
    logger.debug(`📳 Haptic feedback ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Check if DTMF sounds are available
   */
  isAvailable() {
    return this.isEnabled && this.isInitialized;
  }

  /**
   * Play a sequence of DTMF tones (for dialing a number)
   */
  async playSequence(digits, digitDuration = 150, pauseDuration = 50) {
    if (!Array.isArray(digits)) {
      digits = digits.toString().split('');
    }

    for (let i = 0; i < digits.length; i++) {
      await this.playTone(digits[i], digitDuration);

      // Pause between digits (except for the last one)
      if (i < digits.length - 1) {
        await this.delay(pauseDuration);
      }
    }
  }

  /**
   * Utility method to create delays
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Cleanup resources
   */
  cleanup() {
    try {
      if (soundAvailable && Sound && this.sounds) {
        Object.values(this.sounds).forEach(sound => {
          try {
            if (sound && typeof sound.release === 'function') {
              sound.release();
            }
          } catch (error) {
            logger.debug('Error releasing sound:', error);
          }
        });
      }
    } catch (error) {
      logger.debug('Error during cleanup:', error);
    }

    this.sounds = {};
    this.isInitialized = false;
    logger.debug('🔊 DTMF Sound Service cleaned up');
  }

  /**
   * Play special phone sounds using haptic feedback
   */
  async playDialTone(duration = 1000) {
    logger.debug('🔊 Playing dial tone (haptic simulation)');

    // Simulate dial tone with repeated short vibrations
    const vibrationCount = Math.floor(duration / 200);
    for (let i = 0; i < vibrationCount; i++) {
      this.playHapticFeedback('0'); // Use '0' pattern
      await this.delay(200);
    }
  }

  async playBusySignal(cycles = 3) {
    logger.debug('🔊 Playing busy signal (haptic simulation)');

    // Busy signal: short vibration, pause, repeat
    for (let i = 0; i < cycles; i++) {
      Vibration.vibrate([100, 100, 100, 500]); // Short bursts with pause
      await this.delay(1000);
    }
  }

  /**
   * Play ring tone simulation
   */
  async playRingTone(cycles = 3) {
    logger.debug('🔊 Playing ring tone (haptic simulation)');

    // Ring tone: long vibration, long pause
    for (let i = 0; i < cycles; i++) {
      Vibration.vibrate([500, 1000]); // Long ring, long pause
      await this.delay(1500);
    }
  }
}

// Create singleton instance
const dtmfSoundService = new DTMFSoundService();

export default dtmfSoundService;
