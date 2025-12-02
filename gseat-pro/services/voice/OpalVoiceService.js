/**
 * Opal Voice Service
 * Connects voice interface to ODV Intelligence for natural language processing
 */

import ODVIntelligence from '../ODVIntelligenceService';
import AudioService from './AudioService';
import logger from '../../utils/logger/LoggerService.js';

class OpalVoiceService {
  constructor() {
    this.isListening = false;
    this.conversationMode = false;
    this.lastResponse = null;
  }

  /**
   * Process voice command through ODV Intelligence
   * @param {Object|string} audioData - Audio data or transcription string
   * @param {Object} userContext - User context from UserProvider (optional, will load if not provided)
   */
  async processVoiceCommand(audioData, userContext = null) {
    try {
      // 1. Extract transcription from audio data
      let transcription = '';

      // Check if audioData has transcription or if we need to transcribe
      if (typeof audioData === 'string') {
        transcription = audioData;
      } else if (audioData && audioData.transcription) {
        transcription = audioData.transcription;
      } else {
        // Transcribe audio to text
        transcription = await this.transcribeAudio(audioData);
      }

      logger.debug('🎯 Opal processing transcription:', transcription);

      if (!transcription) {
        return {
          success: false,
          speak: "I didn't catch that. Please try again.",
          display: 'No audio detected',
          transcription: '',
          intent: 'no_audio',
          primaryIntent: 'no_audio',
        };
      }

      // 2. Process through ODV Intelligence with voice context + userContext
      const response = await ODVIntelligence.processNaturalLanguage(
        transcription,
        {
          interface: 'voice',
          conversationMode: this.conversationMode,
          lastResponse: this.lastResponse,
        },
        userContext // Pass userContext for real-time permissions
      );

      // Extract intent from response analysis
      const intent =
        response.analysis?.primaryIntent || response.intent || 'unknown';

      // 3. Format response for voice
      const voiceResponse = {
        success: response.success || false,
        speak:
          response.voiceResponse || response.message || "I'm processing that.",
        display: response.message || 'Processing...',
        requiresResponse: response.requiresResponse || false,
        actions: response.actions || [],
        transcription: transcription,
        intent: intent,
        primaryIntent: intent,
        confidence: response.analysis?.confidence || response.confidence || 0,
      };

      logger.debug('💬 Opal response:', {
        intent: voiceResponse.intent,
        success: voiceResponse.success,
        display: voiceResponse.display,
      });

      // 4. Handle conversation mode
      if (response.requiresResponse) {
        this.conversationMode = true;
        this.lastResponse = response;
      } else {
        this.conversationMode = false;
        this.lastResponse = null;
      }

      // 5. Execute any actions
      if (voiceResponse.actions.length > 0) {
        this.executeActions(voiceResponse.actions);
      }

      return voiceResponse;
    } catch (error) {
      logger.error('Opal Voice Error:', error);
      return {
        success: false,
        speak: 'I encountered an error. Please try again.',
        display: 'Error processing voice command',
        error: error.message,
        transcription: '',
        intent: 'error',
        primaryIntent: 'error',
      };
    }
  }

  /**
   * Transcribe audio to text
   */
  async transcribeAudio(audioData) {
    try {
      logger.debug('🎤 Transcribing audio data:', typeof audioData);

      // If audioData is already a string, return it
      if (typeof audioData === 'string') {
        return audioData;
      }

      // If audioData has a transcription property, use it
      if (audioData && audioData.transcription) {
        return audioData.transcription;
      }

      // Otherwise, try to process the audio
      const result = await AudioService.processAudioForIntent(audioData);
      const transcription = result?.transcription || null;

      logger.debug('📣 Transcription result:', transcription);

      // For testing: if no transcription, return a test phrase
      if (!transcription && __DEV__) {
        logger.debug('🧪 Using test transcription for development');
        // Rotate through test phrases
        const testPhrases = [
          'Hello',
          'Test',
          "What's my PowerScore?",
          'Show my ratings',
        ];
        const randomPhrase =
          testPhrases[Math.floor(Math.random() * testPhrases.length)];
        logger.debug('🎯 Test phrase:', randomPhrase);
        return randomPhrase;
      }

      return transcription;
    } catch (error) {
      logger.error('Transcription error:', error);

      // For testing: return a test phrase in development
      if (__DEV__) {
        logger.debug('🧪 Using fallback test transcription');
        return 'Hello';
      }

      return null;
    }
  }

  /**
   * Execute actions from voice response
   */
  executeActions(actions) {
    actions.forEach(action => {
      switch (action.type) {
        case 'navigate':
          // Emit navigation event that the app can handle
          this.emitNavigationEvent(action.screen, action.params);
          break;

        case 'show_data':
          // Display data in UI
          this.emitDataEvent(action.data);
          break;

        default:
          logger.debug('Unknown action type:', action.type);
      }
    });
  }

  /**
   * Voice command examples that work with ODV Intelligence
   */
  getVoiceExamples() {
    return {
      schedule: [
        "What's my schedule?",
        'Show my next shift',
        'When do I work tomorrow?',
      ],
      financial: [
        "What's my balance?",
        'Show my payouts',
        'How much have I earned?',
      ],
      ratings: ["What's my PowerScore?", 'Show my ratings', 'How am I doing?'],
      leaderboard: [
        'Show the leaderboard',
        "Who's the top valet?",
        "What's my rank?",
      ],
      help: [
        'What can I do?',
        'How do I create a ticket?',
        'Explain PowerScore',
      ],
      operations: [
        'Create a ticket for blue Tesla',
        'Show my active tickets',
        'Mark ticket ready',
      ],
    };
  }

  /**
   * Get conversational context
   */
  getConversationContext() {
    return {
      isActive: this.conversationMode,
      lastResponse: this.lastResponse,
      timestamp: new Date(),
    };
  }

  /**
   * Reset conversation
   */
  resetConversation() {
    this.conversationMode = false;
    this.lastResponse = null;
  }

  // Event emitters (would connect to React Native event system)
  emitNavigationEvent(screen, params) {
    // This would emit an event that the navigation system listens to
    logger.debug('Navigate to:', screen, params);
  }

  emitDataEvent(data) {
    // This would emit an event to display data
    logger.debug('Display data:', data);
  }
}

export default new OpalVoiceService();
