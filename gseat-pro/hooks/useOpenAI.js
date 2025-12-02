/**
 * useOpenAI Hook
 * React Native hook for OpenAI integration
 * Provides easy access to AI features throughout the app
 */

import { useState, useEffect, useCallback } from 'react';
import OpenAIService from '../services/OpenAIService';
import { getFunctions, httpsCallable } from 'firebase/functions';
import logger from '../utils/logger/LoggerService.js';

export const useOpenAI = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(null);

  // Firebase Functions instance
  const functions = getFunctions();

  useEffect(() => {
    // Get initial status
    setStatus(OpenAIService.getStatus());
  }, []);

  /**
   * Generate chat completion using local service
   */
  const generateChatCompletion = useCallback(async (messages, options = {}) => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await OpenAIService.generateChatCompletion(messages, options);
      
      if (!result.success) {
        throw new Error(result.error);
      }

      return result;
    } catch (err) {
      logger.error('Chat completion error:', err);
      setError(err.message);
      return { success: false, error: err.message };
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Generate chat completion using Firebase Functions (secure)
   */
  const generateSecureChatCompletion = useCallback(async (messages, options = {}) => {
    setIsLoading(true);
    setError(null);

    try {
      const processChatCompletion = httpsCallable(functions, 'processChatCompletion');
      const result = await processChatCompletion({ messages, options });
      
      return result.data;
    } catch (err) {
      logger.error('Secure chat completion error:', err);
      setError(err.message);
      return { success: false, error: err.message };
    } finally {
      setIsLoading(false);
    }
  }, [functions]);

  /**
   * Process voice command
   */
  const processVoiceCommand = useCallback(async (command, context = {}) => {
    setIsLoading(true);
    setError(null);

    try {
      // Use Firebase Functions for voice commands (more secure)
      const processVoiceCommandFn = httpsCallable(functions, 'processVoiceCommand');
      const result = await processVoiceCommandFn({ command, context });
      
      return result.data;
    } catch (err) {
      logger.error('Voice command error:', err);
      setError(err.message);
      
      // Fallback to local service
      try {
        const fallbackResult = await OpenAIService.processVoiceCommand(command, context);
        return fallbackResult;
      } catch (fallbackErr) {
        return { success: false, error: fallbackErr.message };
      }
    } finally {
      setIsLoading(false);
    }
  }, [functions]);

  /**
   * Analyze assignment data
   */
  const analyzeAssignmentData = useCallback(async (assignmentData) => {
    setIsLoading(true);
    setError(null);

    try {
      const analyzeAssignmentDataFn = httpsCallable(functions, 'analyzeAssignmentData');
      const result = await analyzeAssignmentDataFn({ assignmentData });
      
      return result.data;
    } catch (err) {
      logger.error('Assignment analysis error:', err);
      setError(err.message);
      
      // Fallback to local service
      try {
        const fallbackResult = await OpenAIService.analyzeAssignmentData(assignmentData);
        return fallbackResult;
      } catch (fallbackErr) {
        return { success: false, error: fallbackErr.message };
      }
    } finally {
      setIsLoading(false);
    }
  }, [functions]);

  /**
   * Generate smart suggestions
   */
  const generateSmartSuggestions = useCallback(async (userContext, suggestionType = 'general') => {
    setIsLoading(true);
    setError(null);

    try {
      const generateSmartSuggestionsFn = httpsCallable(functions, 'generateSmartSuggestions');
      const result = await generateSmartSuggestionsFn({ userContext, suggestionType });
      
      return result.data;
    } catch (err) {
      logger.error('Smart suggestions error:', err);
      setError(err.message);
      
      // Fallback to local service
      try {
        const fallbackResult = await OpenAIService.generateSmartSuggestions(userContext);
        return fallbackResult;
      } catch (fallbackErr) {
        return { success: false, error: fallbackErr.message };
      }
    } finally {
      setIsLoading(false);
    }
  }, [functions]);

  /**
   * Generate embeddings
   */
  const generateEmbeddings = useCallback(async (text, model = 'text-embedding-ada-002') => {
    setIsLoading(true);
    setError(null);

    try {
      const generateEmbeddingsFn = httpsCallable(functions, 'generateEmbeddings');
      const result = await generateEmbeddingsFn({ text, model });
      
      return result.data;
    } catch (err) {
      logger.error('Embeddings error:', err);
      setError(err.message);
      
      // Fallback to local service
      try {
        const fallbackResult = await OpenAIService.generateEmbeddings(text, model);
        return fallbackResult;
      } catch (fallbackErr) {
        return { success: false, error: fallbackErr.message };
      }
    } finally {
      setIsLoading(false);
    }
  }, [functions]);

  /**
   * Test OpenAI connection
   */
  const testConnection = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await OpenAIService.testConnection();
      setStatus(OpenAIService.getStatus());
      return result;
    } catch (err) {
      logger.error('Connection test error:', err);
      setError(err.message);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Update OpenAI configuration
   */
  const updateConfig = useCallback((config) => {
    try {
      OpenAIService.updateConfig(config);
      setStatus(OpenAIService.getStatus());
      return true;
    } catch (err) {
      logger.error('Config update error:', err);
      setError(err.message);
      return false;
    }
  }, []);

  /**
   * Clear conversation cache
   */
  const clearCache = useCallback(() => {
    try {
      OpenAIService.clearConversationCache();
      setStatus(OpenAIService.getStatus());
      return true;
    } catch (err) {
      logger.error('Cache clear error:', err);
      setError(err.message);
      return false;
    }
  }, []);

  /**
   * Get cached conversation
   */
  const getCachedConversation = useCallback((conversationId) => {
    try {
      return OpenAIService.getCachedConversation(conversationId);
    } catch (err) {
      logger.error('Get cached conversation error:', err);
      return [];
    }
  }, []);

  /**
   * Cache conversation
   */
  const cacheConversation = useCallback((conversationId, messages) => {
    try {
      OpenAIService.cacheConversation(conversationId, messages);
      return true;
    } catch (err) {
      logger.error('Cache conversation error:', err);
      return false;
    }
  }, []);

  return {
    // State
    isLoading,
    error,
    status,

    // Core functions
    generateChatCompletion,
    generateSecureChatCompletion,
    processVoiceCommand,
    analyzeAssignmentData,
    generateSmartSuggestions,
    generateEmbeddings,

    // Utility functions
    testConnection,
    updateConfig,
    clearCache,
    getCachedConversation,
    cacheConversation,

    // Convenience methods
    isReady: status?.initialized && status?.hasApiKey,
    hasApiKey: status?.hasApiKey,
  };
};
