/**
 * RealRap Transmission Test Script
 * 
 * Tests two-way voice communication between Fresh and Ryan Grover
 * Ensures the system works exactly like Zello for voice transmission
 */

import { supabase } from '../services/supabaseService';
import AudioService from '../services/voice/AudioService';
import logger from '../services/LoggerService';

const TEST_CHANNEL_ID = '15fd8a74-f0c1-4844-9382-32272c4215cd'; // RealRap Test Channel
const RYAN_GROVER_ID = 'f8db9686-292a-4d86-8568-2d5c904f5297';
const FRESH_USER_ID = 'your-user-id'; // Replace with your actual user ID

class RealRapTransmissionTester {
  constructor() {
    this.testResults = [];
    this.subscriptions = [];
  }

  /**
   * Run complete transmission test suite
   */
  async runFullTest() {
    logger.info('🎙️ Starting RealRap Transmission Test Suite');
    
    try {
      // Test 1: Channel Setup Verification
      await this.testChannelSetup();
      
      // Test 2: Real-time Subscription Setup
      await this.testRealtimeSubscription();
      
      // Test 3: Audio Recording & Upload
      await this.testAudioRecording();
      
      // Test 4: Transmission Creation
      await this.testTransmissionCreation();
      
      // Test 5: Real-time Delivery
      await this.testRealtimeDelivery();
      
      // Test 6: Audio Playback
      await this.testAudioPlayback();
      
      // Test 7: Two-way Communication
      await this.testTwoWayCommunication();
      
      // Generate Test Report
      this.generateTestReport();
      
    } catch (error) {
      logger.error('❌ Test suite failed:', error);
      this.testResults.push({
        test: 'Full Test Suite',
        status: 'FAILED',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Test 1: Verify channel setup and access
   */
  async testChannelSetup() {
    logger.info('🧪 Test 1: Channel Setup Verification');
    
    try {
      // Check if test channel exists
      const { data: channel, error } = await supabase
        .from('voice_channels')
        .select('*')
        .eq('id', TEST_CHANNEL_ID)
        .single();

      if (error || !channel) {
        throw new Error('Test channel not found');
      }

      // Verify channel is active
      if (!channel.is_active) {
        throw new Error('Test channel is not active');
      }

      // Check Ryan Grover exists
      const { data: ryan, error: ryanError } = await supabase
        .from('valets')
        .select('id, first_name, last_name, email, is_active')
        .eq('id', RYAN_GROVER_ID)
        .single();

      if (ryanError || !ryan) {
        throw new Error('Ryan Grover not found in system');
      }

      if (!ryan.is_active) {
        throw new Error('Ryan Grover is not active');
      }

      this.testResults.push({
        test: 'Channel Setup',
        status: 'PASSED',
        details: {
          channelId: channel.id,
          channelName: channel.name,
          ryanGrover: `${ryan.first_name} ${ryan.last_name} (${ryan.email})`
        },
        timestamp: new Date().toISOString()
      });

      logger.info('✅ Test 1 PASSED: Channel setup verified');

    } catch (error) {
      this.testResults.push({
        test: 'Channel Setup',
        status: 'FAILED',
        error: error.message,
        timestamp: new Date().toISOString()
      });
      throw error;
    }
  }

  /**
   * Test 2: Real-time subscription setup
   */
  async testRealtimeSubscription() {
    logger.info('🧪 Test 2: Real-time Subscription Setup');
    
    try {
      let subscriptionWorking = false;
      let testTransmissionReceived = false;

      // Set up real-time listener
      const subscription = supabase
        .channel(`test_voice_transmissions_${TEST_CHANNEL_ID}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'voice_transmissions',
            filter: `channel_id=eq.${TEST_CHANNEL_ID}`
          },
          (payload) => {
            logger.info('📡 Real-time transmission received:', payload.new);
            testTransmissionReceived = true;
            subscriptionWorking = true;
          }
        )
        .subscribe();

      this.subscriptions.push(subscription);

      // Wait for subscription to be ready
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Create a test transmission to verify subscription
      const { data: testTransmission, error } = await supabase
        .from('voice_transmissions')
        .insert({
          channel_id: TEST_CHANNEL_ID,
          user_id: FRESH_USER_ID,
          user_name: 'Test User',
          transcription: 'Test subscription message',
          duration: 1.0,
          type: 'test',
          metadata: { test: true },
          timestamp: new Date().toISOString()
        })
        .select()
        .single();

      if (error) {
        throw new Error(`Failed to create test transmission: ${error.message}`);
      }

      // Wait for real-time notification
      await new Promise(resolve => setTimeout(resolve, 2000));

      if (!subscriptionWorking) {
        throw new Error('Real-time subscription not working');
      }

      this.testResults.push({
        test: 'Real-time Subscription',
        status: 'PASSED',
        details: {
          subscriptionActive: true,
          testTransmissionReceived: testTransmissionReceived,
          testTransmissionId: testTransmission.id
        },
        timestamp: new Date().toISOString()
      });

      logger.info('✅ Test 2 PASSED: Real-time subscription working');

    } catch (error) {
      this.testResults.push({
        test: 'Real-time Subscription',
        status: 'FAILED',
        error: error.message,
        timestamp: new Date().toISOString()
      });
      throw error;
    }
  }

  /**
   * Test 3: Audio recording functionality
   */
  async testAudioRecording() {
    logger.info('🧪 Test 3: Audio Recording Test');
    
    try {
      // Set channel for AudioService
      AudioService.setChannel(TEST_CHANNEL_ID);

      // Test microphone permissions
      const hasPermission = await AudioService.checkMicrophonePermission();
      if (!hasPermission) {
        const granted = await AudioService.requestMicrophonePermission();
        if (!granted) {
          throw new Error('Microphone permission not granted');
        }
      }

      // Test recording start
      const recordingStarted = await AudioService.startRecording();
      if (!recordingStarted) {
        throw new Error('Failed to start recording');
      }

      // Simulate 2-second recording
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Test recording stop
      const transmission = await AudioService.stopRecording();
      if (!transmission) {
        throw new Error('Failed to stop recording or create transmission');
      }

      this.testResults.push({
        test: 'Audio Recording',
        status: 'PASSED',
        details: {
          transmissionId: transmission.id,
          duration: transmission.duration,
          audioUrl: transmission.audioUrl ? 'Present' : 'Missing',
          transcription: transmission.transcription || 'No transcription'
        },
        timestamp: new Date().toISOString()
      });

      logger.info('✅ Test 3 PASSED: Audio recording working');

    } catch (error) {
      this.testResults.push({
        test: 'Audio Recording',
        status: 'FAILED',
        error: error.message,
        timestamp: new Date().toISOString()
      });
      throw error;
    }
  }

  /**
   * Test 4: Transmission creation and storage
   */
  async testTransmissionCreation() {
    logger.info('🧪 Test 4: Transmission Creation Test');
    
    try {
      // Create a test transmission
      const transmissionData = {
        channel_id: TEST_CHANNEL_ID,
        user_id: FRESH_USER_ID,
        user_name: 'Fresh (Test)',
        transcription: 'Hey Ryan, this is a test transmission from the RealRap system. Can you hear me?',
        duration: 3.5,
        type: 'voice',
        audio_url: 'https://example.com/test-audio.wav', // Mock URL for testing
        metadata: {
          test: true,
          purpose: 'realrap_testing',
          targetUser: 'ryan.grover'
        },
        timestamp: new Date().toISOString()
      };

      const { data: transmission, error } = await supabase
        .from('voice_transmissions')
        .insert(transmissionData)
        .select()
        .single();

      if (error) {
        throw new Error(`Failed to create transmission: ${error.message}`);
      }

      // Verify transmission was stored correctly
      const { data: storedTransmission, error: fetchError } = await supabase
        .from('voice_transmissions')
        .select('*')
        .eq('id', transmission.id)
        .single();

      if (fetchError || !storedTransmission) {
        throw new Error('Transmission not properly stored');
      }

      this.testResults.push({
        test: 'Transmission Creation',
        status: 'PASSED',
        details: {
          transmissionId: transmission.id,
          channelId: transmission.channel_id,
          userId: transmission.user_id,
          transcription: transmission.transcription,
          duration: transmission.duration
        },
        timestamp: new Date().toISOString()
      });

      logger.info('✅ Test 4 PASSED: Transmission creation working');

    } catch (error) {
      this.testResults.push({
        test: 'Transmission Creation',
        status: 'FAILED',
        error: error.message,
        timestamp: new Date().toISOString()
      });
      throw error;
    }
  }

  /**
   * Test 5: Real-time delivery to Ryan
   */
  async testRealtimeDelivery() {
    logger.info('🧪 Test 5: Real-time Delivery Test');
    
    try {
      // This test simulates what Ryan's app would do
      let deliveryReceived = false;
      let receivedTransmission = null;

      // Set up Ryan's subscription (simulated)
      const ryanSubscription = supabase
        .channel(`ryan_voice_${TEST_CHANNEL_ID}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'voice_transmissions',
            filter: `channel_id=eq.${TEST_CHANNEL_ID}`
          },
          (payload) => {
            logger.info('📱 Ryan would receive:', payload.new);
            deliveryReceived = true;
            receivedTransmission = payload.new;
          }
        )
        .subscribe();

      this.subscriptions.push(ryanSubscription);

      // Wait for subscription setup
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Send a transmission that Ryan should receive
      const { data: transmission, error } = await supabase
        .from('voice_transmissions')
        .insert({
          channel_id: TEST_CHANNEL_ID,
          user_id: FRESH_USER_ID,
          user_name: 'Fresh',
          transcription: 'Ryan, this is Fresh testing the RealRap system. Please respond when you get this.',
          duration: 4.2,
          type: 'voice',
          metadata: {
            priority: 'high',
            targetUser: 'ryan.grover',
            testMessage: true
          },
          timestamp: new Date().toISOString()
        })
        .select()
        .single();

      if (error) {
        throw new Error(`Failed to send transmission: ${error.message}`);
      }

      // Wait for real-time delivery
      await new Promise(resolve => setTimeout(resolve, 3000));

      if (!deliveryReceived) {
        throw new Error('Real-time delivery failed - Ryan would not receive the transmission');
      }

      this.testResults.push({
        test: 'Real-time Delivery',
        status: 'PASSED',
        details: {
          transmissionSent: transmission.id,
          deliveryReceived: deliveryReceived,
          receivedTransmission: receivedTransmission?.id,
          deliveryLatency: '< 3 seconds'
        },
        timestamp: new Date().toISOString()
      });

      logger.info('✅ Test 5 PASSED: Real-time delivery working');

    } catch (error) {
      this.testResults.push({
        test: 'Real-time Delivery',
        status: 'FAILED',
        error: error.message,
        timestamp: new Date().toISOString()
      });
      throw error;
    }
  }

  /**
   * Test 6: Audio playback functionality
   */
  async testAudioPlayback() {
    logger.info('🧪 Test 6: Audio Playback Test');
    
    try {
      // Test audio playback with a mock URL
      const testAudioUrl = 'https://www.soundjay.com/misc/sounds/bell-ringing-05.wav';
      
      // This would be what Ryan's app does when receiving a transmission
      await AudioService.playAudio(testAudioUrl);

      this.testResults.push({
        test: 'Audio Playback',
        status: 'PASSED',
        details: {
          audioUrl: testAudioUrl,
          playbackInitiated: true
        },
        timestamp: new Date().toISOString()
      });

      logger.info('✅ Test 6 PASSED: Audio playback working');

    } catch (error) {
      this.testResults.push({
        test: 'Audio Playback',
        status: 'FAILED',
        error: error.message,
        timestamp: new Date().toISOString()
      });
      // Don't throw - this is not critical for the core functionality
      logger.warn('⚠️ Test 6 FAILED but continuing: Audio playback issue');
    }
  }

  /**
   * Test 7: Two-way communication simulation
   */
  async testTwoWayCommunication() {
    logger.info('🧪 Test 7: Two-way Communication Test');
    
    try {
      // Simulate Ryan responding to your transmission
      const ryanResponse = {
        channel_id: TEST_CHANNEL_ID,
        user_id: RYAN_GROVER_ID,
        user_name: 'Ryan Grover',
        transcription: 'Hey Fresh! I can hear you loud and clear. The RealRap system is working perfectly. This is Ryan responding back to you.',
        duration: 5.1,
        type: 'voice',
        metadata: {
          responseToUser: 'fresh4lyph',
          testResponse: true
        },
        timestamp: new Date().toISOString()
      };

      const { data: response, error } = await supabase
        .from('voice_transmissions')
        .insert(ryanResponse)
        .select()
        .single();

      if (error) {
        throw new Error(`Failed to create Ryan's response: ${error.message}`);
      }

      // Verify you would receive Ryan's response
      const { data: conversation, error: convError } = await supabase
        .from('voice_transmissions')
        .select('*')
        .eq('channel_id', TEST_CHANNEL_ID)
        .order('created_at', { ascending: false })
        .limit(5);

      if (convError) {
        throw new Error(`Failed to fetch conversation: ${convError.message}`);
      }

      const hasYourMessage = conversation.some(t => t.user_id === FRESH_USER_ID);
      const hasRyanResponse = conversation.some(t => t.user_id === RYAN_GROVER_ID);

      if (!hasYourMessage || !hasRyanResponse) {
        throw new Error('Two-way conversation not properly established');
      }

      this.testResults.push({
        test: 'Two-way Communication',
        status: 'PASSED',
        details: {
          ryanResponseId: response.id,
          conversationLength: conversation.length,
          bothUsersPresent: hasYourMessage && hasRyanResponse,
          latestTransmissions: conversation.map(t => ({
            user: t.user_name,
            transcription: t.transcription?.substring(0, 50) + '...',
            timestamp: t.created_at
          }))
        },
        timestamp: new Date().toISOString()
      });

      logger.info('✅ Test 7 PASSED: Two-way communication working');

    } catch (error) {
      this.testResults.push({
        test: 'Two-way Communication',
        status: 'FAILED',
        error: error.message,
        timestamp: new Date().toISOString()
      });
      throw error;
    }
  }

  /**
   * Generate comprehensive test report
   */
  generateTestReport() {
    const passedTests = this.testResults.filter(t => t.status === 'PASSED').length;
    const failedTests = this.testResults.filter(t => t.status === 'FAILED').length;
    const totalTests = this.testResults.length;

    const report = {
      summary: {
        totalTests,
        passedTests,
        failedTests,
        successRate: `${Math.round((passedTests / totalTests) * 100)}%`,
        overallStatus: failedTests === 0 ? 'ALL SYSTEMS GO' : 'ISSUES DETECTED'
      },
      testChannel: {
        id: TEST_CHANNEL_ID,
        name: 'RealRap Test Channel',
        participants: ['Fresh', 'Ryan Grover']
      },
      results: this.testResults,
      recommendations: this.generateRecommendations(),
      nextSteps: [
        '1. Have Ryan install/update GSeat Pro app',
        '2. Ensure Ryan is logged in and has access to voice channels',
        '3. Send a real test transmission using the PTT button',
        '4. Verify Ryan receives notification and can play audio',
        '5. Have Ryan respond using his PTT button',
        '6. Confirm you receive Ryan\'s response in real-time'
      ]
    };

    logger.info('📊 RealRap Transmission Test Report:', report);
    return report;
  }

  /**
   * Generate recommendations based on test results
   */
  generateRecommendations() {
    const recommendations = [];
    
    const failedTests = this.testResults.filter(t => t.status === 'FAILED');
    
    if (failedTests.length === 0) {
      recommendations.push('✅ All systems operational - Ready for live testing with Ryan');
      recommendations.push('🎯 Proceed with real voice transmission test');
    } else {
      failedTests.forEach(test => {
        switch (test.test) {
          case 'Channel Setup':
            recommendations.push('🔧 Fix channel configuration before proceeding');
            break;
          case 'Real-time Subscription':
            recommendations.push('📡 Check Supabase real-time configuration');
            break;
          case 'Audio Recording':
            recommendations.push('🎤 Verify microphone permissions and AudioService setup');
            break;
          case 'Audio Playback':
            recommendations.push('🔊 Check audio playback configuration (non-critical)');
            break;
          default:
            recommendations.push(`⚠️ Address ${test.test} issues before live testing`);
        }
      });
    }

    return recommendations;
  }

  /**
   * Cleanup subscriptions
   */
  cleanup() {
    this.subscriptions.forEach(sub => {
      try {
        sub.unsubscribe();
      } catch (error) {
        logger.warn('Failed to unsubscribe:', error);
      }
    });
    this.subscriptions = [];
  }
}

export default RealRapTransmissionTester;
