import { Platform, PermissionsAndroid, Alert } from 'react-native';
import RNFS from 'react-native-fs';
import { auth } from '../auth/authAdapter';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';
import AudioRecord from 'react-native-audio-record';
import Sound from 'react-native-sound';
import Voice from '@react-native-voice/voice';

// Initialize Sound library
Sound.setCategory('Playback');

// Use a simple recording approach with Voice API and file system
// This replaces the problematic react-native-nitro-sound

/**
 * AudioService - Real audio recording and playback for voice radio system
 * Replaces Zello with integrated AI-powered radio communication
 */
class AudioService {
  constructor() {
    // Initialize AudioRecord with high-quality settings
    this.isRecording = false;
    this.currentChannel = null;
    this.recordingStartTime = null;
    this.recordingPath = null;
    this.currentSound = null;
    this.isAIModeRecording = false;
    this.lastTranscription = '';
    this.lastSpeechError = null; // Track the last speech recognition error
    this.isRecovering = false; // Flag to prevent multiple simultaneous recoveries
    this.audioRecordAvailable = false; // Track if native module is available

    // Real-time streaming mode (Zello-style)
    this.isStreamingMode = false;
    this.isTransmitting = false;
    this.isRecordingActive = false; // Track if AudioRecord is actually recording (prevents race condition crash)
    this.streamingSubscription = null;
    this.activationDelay = 1000; // 1 second like Zello
    this.activationTimer = null;
    this.streamingInterval = null;
    this.sequenceNumber = 0;
    this.currentChannel = null;
    this.currentUser = null;

    // Initialize Sound for playback
    try {
      Sound.setCategory('Playback');
    } catch (error) {
      logger.warn('Sound.setCategory not available, using fallback');
    }

    // Initialize AudioRecord
    this.initializeAudioRecord();

    // Initialize Voice recognition
    this.initializeVoiceRecognition();
  }

  /**
   * Initialize AudioRecord with optimal settings for live radio transmission
   */
  initializeAudioRecord() {
    try {
      // Check if native module is available first
      const { NativeModules } = require('react-native');
      if (!NativeModules.RNAudioRecord) {
        logger.error('❌ RNAudioRecord native module not available');
        logger.error('📋 Available native modules:', Object.keys(NativeModules).filter(name => name.includes('Audio') || name.includes('Record')));
        this.audioRecordAvailable = false;
        return false;
      }

      const options = {
        sampleRate: 16000,  // 16kHz for voice (optimal for speech recognition)
        channels: 1,        // Mono for radio transmission
        bitsPerSample: 16,  // 16-bit quality
        audioSource: 7,     // VOICE_COMMUNICATION for clearer voice (better than VOICE_RECOGNITION)
        wavFile: 'radio_transmission.wav' // Keep WAV for now, convert on upload
      };

      AudioRecord.init(options);
      this.audioRecordAvailable = true;
      logger.debug('📻 AudioRecord initialized for live radio transmission:', options);
      return true;
    } catch (error) {
      logger.error('❌ AudioRecord initialization failed:', error);
      this.audioRecordAvailable = false;
      return false;
    }
  }

  /**
   * Diagnostic function to check audio recording capabilities
   */
  async diagnoseAudioCapabilities() {
    const { NativeModules } = require('react-native');
    const diagnosis = {
      nativeModuleAvailable: !!NativeModules.RNAudioRecord,
      audioRecordAvailable: this.audioRecordAvailable,
      availableAudioModules: Object.keys(NativeModules).filter(name =>
        name.includes('Audio') || name.includes('Record') || name.includes('Sound')
      ),
      microphonePermission: await this.requestMicrophonePermission()
    };

    logger.debug('🔍 Audio Capabilities Diagnosis:', diagnosis);
    return diagnosis;
  }

  /**
   * Initialize speech recognition for AI mode
   */
  initializeVoiceRecognition() {
    try {
      // Remove any existing listeners first
      if (Voice && typeof Voice.removeAllListeners === 'function') {
        Voice.removeAllListeners();
      }

      // Set up new listeners
      Voice.onSpeechStart = this.onSpeechStart.bind(this);
      Voice.onSpeechEnd = this.onSpeechEnd.bind(this);
      Voice.onSpeechResults = this.onSpeechResults.bind(this);
      Voice.onSpeechPartialResults = this.onSpeechPartialResults.bind(this);
      Voice.onSpeechVolumeChanged = this.onSpeechVolumeChanged.bind(this);
      Voice.onSpeechError = this.onSpeechError.bind(this);

      logger.debug('🎤 Voice recognition listeners initialized (including partial results & volume)');
    } catch (error) {
      logger.error('❌ Error initializing voice recognition:', error);
    }
  }

  /**
   * Gracefully handle navigation-triggered audio session cleanup
   * Call this before navigation to prevent client errors
   */
  async prepareForNavigation() {
    try {
      logger.debug('🧭 Preparing audio session for navigation...');

      // Stop any active recording
      if (this.isRecording || this.isAIModeRecording) {
        await this.stopRecording();
      }

      // Stop speech recognition if active
      if (Voice && typeof Voice.stop === 'function') {
        await Voice.stop();
      }

      logger.debug('✅ Audio session prepared for navigation');
    } catch (error) {
      logger.debug('⚠️ Error preparing for navigation:', error.message);
    }
  }

