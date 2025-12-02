/**
 * ElevenLabs Voice Service
 * Text-to-speech synthesis using ElevenLabs API
 *
 * Features:
 * - Tiered voice personas (Logic, Voice, Opal)
 * - Voice caching for common responses
 * - Streaming support for real-time synthesis
 * - Emotion and style control
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import Sound from 'react-native-sound';
import RNFS from 'react-native-fs';
import { Platform } from 'react-native';
import {ELEVENLABS_API_KEY} from '@env';
import logger from '../../utils/logger/LoggerService.js';

// Voice IDs for different tiers (will be configured with actual ElevenLabs voices)
const VOICE_TIERS = {
  logic: {
    voiceId: 'pNInz6obpgDQGcFmaJgB', // Example: Adam (clear, professional)
    name: 'Logic',
    description: 'Clear, professional voice for basic commands',
    settings: {
      stability: 0.7,
      similarity_boost: 0.5,
      style: 0.3,
      use_speaker_boost: true,
    },
  },
  voice: {
    voiceId: 'EXAVITQu4vr4xnSDxMaL', // Example: Bella (warm, friendly)
    name: 'Voice',
    description: 'Warm, friendly voice for operations tier',
    settings: {
      stability: 0.6,
      similarity_boost: 0.7,
      style: 0.5,
      use_speaker_boost: true,
    },
  },
  opal: {
    voiceId: 'A9evEp8yGjv4c3WsIKuY', // Ralf Eisend - Wise, distinguished voice for Buddha
    name: 'Buddha (Ralf Eisend)',
    description: 'Wise, distinguished voice for Buddha AI responses',
    settings: {
      stability: 0.6,
      similarity_boost: 0.75,
      style: 0.5,
      use_speaker_boost: true,
    },
  },
};

// Common responses to cache (reduce API calls)
const CACHED_RESPONSES = {
  confirm: 'Say confirm to proceed.',
  cancel: 'Command cancelled.',
  processing: 'Processing your request.',
  success: 'Command executed successfully.',
  permission_denied: 'You do not have permission for this action.',
  error: 'An error occurred. Please try again.',
  listening: 'Listening...',
  thinking: 'Let me think about that.',
};

class ElevenLabsVoiceService {
  constructor() {
    this.apiKey = null;
    this.baseUrl = 'https://api.elevenlabs.io/v1';
    this.cacheDir = `${RNFS.CachesDirectoryPath}/voice-cache`;
    this.currentSound = null;
    this.initialized = false;
  }

  /**
   * Initialize the service with API key
   */
  async initialize(apiKey) {
    if (this.initialized) {
      return;
    }

    try {
      this.apiKey = apiKey || await this.loadApiKey();

      if (!this.apiKey) {
        logger.warn('⚠️ ElevenLabs API key not configured. Voice synthesis disabled.');
        return;
      }

      // Create cache directory
      const dirExists = await RNFS.exists(this.cacheDir);
      if (!dirExists) {
        await RNFS.mkdir(this.cacheDir);
        logger.debug('📁 Voice cache directory created');
      }

      // Pre-cache common responses
      await this.preCacheCommonResponses();

      this.initialized = true;
      logger.info('✅ ElevenLabs Voice Service initialized');
    } catch (error) {
      logger.error('❌ Failed to initialize ElevenLabs service:', error);
    }
  }

  /**
   * Load API key from storage or environment
   */
  async loadApiKey() {
    try {
      // Try environment variable first (from .env via react-native-dotenv)
      if (ELEVENLABS_API_KEY) {
        return ELEVENLABS_API_KEY;
      }

      // Fall back to AsyncStorage
      const key = await AsyncStorage.getItem('elevenlabs_api_key');
      return key;
    } catch (error) {
      logger.error('Failed to load ElevenLabs API key:', error);
      return null;
    }
  }

  /**
   * Save API key to storage
   */
  async saveApiKey(apiKey) {
    try {
      await AsyncStorage.setItem('elevenlabs_api_key', apiKey);
      this.apiKey = apiKey;
      logger.info('✅ ElevenLabs API key saved');
    } catch (error) {
      logger.error('Failed to save ElevenLabs API key:', error);
    }
  }

  /**
   * Get voice configuration for tier
   */
  getVoiceConfig(tier = 'opal') {
    return VOICE_TIERS[tier] || VOICE_TIERS.opal;
  }

  /**
   * Generate professional phone greeting
   * @param {Object} greetingData - Greeting information
   * @returns {Promise<string>} - Path to generated audio file
   */
  async generatePhoneGreeting(greetingData) {
    try {
      const {
        customerName,
        valetName,
        locationName,
        greetingType = 'callback', // 'callback', 'welcome', 'hold', 'voicemail'
        customMessage,
        voiceTier = 'voice' // Use friendly voice for phone calls
      } = greetingData;

      let text = '';

      switch (greetingType) {
        case 'callback':
          text = customMessage ||
            `Hello ${customerName}, this is ${valetName} from Open Door Valet at ${locationName}. Thank you for choosing our valet service.`;
          break;
        case 'welcome':
          text = customMessage ||
            `Welcome to Open Door Valet at ${locationName}. Your professional valet service is here to assist you.`;
          break;
        case 'hold':
          text = customMessage ||
            `Thank you for holding. Your call is important to us at Open Door Valet. We'll be with you shortly.`;
          break;
        case 'voicemail':
          text = customMessage ||
            `You've reached the voicemail for ${valetName} at Open Door Valet, ${locationName}. Please leave your name, number, and a brief message, and we'll get back to you as soon as possible.`;
          break;
        case 'transfer':
          text = customMessage ||
            `Please hold while I transfer you to ${locationName}. Thank you for your patience.`;
          break;
        default:
          text = customMessage || 'Thank you for calling Open Door Valet.';
      }

      // Use professional phone settings
      const phoneOptions = {
        emotion: 'professional',
        speed: 0.9, // Slightly slower for phone clarity
        cacheKey: `phone_${greetingType}_${customerName || 'generic'}`,
        priority: 'high' // Phone calls need immediate response
      };

      logger.debug('🎙️ Generating phone greeting:', { greetingType, voiceTier, textLength: text.length });

      return await this.synthesizeSpeech(text, voiceTier, phoneOptions);

    } catch (error) {
      logger.error('Error generating phone greeting:', error);
      throw error;
    }
  }

  /**
   * Generate IVR menu options
   * @param {Object} menuData - IVR menu information
   * @returns {Promise<string>} - Path to generated audio file
   */
  async generateIVRMenu(menuData) {
    try {
      const {
        locationName,
        menuOptions = [],
        isMainMenu = true,
        customIntro
      } = menuData;

      let text = '';

      if (isMainMenu) {
        text = customIntro ||
          `Thank you for calling Open Door Valet at ${locationName}. `;
      }

      if (menuOptions.length > 0) {
        text += 'Please select from the following options: ';
        menuOptions.forEach((option, index) => {
          text += `Press ${option.key} for ${option.description}. `;
        });
        text += 'Or stay on the line to speak with a team member.';
      }

      const ivrOptions = {
        emotion: 'professional',
        speed: 0.85, // Slower for menu clarity
        cacheKey: `ivr_${locationName}_${menuOptions.length}`,
        priority: 'high'
      };

      logger.debug('🎙️ Generating IVR menu:', { locationName, optionsCount: menuOptions.length });

      return await this.synthesizeSpeech(text, 'voice', ivrOptions);

    } catch (error) {
      logger.error('Error generating IVR menu:', error);
      throw error;
    }
  }

  /**
   * Synthesize speech from text
   * @param {string} text - Text to synthesize
   * @param {string} tier - Voice tier (logic, voice, opal)
   * @param {Object} options - Additional options
   * @returns {Promise<string>} - Path to audio file
   */
  async synthesizeSpeech(text, tier = 'opal', options = {}) {
    if (!this.initialized || !this.apiKey) {
      logger.warn('⚠️ ElevenLabs not initialized, falling back to TTS');
      return null;
    }

    try {
      // Check cache first
      const cacheKey = this.getCacheKey(text, tier);
      const cachedPath = await this.getCachedAudio(cacheKey);

      if (cachedPath) {
        logger.debug('📦 Using cached voice response');
        return cachedPath;
      }

      logger.debug(`🎤 Synthesizing speech for tier: ${tier}`);

      const voiceConfig = this.getVoiceConfig(tier);
      const response = await this.callElevenLabsAPI(text, voiceConfig, options);

      // Save to cache
      const audioPath = await this.saveAudioToCache(cacheKey, response);

      return audioPath;
    } catch (error) {
      logger.error('❌ Speech synthesis failed:', error);
      return null;
    }
  }

  /**
   * Transcribe audio file using ElevenLabs Speech-to-Text API
   * @param {string} audioFilePath - Path to audio file (.wav, .mp3, .m4a, etc.)
   * @param {Object} options - Transcription options
   * @returns {Promise<Object>} - Transcription result with text
   */
  async transcribeAudio(audioFilePath, options = {}) {
    if (!this.initialized || !this.apiKey) {
      logger.warn('⚠️ ElevenLabs not initialized');
      return {
        success: false,
        error: 'ElevenLabs service not initialized',
        text: '',
      };
    }

    try {
      logger.debug('🎤 Transcribing audio file with ElevenLabs:', audioFilePath);

      // Prepare form data for multipart upload
      const formData = new FormData();

      // Add the audio file using React Native's file URI format
      formData.append('file', {
        uri: Platform.OS === 'android' ? 'file://' + audioFilePath : audioFilePath,
        type: 'audio/wav',
        name: 'audio.wav'
      });

      // Add required model_id (defaults to Scribe v1)
      formData.append('model_id', options.model_id || 'scribe_v1');

      // Add language code - force English to prevent Spanish detection
      // ElevenLabs uses ISO 639-3 codes: 'eng' for English (not 'en-US')
      formData.append('language_code', options.language_code || 'eng');

      // Add additional parameters to improve English transcription
      formData.append('optimize_streaming_latency', '0'); // Better accuracy
      formData.append('output_format', 'json'); // Structured output

      logger.debug('📤 Sending audio to ElevenLabs STT API...');

      // Call ElevenLabs Speech-to-Text API
      const response = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
        method: 'POST',
        headers: {
          'xi-api-key': this.apiKey,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`ElevenLabs STT API error: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      logger.debug('✅ Audio transcribed successfully:', result.text);

      return {
        success: true,
        text: result.text,
        language: result.language_code,
        confidence: result.language_probability,
        words: result.words,
      };

    } catch (error) {
      logger.error('❌ Failed to transcribe audio with ElevenLabs:', error);
      return {
        success: false,
        error: error.message,
        text: '',
      };
    }
  }

  /**
   * Call ElevenLabs API
   */
  async callElevenLabsAPI(text, voiceConfig, options = {}) {
    const url = `${this.baseUrl}/text-to-speech/${voiceConfig.voiceId}`;

    const body = {
      text: text,
      model_id: options.modelId || 'eleven_multilingual_v2',
      voice_settings: {
        ...voiceConfig.settings,
        ...options.voiceSettings,
      },
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Accept': 'audio/mpeg',
        'Content-Type': 'application/json',
        'xi-api-key': this.apiKey,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`ElevenLabs API error: ${response.status} - ${error}`);
    }

    return response.blob();
  }

  /**
   * Save audio blob to cache
   */
  async saveAudioToCache(cacheKey, audioBlob) {
    try {
      const filePath = `${this.cacheDir}/${cacheKey}.mp3`;

      // Convert blob to base64
      const reader = new FileReader();
      const base64Audio = await new Promise((resolve, reject) => {
        reader.onloadend = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(audioBlob);
      });

      // Write to file
      await RNFS.writeFile(filePath, base64Audio, 'base64');

      logger.debug(`💾 Audio cached: ${cacheKey}`);
      return filePath;
    } catch (error) {
      logger.error('Failed to save audio to cache:', error);
      throw error;
    }
  }

  /**
   * Get cached audio file
   */
  async getCachedAudio(cacheKey) {
    try {
      const filePath = `${this.cacheDir}/${cacheKey}.mp3`;
      const exists = await RNFS.exists(filePath);

      if (exists) {
        return filePath;
      }

      return null;
    } catch (error) {
      logger.error('Failed to check cache:', error);
      return null;
    }
  }

  /**
   * Generate cache key from text and tier
   */
  getCacheKey(text, tier) {
    // Simple hash function for cache key
    let hash = 0;
    const str = `${text}_${tier}`;

    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }

    return `voice_${Math.abs(hash)}`;
  }

  /**
   * Pre-cache common responses
   */
  async preCacheCommonResponses() {
    if (!this.initialized || !this.apiKey) {
      return;
    }

    logger.debug('📦 Pre-caching common responses...');

    const tiers = ['logic', 'voice', 'opal'];
    const cached = [];

    for (const [key, text] of Object.entries(CACHED_RESPONSES)) {
      for (const tier of tiers) {
        try {
          const cacheKey = this.getCacheKey(text, tier);
          const exists = await this.getCachedAudio(cacheKey);

          if (!exists) {
            await this.synthesizeSpeech(text, tier);
            cached.push(`${key}_${tier}`);
          }
        } catch (error) {
          logger.error(`Failed to cache ${key} for ${tier}:`, error);
        }
      }
    }

    logger.info(`✅ Pre-cached ${cached.length} common responses`);
  }

  /**
   * Play audio file
   */
  async playAudio(audioPath) {
    try {
      // Stop any currently playing audio
      if (this.currentSound) {
        this.currentSound.stop();
        this.currentSound.release();
      }

      return new Promise((resolve, reject) => {
        this.currentSound = new Sound(audioPath, '', (error) => {
          if (error) {
            logger.error('Failed to load sound:', error);
            reject(error);
            return;
          }

          this.currentSound.play((success) => {
            if (success) {
              logger.debug('🔊 Audio playback completed');
              this.currentSound.release();
              this.currentSound = null;
              resolve();
            } else {
              logger.error('Audio playback failed');
              this.currentSound.release();
              this.currentSound = null;
              reject(new Error('Playback failed'));
            }
          });
        });
      });
    } catch (error) {
      logger.error('Failed to play audio:', error);
      throw error;
    }
  }

  /**
   * Speak text using synthesized voice
   */
  async speak(text, tier = 'opal', options = {}) {
    try {
      logger.debug(`🗣️ Speaking: "${text.substring(0, 50)}..."`);

      const audioPath = await this.synthesizeSpeech(text, tier, options);

      if (!audioPath) {
        logger.warn('⚠️ No audio path returned, skipping playback');
        return;
      }

      await this.playAudio(audioPath);
    } catch (error) {
      logger.error('Failed to speak:', error);
      throw error;
    }
  }

  /**
   * Stop current playback
   */
  stopPlayback() {
    if (this.currentSound) {
      this.currentSound.stop();
      this.currentSound.release();
      this.currentSound = null;
      logger.debug('⏹️ Playback stopped');
    }
  }

  /**
   * Clear voice cache
   */
  async clearCache() {
    try {
      const exists = await RNFS.exists(this.cacheDir);
      if (exists) {
        await RNFS.unlink(this.cacheDir);
        await RNFS.mkdir(this.cacheDir);
        logger.info('🗑️ Voice cache cleared');
      }
    } catch (error) {
      logger.error('Failed to clear cache:', error);
    }
  }

  /**
   * Get cache size
   */
  async getCacheSize() {
    try {
      const files = await RNFS.readDir(this.cacheDir);
      let totalSize = 0;

      for (const file of files) {
        totalSize += file.size;
      }

      return totalSize;
    } catch (error) {
      logger.error('Failed to get cache size:', error);
      return 0;
    }
  }

  /**
   * Test voice synthesis
   */
  async testVoice(tier = 'opal') {
    const testText = `Hello! This is ${VOICE_TIERS[tier].name}, testing voice synthesis.`;

    try {
      await this.speak(testText, tier);
      logger.info(`✅ Voice test successful for tier: ${tier}`);
      return true;
    } catch (error) {
      logger.error(`❌ Voice test failed for tier: ${tier}`, error);
      return false;
    }
  }
}

// Export singleton instance
export default new ElevenLabsVoiceService();
