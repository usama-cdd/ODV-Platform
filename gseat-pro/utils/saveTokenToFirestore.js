// Utility function to save FCM token to Supabase

import { supabase } from './supabase';
import logger from './logger/LoggerService.js';

const saveTokenToSupabase = async (userId, token) => {
  if (!userId || !token) {
    logger.error('Missing userId or token, cannot save to Supabase.');
    return;
  }

  logger.debug(`Saving FCM token ${token} for user ${userId}...`);

  try {
    const { error } = await supabase
      .from('valets')
      .update({
        fcm_token: token,
        last_token_update: new Date().toISOString(),
      })
      .eq('id', userId);

    if (error) {
      throw error;
    }

    logger.debug(`FCM token saved successfully for user ${userId}`);
  } catch (error) {
    logger.error(`Error saving FCM token for user ${userId}:`, error);
  }
};

export default saveTokenToSupabase;