  /**
   * Request microphone permissions
   */
  async requestMicrophonePermission() {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'RealRap Radio Microphone Permission',
            message:
              'RealRap Radio needs access to your microphone for voice communication',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          },
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        logger.error('Error requesting microphone permission:', err);
        return false;
      }
    }
    return true; // iOS permissions handled in Info.plist
  }

  /**
   * Alias for requestMicrophonePermission (compatibility)
   */
  async requestPermissions() {
    return await this.requestMicrophonePermission();
  }

  /**
   * Check if microphone permissions are granted
   */
  async checkMicrophonePermission() {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
        );
        return granted;
      } catch (error) {
        logger.error('Error checking microphone permission:', error);
        return false;
      }
    }
    return true; // iOS permissions assumed granted if app is running
  }

  /**
   * Start recording audio for radio transmission
   */
  async startRecording(channelId, isAIMode = false) {
    try {
      logger.debug(
        '🎙️ Starting recording for channel:',
        channelId,
        'AI Mode:',
        isAIMode,
      );

      // Check permissions first
      const hasPermission = await this.requestMicrophonePermission();
      if (!hasPermission) {
        Alert.alert(
          'Permission Denied',
          'Microphone permission is required for voice communication',
        );
        return false;
      }

      if (this.isRecording) {
        // Guard against duplicate startRecording calls (Oct 30, 2025 fix)
        // If already recording for the same channel/mode, ignore duplicate call
        if (this.currentChannel === channelId && this.isAIModeRecording === isAIMode) {
          logger.debug('⚠️ Already recording for this channel/mode - ignoring duplicate startRecording call');
          return true; // Return true since recording is already active
        }

        // Different channel/mode - stop existing recording first
        logger.debug('🔄 Switching channels - stopping current recording');
        await this.stopRecording(true); // Pass true to skip warnings
      }

      this.isRecording = true;
      this.currentChannel = channelId;
      this.recordingStartTime = new Date();
      this.isAIModeRecording = isAIMode;

      // AI Mode - Use AudioRecord + Cloud Transcription (Voice library is unreliable)
      if (isAIMode) {
        logger.debug('🤖 AI Mode - Using AudioRecord for audio capture + cloud transcription');

        // Generate unique filename for AI mode recording
        const timestamp = Date.now();
        const filename = `ai_voice_${timestamp}.m4a`;
        this.recordingPath = `${RNFS.DocumentDirectoryPath}/${filename}`;

        logger.debug('📁 AI Mode recording to:', filename);

        // Start AudioRecord
        try {
          AudioRecord.start();
          logger.debug('🎙️ AI Mode recording started with AudioRecord');
        } catch (error) {
          logger.error('❌ Failed to start AudioRecord for AI mode:', error);
          return false;
        }

        return true;
      }

      // Radio Mode - Use AudioRecord for raw audio recording
      logger.debug('📻 Radio Mode - Using AudioRecord for audio capture');

      // Generate unique filename
      const timestamp = Date.now();
      const userId = auth.currentUser?.uid || 'anonymous';
      const fileName = `voice_${channelId}_${userId}_${timestamp}.mp4`;

      // Set recording path - just use the filename
      // The library will handle the directory internally
      this.recordingPath = fileName;

      logger.debug('📁 Recording filename:', fileName);

      // Configure audio settings for optimal quality
      // Using numeric values expected by the library
      const audioSet = {
        AudioEncoderAndroid: 3, // AAC encoder (AudioEncoder.AAC = 3)
        AudioSourceAndroid: 1, // Microphone source (AudioSource.MIC = 1)
        AVEncoderAudioQualityKeyIOS: 127, // High quality
        AVNumberOfChannelsKeyIOS: 2,
        AVFormatIDKeyIOS: 'aac',
        // Add sample rate and bit rate for better quality
        SampleRate: 44100,
        AudioChannels: 2,
        AudioEncodingBitRate: 128000,
      };

      // Check if AudioRecord is available
      if (!this.audioRecordAvailable) {
        logger.error('❌ AudioRecord native module not available - cannot record audio');
        Alert.alert(
          'Recording Unavailable',
          'Audio recording is not available on this device. Please check that the app has microphone permissions and the native audio module is properly installed.',
          [{ text: 'OK' }]
        );
        return false;
      }

      // Start recording with AudioRecord
      try {
        // Generate unique filename for this recording
        const timestamp = Date.now();
        const filename = `voice_${channelId}_${auth.currentUser?.uid || 'unknown'}_${timestamp}.m4a`;
        this.recordingPath = `${RNFS.DocumentDirectoryPath}/${filename}`;

        logger.debug('📁 Recording filename:', filename);

        // Start recording
        AudioRecord.start();
        logger.debug('🎙️ Recording started with AudioRecord');

      } catch (recorderError) {
        logger.error('❌ Recorder error:', recorderError);
        Alert.alert(
          'Recording Failed',
          'Failed to start audio recording. Please try again or restart the app.',
          [{ text: 'OK' }]
        );
        return false;
      }

      // Note: AudioRecord doesn't provide real-time metering
      // For UI feedback, we can use a simple timer or the Voice API events

      return true;
    } catch (error) {
      logger.error('❌ Error starting recording:', error);
      this.isRecording = false;
      return false;
    }
  }

  /**
   * Set the current channel for transmission
   */
  setChannel(channelId) {
    this.currentChannel = channelId;
    logger.info(`📻 Channel set to: ${channelId}`);
  }

  /**
   * Enable Zello-style real-time streaming mode
   */
  enableStreamingMode(enabled = true) {
    this.isStreamingMode = enabled;
    logger.info(`📻 Streaming mode ${enabled ? 'ENABLED' : 'DISABLED'} - ${enabled ? 'Zello-style real-time' : 'Voice message mode'}`);
  }

  /**
   * Start real-time transmission (Zello-style PTT)
   */
  async startRealTimeTransmission() {
    if (this.isTransmitting) {
      logger.warn('Already transmitting');
      return false;
    }

    if (!this.currentChannel) {
      logger.error('No channel set for transmission');
      return false;
    }

    try {
      logger.info('🎙️ Starting real-time transmission (Zello-style)...');
      this.isTransmitting = true;

      // Announce transmission start immediately
      await this.announceTransmissionState('activating');

      // Zello-style activation delay
      this.activationTimer = setTimeout(async () => {
        await this.beginLiveTransmission();
      }, this.activationDelay);

      return true;
    } catch (error) {
      logger.error('❌ Failed to start real-time transmission:', error);
      this.isTransmitting = false;
      return false;
    }
  }

  /**
   * Begin live radio transmission after activation delay
   */
  async beginLiveTransmission() {
    try {
      // Clear activation timer now that it has fired
      this.activationTimer = null;

      // Initialize audio recording for live transmission
      const initialized = this.initializeAudioRecord();
      if (!initialized) {
        throw new Error('Failed to initialize audio recording');
      }

      // Mark that recording is starting (prevents race condition on stop)
      this.isRecordingActive = false;

      // Start live audio recording
      await AudioRecord.start();

      // Mark recording as fully active after start completes and set start time
      this.isRecordingActive = true;
      this.recordingStartTime = new Date(); // Set start time for duration calculation
      logger.debug('🎙️ Live audio recording started');

      // Announce live transmission to all channel members
      await this.announceTransmissionState('transmitting');

      // Set up real-time audio streaming to channel
      await this.setupRealTimeStreaming();

      logger.info('📻 LIVE RADIO TRANSMISSION ACTIVE - Broadcasting to channel');
    } catch (error) {
      logger.error('❌ Failed to begin live radio transmission:', error);
      this.isTransmitting = false;
      this.isRecordingActive = false;
      await this.announceTransmissionState('failed');
    }
  }

  /**
   * Stop real-time radio transmission (PTT released)
   */
  async stopRealTimeTransmission() {
    if (!this.isTransmitting) {
      return null;
    }

    // Calculate duration from start time
    const duration = this.recordingStartTime ? (new Date() - this.recordingStartTime) / 1000 : 0;

    // Cancel activation timer if still waiting
    if (this.activationTimer) {
      clearTimeout(this.activationTimer);
      this.activationTimer = null;
      logger.debug('🛑 Cancelled activation timer - PTT released early');
      this.isTransmitting = false;
      return null;
    }

    this.isTransmitting = false;

    try {
      let audioFile = null;

      // Only stop AudioRecord if it's actually recording
      // This prevents race condition crash when stop() is called before start() completes
      if (this.isRecordingActive) {
        logger.debug('🛑 Stopping active AudioRecord...');
        audioFile = await AudioRecord.stop();
        this.isRecordingActive = false;
        logger.debug('🛑 Audio recording stopped, file:', audioFile);
      } else {
        logger.debug('🛑 AudioRecord not active, skipping stop (prevents race condition)');
      }

      // Clean up streaming
      if (this.streamingInterval) {
        clearInterval(this.streamingInterval);
        this.streamingInterval = null;
      }

      // Announce transmission end to channel
      await this.announceTransmissionState('ended');
      await this.createTransmissionEvent('end_transmission');

      // Upload final audio file if we have one
      let result = null;
      if (audioFile && audioFile !== '') {
        result = await this.uploadAudioFile(audioFile, duration);
      }

      logger.info('📻 Live radio transmission ended');
      return result;
    } catch (error) {
      logger.error('❌ Error stopping radio transmission:', error);
      return null;
    }
  }

  /**
   * Setup real-time audio streaming
   */
  async setupRealTimeStreaming() {
    if (!this.currentChannel) return;

    try {
      // Subscribe to real-time transmission events
      this.streamingSubscription = supabase
        .channel(`realtime_audio_${this.currentChannel}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'voice_transmission_events',
            filter: `channel_id=eq.${this.currentChannel}`
          },
          (payload) => {
            this.handleRealTimeTransmissionEvent(payload.new);
          }
        )
        .subscribe();

      logger.debug('📡 Real-time streaming subscription active');
    } catch (error) {
      logger.error('❌ Failed to setup real-time streaming:', error);
    }
  }

  /**
   * Handle real-time transmission events
   */
  handleRealTimeTransmissionEvent(event) {
    if (event.user_id === auth.currentUser?.uid) {
      return; // Ignore our own events
    }

    logger.info(`📻 Real-time event: ${event.user_name} is ${event.event_type}`);

    // Emit event for UI updates
    if (this.onTransmissionEvent) {
      this.onTransmissionEvent(event);
    }
  }

  /**
   * Announce transmission state for real-time coordination
   */
  async announceTransmissionState(state) {
    if (!this.currentChannel || !auth.currentUser) return;

    try {
      await supabase
        .from('voice_transmission_events')
        .insert({
          channel_id: this.currentChannel,
          user_id: auth.currentUser.uid,
          user_name: auth.currentUser.displayName || 'Unknown User',
          event_type: state,
          timestamp: new Date().toISOString()
        });
    } catch (error) {
      logger.error('❌ Failed to announce transmission state:', error);
    }
  }

  /**
   * Clean up real-time streaming
   */
  async cleanupRealTimeStreaming() {
    if (this.streamingSubscription) {
      this.streamingSubscription.unsubscribe();
      this.streamingSubscription = null;
    }
  }

  /**
   * Stop recording and upload to Firebase Storage
   * @param {boolean} silent - If true, skip duration warnings (used when cleaning up stale recordings)
   */
  async stopRecording(silent = false) {
    try {
      if (!this.isRecording) {
        logger.debug('🎯 [DEBUG] stopRecording called but not recording - returning null');
        return null;
      }

      // Immediately set flag to prevent duplicate calls
      this.isRecording = false;
      const duration = (new Date() - this.recordingStartTime) / 1000;
      const wasAIMode = this.isAIModeRecording;

      logger.debug('🎯 [DEBUG] stopRecording() START - wasAIMode:', wasAIMode, 'duration:', duration);

      // AI Mode - Stop AudioRecord and transcribe
      if (wasAIMode) {
        logger.debug('🤖 AI Mode - Stopping AudioRecord and transcribing');
        logger.debug(`⏱️ Recording duration: ${duration.toFixed(2)}s`);

        let transcription = '';
        let audioFilePath = null;

        try {
          // Check if AudioRecord is available
          if (!this.audioRecordAvailable) {
            logger.error('❌ AudioRecord not available - cannot stop recording');
            transcription = '';
            audioFilePath = null;
          } else {
            // Stop AudioRecord
            const audioFile = await AudioRecord.stop();
            logger.debug('🛑 AI Mode recording stopped, file:', audioFile);

            if (audioFile && audioFile !== '') {
              // Move file to our recording path if needed
              if (this.recordingPath) {
                await RNFS.moveFile(audioFile, this.recordingPath);
                audioFilePath = this.recordingPath;
              } else {
                audioFilePath = audioFile;
              }

              logger.debug('🎵 AI Mode audio file ready:', audioFilePath);
            }

            // Check minimum duration before transcribing (allow time for user to speak naturally)
            // Relaxed from 0.15s to 0.3s to prevent premature "too short" warnings
            if (duration < 0.3) {
              if (!silent) {
                logger.warn(`⏱️ Recording too short (${duration.toFixed(2)}s). Hold OPAL button for at least half a second while speaking.`);
              }
              transcription = '';
            } else if (duration > 30) {
              logger.warn(`⏱️ Recording too long (${duration.toFixed(2)}s). Maximum 30 seconds for voice commands.`);
              transcription = '';
            } else {
              // Transcribe audio using ElevenLabs Speech-to-Text
              logger.debug('🎤 Sending audio to ElevenLabs STT for transcription...');
              logger.debug('🎤 Audio file path:', audioFilePath);
              logger.debug('🎤 Audio duration:', duration);

              const ElevenLabsVoiceService = require('./ElevenLabsVoiceService').default;

              // Initialize ElevenLabs service if needed
              if (!ElevenLabsVoiceService.initialized) {
                await ElevenLabsVoiceService.initialize();
              }

              let transcriptionResult = await ElevenLabsVoiceService.transcribeAudio(audioFilePath, {
                language_code: 'eng', // ElevenLabs uses ISO 639-3: 'eng' for English
                model_id: 'scribe_v1'
              });

              if (transcriptionResult.success) {
                transcription = transcriptionResult.text;
                logger.debug('✅ ElevenLabs transcription successful:', transcription);

                // Check if transcription looks like Spanish and try fallback
                if (transcription.includes('sonido') || transcription.includes('explosión') || transcription.includes('(') || transcription.length < 3) {
                  logger.warn('⚠️ ElevenLabs transcription appears incorrect, trying OpenAI Whisper fallback');

                  try {
                    const OpenAIService = require('../OpenAIService').default;
                    const whisperResult = await OpenAIService.transcribeAudio(audioFilePath, {
                      language: 'en',
                      model: 'whisper-1',
                      temperature: 0
                    });

                    if (whisperResult && whisperResult.text && whisperResult.text.length > transcription.length) {
                      transcription = whisperResult.text;
                      logger.debug('✅ OpenAI Whisper fallback successful:', transcription);
                    }
                  } catch (whisperError) {
                    logger.warn('⚠️ OpenAI Whisper fallback failed:', whisperError.message);
                  }
                }
              } else {
                logger.error('❌ ElevenLabs transcription failed, trying OpenAI Whisper fallback');

                try {
                  const OpenAIService = require('../OpenAIService').default;
                  const whisperResult = await OpenAIService.transcribeAudio(audioFilePath, {
                    language: 'en',
                    model: 'whisper-1',
                    temperature: 0
                  });

                  if (whisperResult && whisperResult.text) {
                    transcription = whisperResult.text;
                    logger.debug('✅ OpenAI Whisper fallback successful:', transcription);
                  } else {
                    transcription = '';
                  }
                } catch (whisperError) {
                  logger.error('❌ All transcription services failed:', whisperError.message);
                  transcription = '';
                }
              }
            }

            logger.debug('📝 AI Mode audio captured and transcribed');
          }
        } catch (error) {
          logger.error('❌ Error stopping AI Mode recording:', error);
          transcription = '';
        }

        // Return AI mode result
        const result = {
          id: `ai_${Date.now()}`,
          channelId: this.currentChannel,
          duration: duration,
          audioUrl: audioFilePath, // Include audio file path for transcription
          transcription: transcription,
          timestamp: new Date().toISOString(),
          isAIMode: true
        };

        logger.debug('🎯 [DEBUG] Returning AI mode result:', JSON.stringify(result));
        logger.debug('🎯 [DEBUG] Transcription in result:', result.transcription);
        logger.debug('🎯 [DEBUG] Result type:', typeof result);

        return result;
      }

      // Radio Mode - Stop AudioRecord and upload audio file
      logger.debug('📻 Radio Mode - Stopping AudioRecord');
      let result;

      // Check if AudioRecord is available
      if (!this.audioRecordAvailable) {
        logger.error('❌ AudioRecord not available - cannot stop recording');
        result = null;
      } else {
        try {
          const audioFile = await AudioRecord.stop();
          logger.debug('🛑 Recording stopped, file:', audioFile);

          // Check if we got a valid audio file (not empty string from fallback)
          if (audioFile && audioFile !== '' && typeof audioFile === 'string' && audioFile.length > 0) {
            // Move the file to our desired location if needed
            if (this.recordingPath) {
              await RNFS.moveFile(audioFile, this.recordingPath);
              logger.debug('📁 Audio file moved to:', this.recordingPath);
              result = this.recordingPath;
            } else {
              result = audioFile;
            }
            logger.debug('🎵 Final audio file path:', result);
          } else {
            logger.warn('⚠️ AudioRecord returned empty/invalid file - using fallback mode');
            result = null;
          }
        } catch (recordError) {
          logger.error('❌ Error stopping audio recording:', recordError);
          logger.warn('⚠️ Fallback mode - no audio file captured');
          // Don't throw - allow fallback to continue
          result = null;
        }
      }

      // Upload to Supabase Storage (only if we have an audio file)
      const audioUrl = result ? await this.uploadAudioFileToSupabase(result) : null;

      // Only save to Supabase if we're in a radio channel (not voice-ai)
      let docId = null;
      if (this.currentChannel !== 'voice-ai') {
        // Create transmission record
        // Strip "dm_" prefix from channel_id if present (database expects pure UUID)
        const channelId = this.currentChannel?.startsWith('dm_')
          ? this.currentChannel.substring(3)
          : this.currentChannel;

        const transmissionData = {
          channel_id: channelId,
          user_id: auth.currentUser?.uid,
          user_name: auth.currentUser?.displayName || 'Anonymous',
          duration: duration,
          audio_url: audioUrl,
          timestamp: new Date().toISOString(),
          transcription: this.lastTranscription || null,
          type: 'voice',
        };

        try {
          // Save to Supabase
          const { data, error } = await supabase
            .from('voice_transmissions')
            .insert(transmissionData)
            .select()
            .single();

          if (error) throw error;
          docId = data.id;
          logger.debug('✅ Transmission saved:', docId);
        } catch (supabaseError) {
          logger.warn(
            '⚠️ Could not save transmission:',
            supabaseError.message,
          );
        }
      }

      // Return transmission metadata
      return {
        id: docId || `local_${Date.now()}`,
        channelId: this.currentChannel,
        duration: duration,
        audioUrl: audioUrl,
        transcription: this.lastTranscription || '',
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('❌ Error stopping recording:', error);
      return null;
    }
  }

  /**
   * Upload audio file to Supabase Storage
   */
  async uploadAudioFileToSupabase(filePath) {
    try {
      const user = auth.currentUser;
      logger.debug('🔍 Auth check - user:', user ? 'authenticated' : 'not authenticated');
      logger.debug('🔍 User details:', user ? { uid: user.uid, email: user.email } : 'none');

      // Check Supabase session as well
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      logger.debug('🔍 Supabase session:', session ? 'active' : 'none', sessionError ? sessionError.message : '');

      if (!user) {
        logger.warn('User not authenticated - skipping upload');
        return null;
      }

      logger.debug('📤 Attempting to upload from path:', filePath);

      try {
        // Create storage path
        const timestamp = Date.now();
        const fileName = `voice_transmissions/${user.uid}/${timestamp}.m4a`;
        logger.debug('🔍 Upload filename:', fileName);

        // Upload to Supabase Storage using React Native compatible method
        logger.debug('🔍 Starting Supabase upload...');

        // Use React Native File System to read as base64
        const RNFS = require('react-native-fs');
        const fileExists = await RNFS.exists(filePath);
        logger.debug('🔍 File exists check:', fileExists);

        if (!fileExists) {
          throw new Error('Audio file does not exist at path');
        }

        // Read file as base64
        const base64Data = await RNFS.readFile(filePath, 'base64');
        logger.debug('🔍 Base64 data length:', base64Data.length);

        // Create blob directly from base64 using FormData (React Native compatible)
        const formData = new FormData();
        formData.append('file', {
          uri: `data:audio/wav;base64,${base64Data}`,
          type: 'audio/wav',
          name: fileName.split('/').pop(), // Just the filename part
        });

        logger.debug('🔍 FormData created for upload');

        // Use direct upload with the file object instead of blob
        const fileObject = {
          uri: `data:audio/wav;base64,${base64Data}`,
          type: 'audio/wav',
          name: fileName.split('/').pop(),
        };

        const { data, error } = await supabase.storage
          .from('radio-audio')
          .upload(fileName, fileObject, {
            contentType: 'audio/wav',
            upsert: false,
          });

        if (error) throw error;

        logger.debug('📤 Audio uploaded:', data.path);

        // Get public URL
        const { data: urlData } = supabase.storage
          .from('radio-audio')
          .getPublicUrl(fileName);

        return urlData.publicUrl;
      } catch (uploadError) {
        logger.error('❌ Storage upload error:', uploadError.message);
        // Return null instead of throwing - audio processing can continue without upload
        return null;
      }
    } catch (error) {
      logger.error('❌ Error in uploadAudioFileToSupabase:', error);
      return null;
    }
  }

  /**
   * Play audio transmission - downloads to cache first (like Zello)
   */
  async playAudio(audioUrl) {
    try {
      // Stop any existing playback
      await this.stopPlayback();

      logger.debug('▶️ Audio playback started:', audioUrl);

      // Clean up the URL - remove any query parameters that might interfere
      const cleanUrl = audioUrl.split('?')[0];
      logger.debug('🔍 Clean URL:', cleanUrl);

      // Download to cache first - this is what Zello does
      const RNFS = require('react-native-fs');
      const fileName = cleanUrl.split('/').pop();
      const cachePath = `${RNFS.CachesDirectoryPath}/${fileName}`;

      // Check if already cached
      const exists = await RNFS.exists(cachePath);
      if (!exists) {
        logger.debug('📥 Downloading audio to cache...');
        logger.debug('🔍 Download URL:', audioUrl);
        logger.debug('🔍 Cache path:', cachePath);

        try {
          const download = await RNFS.downloadFile({
            fromUrl: audioUrl,
            toFile: cachePath,
            headers: {
              'Accept': 'audio/*',
              'User-Agent': 'GSeatPro/1.0'
            }
          }).promise;

          logger.debug('🔍 Download result:', download);

          if (download.statusCode !== 200) {
            throw new Error(`Download failed with status: ${download.statusCode}`);
          }

          // Verify file was actually downloaded
          const fileExists = await RNFS.exists(cachePath);
          const fileStats = fileExists ? await RNFS.stat(cachePath) : null;
          logger.debug('✅ Audio cached, size:', fileStats?.size || 'unknown');
        } catch (downloadError) {
          logger.error('❌ Download error details:', downloadError);
          throw new Error(`Download failed: ${downloadError.message}`);
        }
      } else {
        logger.debug('✅ Using cached audio');
      }

      // Try multiple approaches for in-app playback
      Sound.setCategory('Playback');

      return new Promise((resolve, reject) => {
        // Method 1: Try with absolute path first (most reliable)
        logger.debug('🔄 Method 1: Trying absolute path playback...');
        logger.debug('🔍 Cache path:', cachePath);

        this.currentSound = new Sound(cachePath, '', (error) => {
          if (error) {
            logger.debug('❌ Method 1 (absolute) failed, trying MAIN_BUNDLE...', error ? (error.message || JSON.stringify(error)) : 'unknown error');

            // Method 2: Try with MAIN_BUNDLE (for iOS compatibility)
            const fileName = cachePath.split('/').pop();
            this.currentSound = new Sound(fileName, Sound.MAIN_BUNDLE, (bundleError) => {
              if (bundleError) {
                logger.debug('❌ Method 2 (MAIN_BUNDLE) failed, trying direct URL...', bundleError ? (bundleError.message || JSON.stringify(bundleError)) : 'unknown error');

                // Method 3: Try direct URL streaming
                this.currentSound = new Sound(cleanUrl, null, (urlError) => {
                  if (urlError) {
                    logger.error('❌ All playback methods failed. Last error:', urlError ? (urlError.message || JSON.stringify(urlError)) : 'unknown error');
                    logger.error('🔍 Debug info - Clean URL:', cleanUrl);
                    logger.error('🔍 Debug info - Cache path:', cachePath);

                    // Try alternative playback methods
                    this.tryAlternativePlayback(cleanUrl, cachePath, resolve, reject);
                    return;
                  } else {
                    logger.debug('✅ Method 3 (URL) succeeded');
                    this.playLoadedSound(resolve, reject);
                  }
                });
              } else {
                logger.debug('✅ Method 2 (MAIN_BUNDLE) succeeded');
                this.playLoadedSound(resolve, reject);
              }
            });
          } else {
            logger.debug('✅ Method 1 (absolute) succeeded');
            this.playLoadedSound(resolve, reject);
          }
        });
      });

    } catch (error) {
      logger.error('❌ Error playing audio:', error);
      throw error;
    }
  }

  /**
   * Helper method to play a loaded sound
   */
  playLoadedSound(resolve, reject) {
    if (!this.currentSound) {
      logger.error('❌ No sound object to play');
      reject(new Error('No sound loaded'));
      return;
    }

    logger.debug('🔊 Playing loaded sound, duration:', this.currentSound.getDuration());

    this.currentSound.play((success) => {
      if (success) {
        logger.debug('✅ Audio playback completed successfully');
        resolve();
      } else {
        logger.error('❌ Audio playback failed');
        reject(new Error('Playback failed'));
      }
    });
  }

  /**
   * Try alternative playback methods when Sound library fails
   */
  async tryAlternativePlayback(audioUrl, cachePath, resolve, reject) {
    logger.debug('🔄 Trying alternative playback methods...');

    // Method 1: Try TrackPlayer
    try {
      await this.tryTrackPlayerFallback(audioUrl, resolve, reject);
      return;
    } catch (trackError) {
      logger.debug('❌ TrackPlayer failed:', trackError);
    }

    // Method 2: Try different Sound configurations
    try {
      await this.tryDifferentSoundConfigs(audioUrl, cachePath, resolve, reject);
      return;
    } catch (soundError) {
      logger.debug('❌ Alternative Sound configs failed:', soundError);
    }

    // Method 3: Final fallback - simulate playback with feedback
    logger.debug('🔇 Using final fallback - simulated playback');
    this.simulatePlaybackWithFeedback(resolve);
  }

  /**
   * Fallback to TrackPlayer for problematic audio files
   */
  async tryTrackPlayerFallback(audioUrl, resolve, reject) {
    try {
      logger.debug('🔄 Trying TrackPlayer fallback...');

      const TrackPlayer = require('react-native-track-player');

      // Initialize TrackPlayer if not already done
      try {
        await TrackPlayer.setupPlayer({
          capabilities: [
            TrackPlayer.CAPABILITY_PLAY,
            TrackPlayer.CAPABILITY_PAUSE,
            TrackPlayer.CAPABILITY_STOP,
          ],
          compactCapabilities: [
            TrackPlayer.CAPABILITY_PLAY,
            TrackPlayer.CAPABILITY_PAUSE,
          ],
        });
      } catch (setupError) {
        // TrackPlayer might already be setup, ignore error
        logger.debug('TrackPlayer setup skipped (already initialized)');
      }

      // Reset and setup TrackPlayer
      await TrackPlayer.reset();
      await TrackPlayer.add({
        id: 'voice-message',
        url: audioUrl,
        title: 'Voice Message',
        artist: 'GSeat Pro'
      });

      await TrackPlayer.play();

      // Wait for playback to complete
      const checkPlayback = setInterval(async () => {
        const state = await TrackPlayer.getState();
        if (state === 'stopped' || state === 'ended') {
          clearInterval(checkPlayback);
          await TrackPlayer.reset();
          logger.debug('✅ TrackPlayer fallback completed');
          resolve();
        }
      }, 500);

      // Timeout after 30 seconds
      setTimeout(() => {
        clearInterval(checkPlayback);
        TrackPlayer.reset();
        logger.warn('⚠️ TrackPlayer fallback timeout');
        resolve();
      }, 30000);

    } catch (trackError) {
      logger.error('❌ TrackPlayer fallback failed:', trackError);

      // Final fallback - just resolve with haptic feedback
      logger.debug('🔇 Using haptic feedback as final fallback');
      try {
        const { Vibration } = require('react-native');
        Vibration.vibrate([100, 50, 100]);
      } catch (vibError) {
        logger.debug('Vibration not available');
      }

      setTimeout(() => resolve(), 100);
    }
  }

  /**
   * Try different Sound library configurations
   */
  async tryDifferentSoundConfigs(audioUrl, cachePath, resolve, reject) {
    return new Promise((resolveConfig, rejectConfig) => {
      // Try with different audio categories
      const categories = ['Playback', 'Ambient', 'SoloAmbient'];
      let categoryIndex = 0;

      const tryNextCategory = () => {
        if (categoryIndex >= categories.length) {
          rejectConfig(new Error('All Sound configurations failed'));
          return;
        }

        const category = categories[categoryIndex++];
        logger.debug(`🔄 Trying Sound category: ${category}`);

        try {
          Sound.setCategory(category);

          // Try with file:// prefix for local files
          const fileUrl = cachePath.startsWith('file://') ? cachePath : `file://${cachePath}`;

          this.currentSound = new Sound(fileUrl, '', (error) => {
            if (error) {
              logger.debug(`❌ Category ${category} failed:`, error.message);
              tryNextCategory();
            } else {
              logger.debug(`✅ Category ${category} succeeded`);
              this.playLoadedSound(resolve, reject);
              resolveConfig();
            }
          });
        } catch (categoryError) {
          logger.debug(`❌ Category ${category} setup failed:`, categoryError);
          tryNextCategory();
        }
      };

      tryNextCategory();
    });
  }

  /**
   * Simulate playback with user feedback
   */
  simulatePlaybackWithFeedback(resolve) {
    logger.debug('🔇 Simulating audio playback with haptic feedback');

    try {
      const { Vibration } = require('react-native');
      // Create a pattern that simulates audio playback
      Vibration.vibrate([200, 100, 200, 100, 200]);
    } catch (vibError) {
      logger.debug('Vibration not available');
    }

    // Show a brief visual indicator (could be enhanced with UI feedback)
    logger.info('🎵 Voice message played (audio playback simulated)');

    // Resolve after a reasonable delay to simulate playback time
    setTimeout(() => {
      resolve();
    }, 2000); // 2 second simulated playback
  }

  /**
   * Diagnostic method to test audio playback capabilities
   */
  async diagnoseAudioPlayback() {
    const diagnosis = {
      soundLibraryAvailable: false,
      trackPlayerAvailable: false,
      vibrationAvailable: false,
      audioCategories: [],
      testResults: {}
    };

    try {
      // Test Sound library
      Sound.setCategory('Playback');
      diagnosis.soundLibraryAvailable = true;
      diagnosis.audioCategories = ['Playback', 'Ambient', 'SoloAmbient'];
    } catch (soundError) {
      logger.debug('Sound library not available:', soundError);
    }

    try {
      // Test TrackPlayer
      const TrackPlayer = require('react-native-track-player');
      await TrackPlayer.setupPlayer();
      diagnosis.trackPlayerAvailable = true;
    } catch (trackError) {
      logger.debug('TrackPlayer not available:', trackError);
    }

    try {
      // Test Vibration
      const { Vibration } = require('react-native');
      Vibration.vibrate(100);
      diagnosis.vibrationAvailable = true;
    } catch (vibError) {
      logger.debug('Vibration not available:', vibError);
    }

    logger.debug('🔍 Audio Playback Diagnosis:', diagnosis);
    return diagnosis;
  }

  playCurrentSound(resolve) {
    if (!this.currentSound) {
      logger.error('❌ No sound object to play');
      resolve(false);
      return;
    }

    try {
      // Get duration for logging
      const duration = this.currentSound.getDuration();
      logger.debug('🎵 Playing sound with duration:', duration);

      // Set volume to ensure it's audible
      this.currentSound.setVolume(1.0);

      // Play the sound
      this.currentSound.play((success) => {
        if (success) {
          logger.debug('✅ Audio playback completed successfully');
        } else {
          logger.warn('⚠️ Playback completed with issues');
        }

        // Clean up sound object
        if (this.currentSound) {
          this.currentSound.release();
          this.currentSound = null;
        }

        // Always resolve as true to prevent external player fallback
        resolve(true);
      });
    } catch (playError) {
      logger.error('❌ Error in playCurrentSound:', playError.message);

      // Clean up sound object on error
      if (this.currentSound) {
        try {
          this.currentSound.release();
        } catch (releaseError) {
          logger.debug('Error releasing sound:', releaseError.message);
        }
        this.currentSound = null;
      }

      // Still resolve as true to prevent external player
      resolve(true);
    }
  }



  /**
   * Stop audio playback
   */
  async stopPlayback() {
    try {
      if (this.currentSound) {
        this.currentSound.stop();
        this.currentSound.release();
        this.currentSound = null;
        logger.debug('🛑 Audio playback stopped');
      }
    } catch (error) {
      logger.error('❌ Error stopping playback:', error);
    }
  }

  /**
   * Start speech recognition for AI mode
   */
  async startSpeechRecognition() {
    try {
      // Check microphone permissions first
      const hasPermission = await this.checkMicrophonePermission();
      if (!hasPermission) {
        logger.error('❌ Microphone permission not granted - requesting permission');
        const granted = await this.requestMicrophonePermission();
        if (!granted) {
          logger.error('❌ Microphone permission denied - cannot start speech recognition');
          return false;
        }
      }

      // Check if Voice module is available
      if (!Voice) {
        logger.error('❌ Voice module not available - cannot start speech recognition');
        return false;
      }

      // Check if Voice.start is a function
      if (typeof Voice.start !== 'function') {
        logger.error('❌ Voice.start is not a function:', typeof Voice.start);
        logger.debug('🔍 Voice module contents:', Object.keys(Voice || {}));
        return false;
      }

      // Prevent microphone conflicts: Stop any AudioRecord sessions
      try {
        if (AudioRecord && typeof AudioRecord.stop === 'function') {
          await AudioRecord.stop();
          logger.debug('🔇 Stopped AudioRecord to prevent microphone conflict');
        }
      } catch (error) {
        logger.debug('🔇 AudioRecord stop failed (may not be running):', error.message);
      }

      // Reset last transcription
      this.lastTranscription = '';

      logger.debug('🎤 Starting Voice.start with en-US...');
      await Voice.start('en-US');
      logger.debug('✅ Speech recognition started successfully');
      return true;
    } catch (error) {
      logger.error('❌ Error starting speech recognition:', error);
      logger.debug('🔍 Voice module type:', typeof Voice);
      logger.debug('🔍 Voice module keys:', Voice ? Object.keys(Voice) : 'Voice is null');
      return false;
    }
  }

  /**
   * Stop speech recognition
   */
  async stopSpeechRecognition() {
    try {
      // Check if Voice module is available
      if (!Voice || typeof Voice.stop !== 'function') {
        logger.warn('⚠️ Voice.stop not available');
        return false;
      }

      await Voice.stop();
      logger.debug('✅ Speech recognition stopped successfully');
      return true;
    } catch (error) {
      logger.error('❌ Error stopping speech recognition:', error);
      return false;
    }
  }

  /**
   * Speech recognition callbacks
   */
  onSpeechStart(e) {
    logger.debug('🎤 Speech started', {
      event: e,
      timestamp: new Date().toISOString()
    });
  }

  onSpeechEnd(e) {
    logger.debug('🛑 Speech ended', {
      event: e,
      timestamp: new Date().toISOString()
    });
  }

  onSpeechResults(e) {
    logger.debug('📝 Speech results FULL EVENT:', {
      hasValue: !!e?.value,
      valueType: typeof e?.value,
      valueLength: e?.value?.length,
      value: e?.value,
      firstResult: e?.value?.[0],
      fullEvent: JSON.stringify(e, null, 2)
    });
    this.lastTranscription = e.value?.[0] || '';
    logger.debug('✅ Transcription set to:', this.lastTranscription);
  }

  onSpeechPartialResults(e) {
    logger.debug('🔄 Speech partial results:', {
      hasValue: !!e?.value,
      value: e?.value,
      firstResult: e?.value?.[0]
    });
  }

  onSpeechVolumeChanged(e) {
    logger.debug('🔊 Speech volume changed:', {
      value: e?.value,
      volume: e?.value
    });
  }

  onSpeechError(e) {
    // Handle different error codes appropriately
    const errorCode = e.code || e.error?.code;
    const errorMessage = e.message || e.error?.message || 'Unknown error';

    // Store the error for later use
    this.lastSpeechError = e;

    // Error codes that are normal/expected (not actual errors)
    if (errorCode === '7' || errorCode === '11') {
      // Error code 7 = No match (no speech detected)
      // Error code 11 = Didn't understand (unclear speech or ambient noise)
      logger.debug('🎙️ No clear speech detected - user may have been silent, spoke too quietly, or background noise interfered');
      this.lastTranscription = '';
      // Don't log this as an error since it's expected behavior
      return;
    }

    // Only log actual errors (not "no speech detected")
    // Log detailed error information for debugging
    logger.error('❌ Speech recognition error:', {
      code: errorCode,
      message: errorMessage,
      fullError: JSON.stringify(e, null, 2)
    });

    // Handle other error codes:
    // 5 = Client error (often occurs during navigation or audio session conflicts)
    // 2 = Network error
    // 6 = Audio error
    // 8 = Server error
    // 9 = Permissions error
    if (errorCode === '5') {
      logger.warn('⚠️ Speech recognition client error - attempting auto-recovery');
      logger.debug('🔍 Client error context:', {
        isRecording: this.isRecording,
        isAIModeRecording: this.isAIModeRecording,
        currentChannel: this.currentChannel,
        isRecovering: this.isRecovering
      });
      // Auto-recovery: Try to destroy and reinitialize
      this.recoverFromClientError();
    } else if (errorCode === '2') {
      logger.warn('⚠️ Speech recognition network error - check connection');
    } else if (errorCode === '6') {
      logger.warn('⚠️ Speech recognition audio error - check microphone');
    } else if (errorCode === '9') {
      logger.error('🔒 Speech recognition permissions error - microphone access denied');
    } else if (errorCode) {
      logger.warn(`⚠️ Speech recognition error code: ${errorCode}`);
    }
  }

  /**
   * Recover from client error (error code 5)
   */
  async recoverFromClientError() {
    try {
      logger.debug('🔄 Attempting to recover from speech recognition client error...');

      // Set recovery flag to prevent multiple simultaneous recoveries
      if (this.isRecovering) {
        logger.debug('🔄 Recovery already in progress, skipping...');
        return;
      }
      this.isRecovering = true;

      // Stop any conflicting audio sessions
      try {
        if (AudioRecord && typeof AudioRecord.stop === 'function') {
          await AudioRecord.stop();
          logger.debug('🔇 Stopped AudioRecord during recovery');
        }
      } catch (error) {
        logger.debug('🔇 AudioRecord stop during recovery failed:', error.message);
      }

      // Stop any active recording
      try {
        if (Voice && typeof Voice.stop === 'function') {
          await Voice.stop();
          logger.debug('🔇 Stopped Voice recording during recovery');
        }
      } catch (error) {
        logger.debug('🔇 Voice stop during recovery failed:', error.message);
      }

      // Remove all listeners to prevent conflicts
      try {
        if (Voice && typeof Voice.removeAllListeners === 'function') {
          Voice.removeAllListeners();
          logger.debug('🔇 Removed all Voice listeners');
        }
      } catch (error) {
        logger.debug('🔇 Remove listeners failed:', error.message);
      }

      // Destroy the current Voice instance
      if (Voice && typeof Voice.destroy === 'function') {
        await Voice.destroy();
        logger.debug('✅ Voice instance destroyed');
      }

      // Wait longer for audio session cleanup (increased from 500ms to 1000ms)
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Reinitialize with fresh state
      this.initializeVoiceRecognition();
      logger.debug('✅ Voice recognition reinitialized');

      // Clear recovery flag
      this.isRecovering = false;

    } catch (error) {
      logger.error('❌ Failed to recover from client error:', error);
      this.isRecovering = false;
    }
  }

  /**
   * Process audio for AI intent recognition
   */
  async processAudioForIntent(audioData) {
    try {
      // Handle different input types
      let text = '';

      if (typeof audioData === 'string') {
        text = audioData;
      } else if (audioData && audioData.transcription) {
        text = audioData.transcription;
      } else {
        text = this.lastTranscription || '';
      }

      logger.debug('🧠 Processing for intent:', text);

      // Simple intent detection (can be enhanced with NLU)
      let intent = 'unknown';
      let confidence = 0;

      const lowerText = text.toLowerCase();

      if (
        lowerText.includes('schedule') ||
        lowerText.includes('assignment') ||
        lowerText.includes('shift')
      ) {
        intent = 'get_schedule';
        confidence = 0.9;
      } else if (
        lowerText.includes('payout') ||
        lowerText.includes('earning') ||
        lowerText.includes('tip')
      ) {
        intent = 'check_payout';
        confidence = 0.85;
      } else if (lowerText.includes('1099') || lowerText.includes('tax')) {
        intent = 'request_1099';
        confidence = 0.95;
      } else if (
        lowerText.includes('policy') ||
        lowerText.includes('rule') ||
        lowerText.includes('sop')
      ) {
        intent = 'search_knowledge';
        confidence = 0.8;
      }

      return {
        transcription: text,
        intent: intent,
        confidence: confidence,
      };
    } catch (error) {
      logger.error('❌ Error processing intent:', error);
      return {
        transcription: '',
        intent: 'unknown',
        confidence: 0,
      };
    }
  }

  /**
   * Check if currently recording
   */
  getIsRecording() {
    return this.isRecording;
  }

  /**
   * Get current recording duration
   */
  async getCurrentRecordingDuration() {
    if (!this.isRecording) {
      return 0;
    }
    return (new Date() - this.recordingStartTime) / 1000;
  }

  /**
   * Cleanup resources
   */
  cleanup() {
    this.stopPlayback();
    Voice.destroy().then(Voice.removeAllListeners);
  }

  /**
   * Create transmission event for real-time coordination
   */
  async createTransmissionEvent(eventType) {
    try {
      // Get current Supabase user for RLS policy compliance
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        logger.warn('⚠️ No authenticated user - skipping transmission event');
        return;
      }

      const { error } = await supabase
        .from('radio_transmission_events')
        .insert({
          channel_id: this.currentChannel,
          sender_id: user.id, // Use Supabase user ID for RLS policy
          event_type: eventType,
          sequence_number: this.sequenceNumber++,
          created_at: new Date().toISOString()
        });

      if (error) {
        logger.error('❌ Failed to create transmission event:', error);
      }
    } catch (error) {
      logger.error('❌ Error creating transmission event:', error);
    }
  }

  /**
   * Upload audio file to Supabase storage
   */
  async uploadAudioFile(audioFile, duration = 0) {
    try {
      if (!audioFile || audioFile === '') {
        return null;
      }

      // Determine file extension and content type based on actual file
      const isWav = audioFile.toLowerCase().includes('.wav');
      const fileExtension = isWav ? 'wav' : 'm4a';
      const contentType = isWav ? 'audio/wav' : 'audio/m4a';

      const fileName = `radio_transmission_${Date.now()}.${fileExtension}`;

      logger.debug('📤 Uploading audio file:', {
        originalFile: audioFile,
        fileName: fileName,
        contentType: contentType,
        duration: duration
      });

      // Read the file as blob for proper upload
      const fileResponse = await fetch(
        Platform.OS === 'android' ? `file://${audioFile}` : audioFile,
      );
      const fileBlob = await fileResponse.blob();

      const { data, error } = await supabase.storage
        .from('radio-audio')
        .upload(fileName, fileBlob, {
          contentType: contentType,
          upsert: false,
        });

      if (error) {
        logger.error('❌ Failed to upload audio file:', error);
        return null;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('radio-audio')
        .getPublicUrl(fileName);

      logger.debug('✅ Audio file uploaded successfully:', publicUrl);

      return {
        audioUrl: publicUrl,
        duration: duration // Use the actual recording duration
      };
    } catch (error) {
      logger.error('❌ Error uploading audio file:', error);
      return null;
    }
  }

  /**
   * Set current channel and user for transmissions
   */
  setChannelAndUser(channelId, userId) {
    this.currentChannel = channelId;
    this.currentUser = userId;
    logger.debug('📻 Set channel and user for radio transmission:', { channelId, userId });
  }
}

// Export singleton instance
const audioService = new AudioService();
export default audioService;
