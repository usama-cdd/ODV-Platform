/**
 * Cloud Functions Entry Point
 * This file exports all cloud functions for Firebase deployment
 */

// Vision Functions - AI Image Processing
const {
  processVehicleImage,
  processLicensePlate
} = require('./vision/ProcessVehicleImageFunction');

const {
  processVehicleImageModern,
  detectLicensePlateModern
} = require('./vision/ModernVehicleVisionFunction');

// SMS Functions - Twilio Integration
const {
  sendSMS,
  sendTicketNotification
} = require('./twilio/TwilioSMSFunction');

// OpenAI Functions - GPT Integration
const {
  processChatCompletion,
  generateEmbeddings,
  analyzeAssignmentData,
  generateSmartSuggestions,
  processVoiceCommand
} = require('./openai/OpenAIFunctions');

// Export all functions
module.exports = {
  // Legacy Google Cloud Vision Functions
  processVehicleImage,
  processLicensePlate,

  // Modern OpenAI GPT-4 Vision Functions (Preferred)
  processVehicleImageModern,
  detectLicensePlateModern,

  // SMS Functions
  sendSMS,
  sendTicketNotification,

  // OpenAI Functions
  processChatCompletion,
  generateEmbeddings,
  analyzeAssignmentData,
  generateSmartSuggestions,
  processVoiceCommand
};