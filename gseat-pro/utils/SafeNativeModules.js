/**
 * Safe Native Modules Wrapper
 * Prevents NativeEventEmitter warnings by providing safe fallbacks
 */

import { NativeModules, NativeEventEmitter, Platform } from 'react-native';

/**
 * Create a safe NativeEventEmitter that doesn't throw warnings
 */
export function createSafeEventEmitter(nativeModule) {
  if (!nativeModule) {
    return {
      addListener: () => ({ remove: () => {} }),
      removeAllListeners: () => {},
      removeSubscription: () => {},
    };
  }

  // Check if the module has the required methods
  const hasRequiredMethods = 
    typeof nativeModule.addListener === 'function' && 
    typeof nativeModule.removeListeners === 'function';

  if (hasRequiredMethods) {
    try {
      return new NativeEventEmitter(nativeModule);
    } catch (error) {
      console.warn('Failed to create NativeEventEmitter:', error);
    }
  }

  // Return safe fallback
  return {
    addListener: (eventType, listener) => {
      console.warn(`NativeEventEmitter: ${eventType} listener not supported on this platform`);
      return { remove: () => {} };
    },
    removeAllListeners: (eventType) => {
      console.warn(`NativeEventEmitter: removeAllListeners for ${eventType} not supported`);
    },
    removeSubscription: (subscription) => {
      if (subscription && subscription.remove) {
        subscription.remove();
      }
    },
  };
}

/**
 * Safe wrapper for native modules that might not exist
 */
export function getSafeNativeModule(moduleName, fallback = {}) {
  try {
    const module = NativeModules[moduleName];
    if (module) {
      return module;
    }
  } catch (error) {
    console.warn(`Native module ${moduleName} not available:`, error);
  }

  return {
    ...fallback,
    // Add standard NativeEventEmitter methods
    addListener: () => ({ remove: () => {} }),
    removeListeners: () => {},
  };
}

/**
 * Safe Voice module wrapper
 */
export function getSafeVoiceModule() {
  try {
    const Voice = require('@react-native-voice/voice').default;
    console.log('[DEBUG] 🎤 Safe Voice module loaded successfully:', !!Voice);
    return Voice;
  } catch (error) {
    console.warn('[WARN] ⚠️ Voice module not available, using fallback:', error.message);
    return {
      start: () => Promise.resolve(),
      stop: () => Promise.resolve(),
      cancel: () => Promise.resolve(),
      destroy: () => Promise.resolve(),
      removeAllListeners: () => {},
      onSpeechStart: null,
      onSpeechEnd: null,
      onSpeechResults: null,
      onSpeechError: null,
    };
  }
}

/**
 * Safe Sound module wrapper
 */
export function getSafeSoundModule() {
  try {
    const Sound = require('react-native-sound');
    return Sound;
  } catch (error) {
    console.warn('Sound module not available, using fallback');

    // Create a proper fallback class with static methods
    class SafeSound {
      constructor(filename, basePath, onError) {
        this.play = (onEnd) => onEnd && onEnd(true);
        this.pause = () => {};
        this.stop = () => {};
        this.release = () => {};
        this.setVolume = () => {};
        this.getDuration = () => 0;
        this.getCurrentTime = (callback) => callback && callback(0);

        // Call onError callback if provided to simulate loading
        if (onError) {
          setTimeout(() => onError(new Error('Sound module not available')), 0);
        }
      }

      static setCategory(category) {
        console.warn(`Sound.setCategory('${category}') not available, using fallback`);
      }

      static setMode(mode) {
        console.warn(`Sound.setMode('${mode}') not available, using fallback`);
      }

      static setActive(active) {
        console.warn(`Sound.setActive(${active}) not available, using fallback`);
      }
    }

    // Add static properties that might be referenced
    SafeSound.MAIN_BUNDLE = '';
    SafeSound.DOCUMENT = '';
    SafeSound.LIBRARY = '';
    SafeSound.CACHES = '';

    return SafeSound;
  }
}

/**
 * Safe AudioRecord module wrapper
 */
export function getSafeAudioRecordModule() {
  try {
    const { NativeModules } = require('react-native');
    const { RNAudioRecord } = NativeModules;

    // Check if native module actually exists
    if (!RNAudioRecord) {
      throw new Error('RNAudioRecord native module not available');
    }

    const AudioRecord = require('react-native-audio-record');
    return AudioRecord;
  } catch (error) {
    console.warn('AudioRecord module not available, using fallback');
    return {
      init: () => {
        console.warn('AudioRecord.init called on fallback - no-op');
      },
      start: () => {
        console.warn('AudioRecord.start called on fallback - no-op');
        return Promise.resolve();
      },
      stop: () => {
        console.warn('AudioRecord.stop called on fallback - returning empty string');
        return Promise.resolve('');
      },
      on: () => {
        console.warn('AudioRecord.on called on fallback - no-op');
      },
      addListener: () => ({ remove: () => {} }),
      removeListeners: () => {},
    };
  }
}

/**
 * Suppress NativeEventEmitter warnings globally
 */
export function suppressNativeEventEmitterWarnings() {
  const originalWarn = console.warn;
  console.warn = (...args) => {
    const message = args.join(' ');
    
    // Suppress specific NativeEventEmitter warnings
    if (
      message.includes('new NativeEventEmitter()') ||
      message.includes('addListener') ||
      message.includes('removeListeners') ||
      message.includes('EventEmitter.removeListener')
    ) {
      return; // Suppress the warning
    }
    
    // Allow other warnings through
    originalWarn.apply(console, args);
  };
}

// Auto-suppress warnings when this module is imported
if (Platform.OS !== 'web') {
  suppressNativeEventEmitterWarnings();
}

export default {
  createSafeEventEmitter,
  getSafeNativeModule,
  getSafeVoiceModule,
  getSafeSoundModule,
  getSafeAudioRecordModule,
  suppressNativeEventEmitterWarnings,
};
