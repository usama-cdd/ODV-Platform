/**
 * OpenAI Service
 * Centralized OpenAI client for GSeat-Pro mobile app
 * Handles GPT interactions, embeddings, and AI-powered features
 */

import OpenAI from 'openai';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Config from 'react-native-config';
import { Platform } from 'react-native';
import logger from '../utils/logger/LoggerService.js';

class OpenAIService {
  constructor() {
    this.client = null;
    this.isInitialized = false;
    this.apiKey = null;
    this.model = 'gpt-4-turbo';
    this.maxTokens = 1000;
    this.temperature = 0.7;
    
    // Cache for conversation contexts
    this.conversationCache = new Map();
    this.maxCacheSize = 50;
    
    this.initialize();
  }

  /**
   * Initialize OpenAI client with API key from environment
   */
  async initialize() {
    try {
      // Get API key from react-native-config (works in production APKs)
      this.apiKey = Config.OPENAI_API_KEY;

      if (!this.apiKey) {
        logger.warn('⚠️ OpenAI API key not found in environment variables');
        return;
      }

      // Initialize OpenAI client
      this.client = new OpenAI({
        apiKey: this.apiKey,
        dangerouslyAllowBrowser: true, // Required for React Native
      });

      this.isInitialized = true;
      logger.info('✅ OpenAI Service initialized successfully');
      
      // Test connection
      await this.testConnection();
      
    } catch (error) {
      logger.error('❌ Failed to initialize OpenAI Service:', error);
      this.isInitialized = false;
    }
  }

  /**
   * Test OpenAI connection with a simple request
   */
  async testConnection() {
    try {
      if (!this.isInitialized) {
        throw new Error('OpenAI Service not initialized');
      }

      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: [{ role: 'user', content: 'Hello' }],
        max_tokens: 10,
      });

