// /services/voice/sendTextService.js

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
 * Sends a text message to a specific channel in the unified feed
 * @param {string} channelId - The channel ID to send the message to
 * @param {string} content - The text content of the message
 * @returns {Promise<Object>} - The created message object with server-generated ID
 */
export const sendTextMessage = async (channelId, content) => {
  try {
    const user = auth.currentUser;

    if (!user) {
      throw new Error('User not authenticated');
    }

    const messageData = {
      channelId,
      userId: user.uid,
      userName: user.displayName || 'Unknown User',
      content,
      timestamp: new Date().toISOString(),
      read: false,
    };

    const textRef = supabase.from('text_replies');
    const docRef = await await textRef.insert(messageData).select().single();

    // Return the created message with its ID
    return {
      id: docRef.id,
      ...messageData,
      // Replace server timestamp with client timestamp for immediate display
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    logger.error('Error sending text message:', error);
    throw error;
  }
};
