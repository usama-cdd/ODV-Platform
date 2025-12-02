// /services/voice/unifiedFeedService.js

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
import {db} from '../auth/authAdapter';
import logger from '../../utils/logger/LoggerService.js';

/**
 * Fetches a unified feed of voice and text transmissions for a given channel.
 * @param {string} channelId - The ID of the channel (e.g., 'general', 'operations').
 * @returns {Array} - Array of feed items sorted newest first.
 */
export const fetchUnifiedFeed = async channelId => {
  try {
    const voiceRef = supabase.from('transmissions'); // voice messages collection
    const textRef = supabase.from('text_replies'); // text replies collection

    const voiceQuery = query(
      voiceRef,
      where('channelId', '==', channelId),
      orderBy('timestamp', 'desc'),
    );

    const textQuery = query(
      textRef,
      where('channelId', '==', channelId),
      orderBy('timestamp', 'desc'),
    );

    const [voiceSnap, textSnap] = await Promise.all([
      await voiceQuery.select('*'),
      await textQuery.select('*'),
    ]);

    const voiceMessages = voiceSnap.docs.map(doc => ({
      id: doc.id,
      ...doc.data,
      type: 'voice',
    }));

    const textMessages = textSnap.docs.map(doc => ({
      id: doc.id,
      ...doc.data,
      type: 'text',
    }));

    // Merge voice + text → sort newest first
    const unified = [...voiceMessages, ...textMessages].sort((a, b) => {
      return new Date(b.timestamp) - new Date(a.timestamp);
    });

    return unified;
  } catch (error) {
    logger.error('Error fetching unified feed:', error);
    return [];
  }
};
