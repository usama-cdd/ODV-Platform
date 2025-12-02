/**
 * Test for Voice Navigation Fix
 * Tests the improved error handling for speech recognition client errors
 */

import AudioService from '../services/voice/AudioService';
import logger from '../utils/logger/LoggerService';

// Mock the Voice module
const mockVoice = {
  start: jest.fn(),
  stop: jest.fn(),
  destroy: jest.fn(),
  removeAllListeners: jest.fn(),
  onSpeechStart: null,
  onSpeechEnd: null,
  onSpeechResults: null,
  onSpeechError: null,
};

// Mock logger
jest.mock('../utils/logger/LoggerService', () => ({
  debug: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

// Mock SafeNativeModules
jest.mock('../utils/SafeNativeModules', () => ({
  getSafeVoiceModule: () => mockVoice,
  getSafeAudioRecordModule: () => ({}),
  getSafeSoundModule: () => ({}),
}));

describe('Voice Navigation Fix', () => {
  let audioService;

  beforeEach(() => {
    jest.clearAllMocks();
    audioService = new AudioService();
  });

  test('should handle client error (code 5) with recovery', async () => {
    // Simulate a client error
    const errorEvent = {
      code: '5',
      message: '5/Client side error',
      fullError: '{"error": {"code": "5", "message": "5/Client side error"}}'
    };

    // Call the error handler
    audioService.onSpeechError(errorEvent);

    // Wait for recovery to complete
    await new Promise(resolve => setTimeout(resolve, 1100));

    // Verify recovery was attempted
    expect(logger.warn).toHaveBeenCalledWith('⚠️ Speech recognition client error - attempting auto-recovery');
    expect(logger.debug).toHaveBeenCalledWith('🔄 Attempting to recover from speech recognition client error...');
  });

  test('should prepare for navigation without errors', async () => {
    // Test the new prepareForNavigation method
    await audioService.prepareForNavigation();

    // Verify it completes without throwing
    expect(logger.debug).toHaveBeenCalledWith('🧭 Preparing audio session for navigation...');
    expect(logger.debug).toHaveBeenCalledWith('✅ Audio session prepared for navigation');
  });

  test('should prevent multiple simultaneous recoveries', async () => {
    // Set recovery flag
    audioService.isRecovering = true;

    // Try to recover
    await audioService.recoverFromClientError();

    // Should skip recovery
    expect(logger.debug).toHaveBeenCalledWith('🔄 Recovery already in progress, skipping...');
  });

  test('should initialize voice recognition with error handling', () => {
    // Test initialization
    audioService.initializeVoiceRecognition();

    // Verify listeners were set up
    expect(mockVoice.removeAllListeners).toHaveBeenCalled();
    expect(logger.debug).toHaveBeenCalledWith('🎤 Voice recognition listeners initialized');
  });

  test('should handle normal speech errors (code 7) without recovery', () => {
    // Simulate a "no speech detected" error (normal behavior)
    const errorEvent = {
      code: '7',
      message: 'No match'
    };

    // Call the error handler
    audioService.onSpeechError(errorEvent);

    // Should not trigger recovery for normal errors
    expect(logger.debug).toHaveBeenCalledWith('🎙️ No clear speech detected - user may have been silent, spoke too quietly, or background noise interfered');
    expect(logger.warn).not.toHaveBeenCalledWith('⚠️ Speech recognition client error - attempting auto-recovery');
  });
});
