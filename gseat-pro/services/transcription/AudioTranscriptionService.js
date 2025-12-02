/**
 * Audio Transcription Service
 * Converts radio voice messages to text using OpenAI Whisper API
 * Stores transcriptions in database for AI analysis
 */

import { supabase } from '../../utils/supabase.js';
import logger from '../../utils/logger/LoggerService.js';

class AudioTranscriptionService {
  constructor() {
    this.openaiApiKey = process.env.OPENAI_API_KEY || 'your-openai-api-key';
    this.whisperEndpoint = 'https://api.openai.com/v1/audio/transcriptions';
    this.isProcessing = new Set(); // Track which messages are being processed
  }

  /**
   * Transcribe a radio message audio file
   * @param {string} messageId - Radio message ID
   * @param {string} audioUrl - URL to the audio file
   * @param {string} senderId - Valet ID who sent the message
   * @param {string} channelId - Radio channel ID
   * @returns {Promise<Object>} Transcription result
   */
  async transcribeMessage(messageId, audioUrl, senderId, channelId) {
    try {
      // Prevent duplicate processing
      if (this.isProcessing.has(messageId)) {
        logger.warn(`🎙️ Message ${messageId} already being transcribed`);
        return null;
      }

      this.isProcessing.add(messageId);
      logger.info(`🎙️ Starting transcription for message: ${messageId}`);

      // Check if transcription already exists
      const { data: existing } = await supabase
        .from('radio_message_transcriptions')
        .select('id, transcription_text')
        .eq('message_id', messageId)
        .single();

      if (existing) {
        logger.info(`🎙️ Transcription already exists for message: ${messageId}`);
        this.isProcessing.delete(messageId);
        return existing;
      }

      // Download and transcribe audio
      const transcriptionResult = await this.callWhisperAPI(audioUrl);
      
      if (!transcriptionResult) {
        throw new Error('Failed to get transcription from Whisper API');
      }

      // Calculate metrics
      const wordCount = transcriptionResult.text.split(/\s+/).length;
      const duration = transcriptionResult.duration || 0;

      // Store transcription in database
      const { data: transcription, error } = await supabase
        .from('radio_message_transcriptions')
        .insert({
          message_id: messageId,
          channel_id: channelId,
          sender_id: senderId,
          audio_url: audioUrl,
          transcription_text: transcriptionResult.text,
          confidence_score: transcriptionResult.confidence || 0.95,
          language: transcriptionResult.language || 'en',
          duration_seconds: duration,
          word_count: wordCount,
          metadata: {
            model: 'whisper-1',
            processed_at: new Date().toISOString(),
            api_response: transcriptionResult
          }
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      logger.info(`✅ Transcription completed for message: ${messageId}`, {
        wordCount,
        duration,
        confidence: transcriptionResult.confidence
      });

      this.isProcessing.delete(messageId);
      return transcription;

    } catch (error) {
      logger.error(`❌ Transcription failed for message: ${messageId}`, error);
      this.isProcessing.delete(messageId);
      throw error;
    }
  }

  /**
   * Call OpenAI Whisper API to transcribe audio
   * @param {string} audioUrl - URL to audio file
   * @returns {Promise<Object>} Whisper API response
   */
  async callWhisperAPI(audioUrl) {
    try {
      // Download audio file
      const audioResponse = await fetch(audioUrl);
      if (!audioResponse.ok) {
        throw new Error(`Failed to download audio: ${audioResponse.status}`);
      }

      const audioBlob = await audioResponse.blob();
      
      // Prepare form data for Whisper API
      const formData = new FormData();
      formData.append('file', audioBlob, 'audio.webm');
      formData.append('model', 'whisper-1');
      formData.append('language', 'en');
      formData.append('response_format', 'verbose_json');

      // Call Whisper API
      const response = await fetch(this.whisperEndpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.openaiApiKey}`,
        },
        body: formData
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Whisper API error: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      
      return {
        text: result.text,
        language: result.language,
        duration: result.duration,
        confidence: this.calculateConfidence(result),
        segments: result.segments || []
      };

    } catch (error) {
      logger.error('❌ Whisper API call failed:', error);
      throw error;
    }
  }

  /**
   * Calculate confidence score from Whisper response
   * @param {Object} whisperResult - Whisper API response
   * @returns {number} Confidence score (0-1)
   */
  calculateConfidence(whisperResult) {
    if (whisperResult.segments && whisperResult.segments.length > 0) {
      // Average confidence from segments
      const avgConfidence = whisperResult.segments.reduce((sum, segment) => {
        return sum + (segment.avg_logprob || 0);
      }, 0) / whisperResult.segments.length;
      
      // Convert log probability to confidence (rough approximation)
      return Math.max(0, Math.min(1, (avgConfidence + 1) / 2));
    }
    
    // Default confidence if no segments
    return 0.85;
  }

  /**
   * Process all pending radio messages for transcription
   * @param {number} limit - Maximum number of messages to process
   * @returns {Promise<Array>} Array of transcription results
   */
  async processPendingMessages(limit = 10) {
    try {
      logger.info(`🎙️ Processing pending transcriptions (limit: ${limit})`);

      // Get radio messages with audio that don't have transcriptions
      const { data: pendingMessages, error } = await supabase
        .from('radio_messages')
        .select(`
          id,
          audio_url,
          sender_id,
          channel_id,
          created_at
        `)
        .not('audio_url', 'is', null)
        .not('audio_url', 'eq', '')
        .limit(limit);

      if (error) {
        throw error;
      }

      if (!pendingMessages || pendingMessages.length === 0) {
        logger.info('🎙️ No pending messages to transcribe');
        return [];
      }

      // Filter out messages that already have transcriptions
      const { data: existingTranscriptions } = await supabase
        .from('radio_message_transcriptions')
        .select('message_id')
        .in('message_id', pendingMessages.map(m => m.id));

      const existingIds = new Set(existingTranscriptions?.map(t => t.message_id) || []);
      const messagesToProcess = pendingMessages.filter(m => !existingIds.has(m.id));

      logger.info(`🎙️ Found ${messagesToProcess.length} messages to transcribe`);

      // Process messages in parallel (but limit concurrency)
      const results = [];
      const batchSize = 3; // Process 3 at a time to avoid rate limits

      for (let i = 0; i < messagesToProcess.length; i += batchSize) {
        const batch = messagesToProcess.slice(i, i + batchSize);
        const batchPromises = batch.map(message => 
          this.transcribeMessage(
            message.id,
            message.audio_url,
            message.sender_id,
            message.channel_id
          ).catch(error => {
            logger.error(`❌ Failed to transcribe message ${message.id}:`, error);
            return null;
          })
        );

        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults.filter(r => r !== null));

        // Small delay between batches to respect rate limits
        if (i + batchSize < messagesToProcess.length) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      logger.info(`✅ Completed transcription batch: ${results.length} successful`);
      return results;

    } catch (error) {
      logger.error('❌ Error processing pending transcriptions:', error);
      throw error;
    }
  }

  /**
   * Search transcriptions by text content
   * @param {string} searchQuery - Text to search for
   * @param {Object} options - Search options
   * @returns {Promise<Array>} Matching transcriptions
   */
  async searchTranscriptions(searchQuery, options = {}) {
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
      throw error;
    }
  }
}

export default new AudioTranscriptionService();
