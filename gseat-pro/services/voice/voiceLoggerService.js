// /services/voice/voiceLoggerService.js

import {
  supabase,
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from '../../utils/supabase';
import { auth } from '../auth/authAdapter';
import logger from '../../utils/logger/LoggerService.js';

/**
 * Logs a voice command attempt to Firestore.
 * @param {Object} intentData - The parsed intent information.
 * @param {string} intentData.transcription - The raw transcription.
 * @param {string} intentData.parsedIntent - The parsed intent name.
 * @param {boolean} intentData.fulfilled - Whether the action was successfully fulfilled.
 */
export const logVoiceIntent = async ({
  transcription,
  parsedIntent,
  fulfilled,
  agentResponse,
  executedBy,
  error,
  confidence,
  extractedEntities,
}) => {
  try {
    const user = auth.currentUser;
    if (!user) {
      logger.warn('User not authenticated - cannot log voice intent');
      return;
    }

    // Validate and sanitize data
    const logData = {
      userId: user.uid,
      timestamp: new Date().toISOString(),
      transcription: transcription || 'No transcription available',
      parsedIntent: parsedIntent || 'unknown',
      fulfilled: Boolean(fulfilled),
      platform: 'gseat-pro',
      sessionId: Date.now().toString(), // Simple session ID
      // Enhanced logging for agent routing
      agentResponse: agentResponse || null,
      executedBy: executedBy || null,
      error: error || null,
      confidence: confidence || null,
      extractedEntities: extractedEntities || null,
      // Add phase tracking
      voiceIntelligencePhase: '2.3',
      agentRoutingEnabled: true,
    };

    // Ensure no undefined values
    Object.keys(logData).forEach(key => {
      if (logData[key] === undefined) {
        logger.warn(
          `Voice log field '${key}' is undefined, setting default value`,
        );
        logData[key] = key === 'fulfilled' ? false : 'unknown';
      }
    });

    const voiceLogsRef = supabase.from('voice_logs');
    const docRef = await await voiceLogsRef.insert(logData).select().single();

    logger.debug('✅ Voice intent logged:', docRef.id, {
      intent: parsedIntent,
      fulfilled: fulfilled,
      agent: executedBy,
    });
  } catch (logError) {
    logger.error('❌ Error logging voice intent:', logError);
    // Don't throw - logging errors shouldn't break voice functionality
  }
};
