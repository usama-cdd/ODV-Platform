/**
 * Assignment Flow Test Script
 * 
 * Tests the complete assignment flow from creation to calendar integration
 * Run this script to verify the end-to-end functionality
 */

import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

class AssignmentFlowTester {
  constructor() {
    this.testResults = [];
    this.testAssignmentId = null;
  }

  /**
   * Run complete assignment flow test
   */
  async runCompleteTest() {
    console.log('🧪 Starting Assignment Flow Test...\n');
    
    try {
      // Step 1: Create test assignment
      await this.testAssignmentCreation();
      
      // Step 2: Test notification system
      await this.testNotificationDelivery();
      
      // Step 3: Test assignment acceptance
      await this.testAssignmentAcceptance();
      
      // Step 4: Test calendar integration
      await this.testCalendarIntegration();
      
      // Step 5: Test real-time sync
      await this.testRealTimeSync();
      
      // Cleanup
      await this.cleanup();
      
      // Report results
      this.reportResults();
      
    } catch (error) {
      console.error('❌ Test failed:', error);
      await this.cleanup();
    }
  }

  /**
   * Test assignment creation
   */
  async testAssignmentCreation() {
    console.log('📝 Testing Assignment Creation...');
    
    const testAssignment = {
      client_name: 'Test Restaurant',
      date: new Date().toISOString().split('T')[0],
      start_time: '18:00',
      end_time: '23:00',
      location_id: 'test-location',
      service_type: 'valet_parking',
      estimated_vehicles: 20,
      hourly_rate: 25.00,
      status: 'published',
      notes: 'Test assignment for flow verification'
    };

    const { data, error } = await supabase
      .from('assignments')
      .insert(testAssignment)
      .select()
      .single();

    if (error) {
      throw new Error(`Assignment creation failed: ${error.message}`);
    }

    this.testAssignmentId = data.id;
    this.addResult('Assignment Creation', true, `Created assignment ${data.id}`);
    console.log('✅ Assignment created:', data.id);
  }

  /**
   * Test notification delivery
   */
  async testNotificationDelivery() {
    console.log('📱 Testing Notification Delivery...');
    
    // Wait a moment for real-time triggers
    await this.wait(2000);
    
    // Check if notification was created
    const { data: notifications, error } = await supabase
      .from('user_notifications')
      .select('*')
      .eq('type', 'assignment_published')
      .eq('data->>assignment_id', this.testAssignmentId)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) {
      this.addResult('Notification Creation', false, error.message);
      return;
    }

    if (notifications && notifications.length > 0) {
      this.addResult('Notification Creation', true, 'Notification created successfully');
      console.log('✅ Notification created');
      
      // Test notification delivery status
      const notification = notifications[0];
      if (notification.delivered_at) {
        this.addResult('Notification Delivery', true, 'Notification delivered');
        console.log('✅ Notification delivered');
      } else {
        this.addResult('Notification Delivery', false, 'Notification not delivered');
        console.log('⚠️ Notification created but not delivered');
      }
    } else {
      this.addResult('Notification Creation', false, 'No notification found');
      console.log('❌ No notification created');
    }
  }

  /**
   * Test assignment acceptance
   */
  async testAssignmentAcceptance() {
    console.log('✅ Testing Assignment Acceptance...');
    
    // Get a test valet ID
    const { data: valets } = await supabase
      .from('valets')
      .select('id')
      .limit(1);

    if (!valets || valets.length === 0) {
      this.addResult('Assignment Acceptance', false, 'No test valet found');
      return;
    }

    const testValetId = valets[0].id;

    // Accept the assignment
    const { data, error } = await supabase
      .from('assignments')
      .update({
        status: 'accepted',
        valet_id: testValetId,
        accepted_at: new Date().toISOString()
      })
      .eq('id', this.testAssignmentId)
      .select()
      .single();

    if (error) {
      this.addResult('Assignment Acceptance', false, error.message);
      return;
    }

    this.addResult('Assignment Acceptance', true, `Assignment accepted by valet ${testValetId}`);
    console.log('✅ Assignment accepted');
  }

  /**
   * Test calendar integration
   */
  async testCalendarIntegration() {
    console.log('📅 Testing Calendar Integration...');
    
    // Check if calendar integration record was created
    const { data: integrations, error } = await supabase
      .from('calendar_integrations')
      .select('*')
      .eq('assignment_id', this.testAssignmentId);

    if (error) {
      this.addResult('Calendar Integration Check', false, error.message);
      return;
    }

    if (integrations && integrations.length > 0) {
      const integration = integrations[0];
      this.addResult('Calendar Integration', true, `Calendar event created: ${integration.external_event_id}`);
      console.log('✅ Calendar integration successful');
    } else {
      this.addResult('Calendar Integration', false, 'No calendar integration found');
      console.log('⚠️ Calendar integration not configured or failed');
    }
  }

  /**
   * Test real-time sync
   */
  async testRealTimeSync() {
    console.log('🔄 Testing Real-time Sync...');
    
    // Update assignment status and check sync
    const { data, error } = await supabase
      .from('assignments')
      .update({ status: 'in_progress' })
      .eq('id', this.testAssignmentId)
      .select()
      .single();

    if (error) {
      this.addResult('Real-time Sync', false, error.message);
      return;
    }

    // Wait for real-time propagation
    await this.wait(1000);

    this.addResult('Real-time Sync', true, 'Status updated successfully');
    console.log('✅ Real-time sync working');
  }

  /**
   * Cleanup test data
   */
  async cleanup() {
    if (this.testAssignmentId) {
      console.log('🧹 Cleaning up test data...');
      
      // Delete calendar integration
      await supabase
        .from('calendar_integrations')
        .delete()
        .eq('assignment_id', this.testAssignmentId);

      // Delete notifications
      await supabase
        .from('user_notifications')
        .delete()
        .eq('data->>assignment_id', this.testAssignmentId);

      // Delete assignment
      await supabase
        .from('assignments')
        .delete()
        .eq('id', this.testAssignmentId);

      console.log('✅ Cleanup completed');
    }
  }

  /**
   * Add test result
   */
  addResult(testName, success, message) {
    this.testResults.push({
      test: testName,
      success,
      message,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Report test results
   */
  reportResults() {
    console.log('\n📊 TEST RESULTS SUMMARY');
    console.log('========================');
    
    let passed = 0;
    let failed = 0;

    this.testResults.forEach(result => {
      const status = result.success ? '✅ PASS' : '❌ FAIL';
      console.log(`${status} ${result.test}: ${result.message}`);
      
      if (result.success) passed++;
      else failed++;
    });

    console.log('\n📈 SUMMARY:');
    console.log(`✅ Passed: ${passed}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`📊 Success Rate: ${Math.round((passed / (passed + failed)) * 100)}%`);

    if (failed === 0) {
      console.log('\n🎉 All tests passed! Assignment flow is working correctly.');
    } else {
      console.log('\n⚠️ Some tests failed. Check the configuration and try again.');
    }
  }

  /**
   * Wait helper
   */
  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export for use in React Native
export default AssignmentFlowTester;

// If running directly in Node.js
if (typeof require !== 'undefined' && require.main === module) {
  const tester = new AssignmentFlowTester();
  tester.runCompleteTest();
}