      logger.info('🔗 OpenAI connection test successful');
      return true;
    } catch (error) {
      logger.error('❌ OpenAI connection test failed:', error);
      return false;
    }
  }

  /**
   * Generate chat completion
   */
  async generateChatCompletion(messages, options = {}) {
    try {
      if (!this.isInitialized) {
        await this.initialize();
        if (!this.isInitialized) {
          throw new Error('OpenAI Service not available');
        }
      }

      const requestOptions = {
        model: options.model || this.model,
        messages: messages,
        max_tokens: options.maxTokens || this.maxTokens,
        temperature: options.temperature || this.temperature,
        ...options,
      };

      logger.debug('🤖 Generating chat completion:', {
        model: requestOptions.model,
        messageCount: messages.length,
      });

      const response = await this.client.chat.completions.create(requestOptions);
      
      logger.debug('✅ Chat completion generated successfully');
      return {
        success: true,
        content: response.choices[0].message.content,
        usage: response.usage,
        model: response.model,
      };

    } catch (error) {
      logger.error('❌ Failed to generate chat completion:', error);
      return {
        success: false,
        error: error.message,
        content: null,
      };
    }
  }

  /**
   * Generate embeddings for text
   */
  async generateEmbeddings(text, model = 'text-embedding-ada-002') {
    try {
      if (!this.isInitialized) {
        await this.initialize();
        if (!this.isInitialized) {
          throw new Error('OpenAI Service not available');
        }
      }

      const response = await this.client.embeddings.create({
        model: model,
        input: text,
      });

      return {
        success: true,
        embeddings: response.data[0].embedding,
        usage: response.usage,
      };

    } catch (error) {
      logger.error('❌ Failed to generate embeddings:', error);
      return {
        success: false,
        error: error.message,
        embeddings: null,
      };
    }
  }

  /**
   * Process voice command with context
   */
  async processVoiceCommand(command, context = {}) {
    try {
      const systemPrompt = `You are an AI assistant for GSeat-Pro, a valet parking management app. 
      Help users with parking assignments, earnings, navigation, and app features.
      Be concise and helpful. Context: ${JSON.stringify(context)}`;

      const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: command },
      ];

      return await this.generateChatCompletion(messages, {
        maxTokens: 150,
        temperature: 0.3,
      });

    } catch (error) {
      logger.error('❌ Failed to process voice command:', error);
      return {
        success: false,
        error: error.message,
        content: "I'm sorry, I couldn't process that command right now.",
      };
    }
  }

  /**
   * Analyze assignment data for insights
   */
  async analyzeAssignmentData(assignmentData) {
    try {
      const prompt = `Analyze this valet assignment data and provide insights:
      ${JSON.stringify(assignmentData)}
      
      Provide brief insights about:
      1. Performance patterns
      2. Optimization opportunities
      3. Potential issues
      
      Keep response under 200 words.`;

      const messages = [
        { role: 'system', content: 'You are a data analyst for valet operations.' },
        { role: 'user', content: prompt },
      ];

      return await this.generateChatCompletion(messages, {
        maxTokens: 300,
        temperature: 0.2,
      });

    } catch (error) {
      logger.error('❌ Failed to analyze assignment data:', error);
      return {
        success: false,
        error: error.message,
        content: null,
      };
    }
  }

  /**
   * Generate smart suggestions for user actions
   */
  async generateSmartSuggestions(userContext) {
    try {
      const prompt = `Based on this user context, suggest 3 helpful actions:
      ${JSON.stringify(userContext)}
      
      Format as JSON array with: {"action": "description", "type": "category"}`;

      const messages = [
        { role: 'system', content: 'You are a helpful assistant for valet workers.' },
        { role: 'user', content: prompt },
      ];

      const response = await this.generateChatCompletion(messages, {
        maxTokens: 200,
        temperature: 0.4,
      });

      if (response.success) {
        try {
          const suggestions = JSON.parse(response.content);
          return { success: true, suggestions };
        } catch (parseError) {
          logger.warn('Failed to parse suggestions JSON, returning raw content');
          return { success: true, suggestions: [{ action: response.content, type: 'general' }] };
        }
      }

      return response;

    } catch (error) {
      logger.error('❌ Failed to generate smart suggestions:', error);
      return {
        success: false,
        error: error.message,
        suggestions: [],
      };
    }
  }

  /**
   * Cache conversation context
   */
  cacheConversation(conversationId, messages) {
    if (this.conversationCache.size >= this.maxCacheSize) {
      const firstKey = this.conversationCache.keys().next().value;
      this.conversationCache.delete(firstKey);
    }
    this.conversationCache.set(conversationId, messages);
  }

  /**
   * Get cached conversation
   */
  getCachedConversation(conversationId) {
    return this.conversationCache.get(conversationId) || [];
  }

  /**
   * Clear conversation cache
   */
  clearConversationCache() {
    this.conversationCache.clear();
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      initialized: this.isInitialized,
      hasApiKey: !!this.apiKey,
      model: this.model,
      cacheSize: this.conversationCache.size,
    };
  }

  /**
   * Update configuration
   */
  updateConfig(config) {
    if (config.model) this.model = config.model;
    if (config.maxTokens) this.maxTokens = config.maxTokens;
    if (config.temperature) this.temperature = config.temperature;

    logger.info('🔧 OpenAI Service configuration updated:', config);
  }

  /**
   * Transcribe audio file using Whisper API
   * @param {string} audioFilePath - Path to audio file (.wav, .mp3, .m4a, etc.)
   * @param {Object} options - Transcription options
   * @returns {Promise<Object>} - Transcription result with text
   */
  async transcribeAudio(audioFilePath, options = {}) {
    try {
      if (!this.isInitialized) {
        await this.initialize();
        if (!this.isInitialized) {
          throw new Error('OpenAI Service not available');
        }
      }

      logger.debug('🎤 Transcribing audio file:', audioFilePath);

      // Use FormData with fetch for React Native compatibility
      const formData = new FormData();

      // Add the audio file using React Native's file URI format
      formData.append('file', {
        uri: Platform.OS === 'android' ? 'file://' + audioFilePath : audioFilePath,
        type: 'audio/wav',
        name: 'audio.wav'
      });

      formData.append('model', options.model || 'whisper-1');
      formData.append('language', options.language || 'en');
      formData.append('response_format', options.responseFormat || 'json');
      formData.append('temperature', options.temperature || 0);

      logger.debug('📤 Sending audio to OpenAI Whisper API...');

      // Call Whisper API using fetch (React Native compatible)
      const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'multipart/form-data',
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(`Whisper API error: ${response.status} - ${JSON.stringify(errorData)}`);
      }

      const result = await response.json();
      logger.debug('✅ Audio transcribed successfully:', result.text);

      return {
        success: true,
        text: result.text,
        language: result.language,
        duration: result.duration,
      };

    } catch (error) {
      logger.error('❌ Failed to transcribe audio:', error);
      return {
        success: false,
        error: error.message,
        text: '',
      };
    }
  }
}

// Export singleton instance
export default new OpenAIService();
