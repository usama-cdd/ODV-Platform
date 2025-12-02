// Image Upload Service - Handles Firebase Storage uploads
import storageAdapter from './firebase/storageAdapter';
import {Platform} from 'react-native';

// Initialize storage instance
const storage = storageAdapter();
import logger from '../utils/logger/LoggerService.js';

/**
 * Upload a ticket image to Firebase Storage
 * @param {string} localUri - Local URI of the image
 * @param {string} ticketId - ID of the ticket
 * @param {number} index - Index of the image
 * @returns {Promise<string>} - Download URL of the uploaded image
 */
export const uploadTicketImage = async (localUri, ticketId, index = 0) => {
  try {
    // Convert local URI to proper format
    const filename = localUri.split('/').pop();
    const uploadUri =
      Platform.OS === 'ios' ? localUri.replace('file://', '') : localUri;

    // Create storage reference
    const timestamp = Date.now();
    const storageRef = storage().ref(
      `tickets/${ticketId}/${timestamp}_${index}_${filename}`,
    );

    // Upload file
    await storageRef.putFile(uploadUri);

    // Get download URL
    const downloadUrl = await storageRef.getDownloadURL();

    return downloadUrl;
  } catch (error) {
    logger.error('Error uploading ticket image:', error);
    throw error;
  }
};

/**
 * Upload a profile image to Firebase Storage
 * @param {string} localUri - Local URI of the image
 * @param {string} userId - ID of the user
 * @returns {Promise<string>} - Download URL of the uploaded image
 */
export const uploadProfileImage = async (localUri, userId) => {
  try {
    const filename = localUri.split('/').pop();
    const uploadUri =
      Platform.OS === 'ios' ? localUri.replace('file://', '') : localUri;

    const storageRef = storage().ref(`profiles/${userId}/${filename}`);
    await storageRef.putFile(uploadUri);

    return await storageRef.getDownloadURL();
  } catch (error) {
    logger.error('Error uploading profile image:', error);
    throw error;
  }
};

export default {
  uploadTicketImage,
  uploadProfileImage,
};
