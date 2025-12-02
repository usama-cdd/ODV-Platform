/**
 * Audio Transcription Hook
 * Provides transcription functionality for radio voice messages
 * Integrates with OpenAI Whisper via Supabase Edge Function
 */

import { useState, useEffect } from 'react';
import { supabase } from '../utils/supabase.js';
import logger from '../utils/logger/LoggerService.js';

export const useAudioTranscription = () => {
  const [transcriptions, setTranscriptions] = useState({});
  const [isTranscribing, setIsTranscribing] = useState(new Set());
  const [transcriptionQueue, setTranscriptionQueue] = useState([]);

  /**
   * Transcribe a single audio message
   * @param {string} messageId - Radio message ID
   * @param {string} audioUrl - URL to audio file
   * @param {string} senderId - Valet ID who sent the message
   * @param {string} channelId - Radio channel ID
   * @returns {Promise<Object|null>} Transcription result
   */
  const transcribeMessage = async (messageId, audioUrl, senderId, channelId) => {
    try {
      // Check if already transcribing
      if (isTranscribing.has(messageId)) {
        logger.warn(`🎙️ Message ${messageId} already being transcribed`);
        return null;
      }

      // Check if transcription already exists in state
      if (transcriptions[messageId]) {
        logger.info(`🎙️ Transcription already exists in state for: ${messageId}`);
        return transcriptions[messageId];
      }

      setIsTranscribing(prev => new Set([...prev, messageId]));
      logger.info(`🎙️ Starting transcription for message: ${messageId}`);

      // Call the transcription Edge Function
      const { data, error } = await supabase.functions.invoke('transcribe-audio', {
        body: {
          messageId,
          audioUrl,
          senderId,
          channelId
        }
      });

      if (error) {
        throw error;
      }

      if (!data.success) {
        throw new Error(data.error || 'Transcription failed');
      }

      const transcription = data.transcription;
      
      // Update state with new transcription
      setTranscriptions(prev => ({
        ...prev,
        [messageId]: transcription
      }));

      logger.info(`✅ Transcription completed for message: ${messageId}`, {
        wordCount: transcription.word_count,
        confidence: transcription.confidence_score
      });

      return transcription;

    } catch (error) {
      logger.error(`❌ Transcription failed for message: ${messageId}`, error);
      return null;
    } finally {
      setIsTranscribing(prev => {
        const newSet = new Set(prev);
        newSet.delete(messageId);
        return newSet;
      });
    }
  };

  /**
   * Get transcription for a message (from state or database)
   * @param {string} messageId - Radio message ID
   * @returns {Promise<Object|null>} Transcription data
   */
  const getTranscription = async (messageId) => {
    try {
      // Check state first
      if (transcriptions[messageId]) {
        return transcriptions[messageId];
      }

      // Query database
      const { data, error } = await supabase
        .from('radio_message_transcriptions')
        .select('*')
        .eq('message_id', messageId)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows found
        throw error;
      }

      if (data) {
        // Update state
        setTranscriptions(prev => ({
          ...prev,
          [messageId]: data
        }));
        return data;
      }

      return null;

    } catch (error) {
      logger.error(`❌ Error getting transcription for message: ${messageId}`, error);
      return null;
    }
  };

  /**
   * Load transcriptions for multiple messages
   * @param {Array<string>} messageIds - Array of message IDs
   * @returns {Promise<Object>} Map of messageId -> transcription
   */
  const loadTranscriptions = async (messageIds) => {
    try {
      if (!messageIds || messageIds.length === 0) {
        return {};
      }

      // Filter out messages we already have
      const missingIds = messageIds.filter(id => !transcriptions[id]);
      
      if (missingIds.length === 0) {
        // Return existing transcriptions
        const result = {};
        messageIds.forEach(id => {
          if (transcriptions[id]) {
            result[id] = transcriptions[id];
          }
        });
        return result;
      }

      logger.info(`🎙️ Loading transcriptions for ${missingIds.length} messages`);

      // Query database for missing transcriptions
      const { data, error } = await supabase
        .from('radio_message_transcriptions')
        .select('*')
        .in('message_id', missingIds);

      if (error) {
        throw error;
      }

      // Update state with loaded transcriptions
      const newTranscriptions = {};
      if (data) {
        data.forEach(transcription => {
          newTranscriptions[transcription.message_id] = transcription;
        });

        setTranscriptions(prev => ({
          ...prev,
          ...newTranscriptions
        }));
      }

      // Return all requested transcriptions
      const result = {};
      messageIds.forEach(id => {
        if (transcriptions[id] || newTranscriptions[id]) {
          result[id] = transcriptions[id] || newTranscriptions[id];
        }
      });

      return result;

    } catch (error) {
      logger.error('❌ Error loading transcriptions:', error);
      return {};
    }
  };

  /**
   * Auto-transcribe messages when they're added to the queue
   * @param {Object} message - Radio message object
   */
  const queueForTranscription = (message) => {
    if (!message.audio_url || !message.id) {
      return;
    }

    // Don't queue if already transcribed or transcribing
    if (transcriptions[message.id] || isTranscribing.has(message.id)) {
      return;
    }

    setTranscriptionQueue(prev => {
      // Avoid duplicates
      if (prev.some(m => m.id === message.id)) {
        return prev;
      }
      return [...prev, message];
    });
  };

  /**
   * Process the transcription queue
   */
  const processQueue = async () => {
    if (transcriptionQueue.length === 0) {
      return;
    }

    const message = transcriptionQueue[0];
    setTranscriptionQueue(prev => prev.slice(1));

    await transcribeMessage(
      message.id,
      message.audio_url,
      message.sender_id,
      message.channel_id
    );
  };

  /**
   * Search transcriptions by text
   * @param {string} searchQuery - Text to search for
   * @param {Object} options - Search options
   * @returns {Promise<Array>} Matching transcriptions
   */
  const searchTranscriptions = async (searchQuery, options = {}) => {
    try {
      const {
        channelId = null,
        senderId = null,
        minConfidence = 0.5,
        limit = 50
      } = options;

      let query = supabase
        .from('radio_transcription_analytics')
        .select('*')
        .textSearch('transcription_text', searchQuery)
        .gte('confidence_score', minConfidence)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (channelId) {
        query = query.eq('channel_id', channelId);
      }

      if (senderId) {
        query = query.eq('sender_id', senderId);
      }

      const { data, error } = await query;

      if (error) {
        throw error;
      }

      return data || [];

    } catch (error) {
      logger.error('❌ Error searching transcriptions:', error);
      return [];
    }
  };

  // Process queue automatically
  useEffect(() => {
    if (transcriptionQueue.length > 0) {
      const timer = setTimeout(processQueue, 1000); // Process after 1 second
      return () => clearTimeout(timer);
    }
  }, [transcriptionQueue]);

  return {
    // State
    transcriptions,
    isTranscribing: Array.from(isTranscribing),
    transcriptionQueue,

    // Actions
    transcribeMessage,
    getTranscription,
    loadTranscriptions,
    queueForTranscription,
    searchTranscriptions,

    // Utilities
    hasTranscription: (messageId) => !!transcriptions[messageId],
    isMessageTranscribing: (messageId) => isTranscribing.has(messageId),
    getTranscriptionText: (messageId) => transcriptions[messageId]?.transcription_text || null,
    getConfidenceScore: (messageId) => transcriptions[messageId]?.confidence_score || 0,
  };
};
