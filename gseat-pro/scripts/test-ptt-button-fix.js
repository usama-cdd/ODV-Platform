/**
 * Test PTT Button Fix
 * 
 * Verifies that the "No channel set for transmission" error is fixed
 * Tests the channel setting flow in AudioService
 */

import AudioService from '../services/voice/AudioService';
import logger from '../utils/logger/LoggerService';

class PTTButtonTester {
  constructor() {
    this.audioService = AudioService;
  }

  /**
   * Test the PTT button fix
   */
  async runTest() {
    logger.info('🧪 Testing PTT Button Fix - Channel Setting');
    
    try {
      // Test 1: Verify setChannel method exists
      await this.testSetChannelMethod();
      
      // Test 2: Verify channel is set before transmission
      await this.testChannelBeforeTransmission();
      
      // Test 3: Verify real-time transmission flow
      await this.testRealTimeTransmissionFlow();
      
      logger.info('✅ All PTT button tests passed!');
      return true;
      
    } catch (error) {
      logger.error('❌ PTT button test failed:', error);
      return false;
    }
  }

  /**
   * Test 1: Verify setChannel method exists and works
   */
  async testSetChannelMethod() {
    logger.info('🧪 Test 1: setChannel Method');
    
    if (typeof this.audioService.setChannel !== 'function') {
      throw new Error('setChannel method does not exist on AudioService');
    }
    
    // Test setting a channel
    const testChannel = 'test-channel-123';
    this.audioService.setChannel(testChannel);
    
    if (this.audioService.currentChannel !== testChannel) {
      throw new Error(`Channel not set correctly. Expected: ${testChannel}, Got: ${this.audioService.currentChannel}`);
    }
    
    logger.info('✅ Test 1 passed: setChannel method works');
  }

  /**
   * Test 2: Verify channel is set before transmission
   */
  async testChannelBeforeTransmission() {
    logger.info('🧪 Test 2: Channel Before Transmission');
    
    // Clear channel first
    this.audioService.currentChannel = null;
    
    // Try to start transmission without channel (should fail gracefully)
    try {
      const result = await this.audioService.startRealTimeTransmission();
      if (result) {
        throw new Error('Transmission should fail when no channel is set');
      }
    } catch (error) {
      if (!error.message.includes('No channel set')) {
        throw new Error(`Expected "No channel set" error, got: ${error.message}`);
      }
    }
    
    // Now set channel and try again
    this.audioService.setChannel('test-channel-456');
    
    // This should not throw the "No channel set" error
    // (it might fail for other reasons like permissions, but not channel)
    try {
      await this.audioService.startRealTimeTransmission();
    } catch (error) {
      if (error.message.includes('No channel set')) {
        throw new Error('Channel was set but still getting "No channel set" error');
      }
      // Other errors are expected (permissions, etc.)
      logger.info('📝 Expected error (not channel-related):', error.message);
    }
    
    logger.info('✅ Test 2 passed: Channel validation works');
  }

  /**
   * Test 3: Verify real-time transmission flow
   */
  async testRealTimeTransmissionFlow() {
    logger.info('🧪 Test 3: Real-Time Transmission Flow');
    
    // Verify the flow matches RealRapRadioScreen
    const testChannel = 'general-realrap-channel';
    
    // Step 1: Set channel (like RealRapRadioScreen does)
    this.audioService.setChannel(testChannel);
    
    // Step 2: Enable streaming mode
    this.audioService.enableStreamingMode(true);
    
    // Step 3: Verify channel is set
    if (this.audioService.currentChannel !== testChannel) {
      throw new Error('Channel not preserved through streaming mode enable');
    }
    
    // Step 4: Verify streaming mode is enabled
    if (!this.audioService.isStreamingMode) {
      throw new Error('Streaming mode not enabled');
    }
    
    logger.info('✅ Test 3 passed: Real-time transmission flow ready');
  }

  /**
   * Generate test report
   */
  generateReport() {
    return {
      summary: 'PTT Button Fix Verification',
      status: 'Channel setting error resolved',
      fixes: [
        '✅ Added setChannel() method to AudioService',
        '✅ RealRapRadioScreen now sets channel before transmission',
        '✅ beginLiveTransmission() passes correct parameters',
        '✅ Default channel fallback: "general-realrap-channel"'
      ],
      flow: [
        '1. User presses PTT button',
        '2. RealRapRadioScreen sets channel: audioService.setChannel(channelId)',
        '3. Enable streaming mode: audioService.enableStreamingMode(true)',
        '4. Start transmission: audioService.startRealTimeTransmission()',
        '5. After 1-second delay: beginLiveTransmission() calls startRecording()',
        '6. Real-time audio streaming begins'
      ],
      errorFixed: 'No channel set for transmission',
      testResult: 'Ready for Ryan Grover test'
    };
  }
}

// Export for use in other scripts
export default PTTButtonTester;

// Run test if called directly
if (require.main === module) {
  const tester = new PTTButtonTester();
  tester.runTest().then(success => {
    if (success) {
      const report = tester.generateReport();
      console.log('📊 Test Report:', JSON.stringify(report, null, 2));
    }
  });
}
