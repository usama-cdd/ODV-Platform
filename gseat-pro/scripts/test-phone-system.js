/**
 * Phone System Test Script
 * 
 * Tests the complete phone system functionality including:
 * - Phone line access
 * - Contact search
 * - Twilio integration readiness
 * - Database connectivity
 */

import { supabase } from '../utils/supabase';
import ContactSearchService from '../services/ContactSearchService';
import PhoneService from '../services/PhoneService';
import logger from '../utils/logger/LoggerService';

class PhoneSystemTester {
  constructor() {
    this.testResults = [];
  }

  /**
   * Run comprehensive phone system tests
   */
  async runTests() {
    console.log('📞 Starting Phone System Tests...\n');
    
    try {
      // Test 1: Database connectivity
      await this.testDatabaseConnectivity();
      
      // Test 2: Phone lines configuration
      await this.testPhoneLines();
      
      // Test 3: Contact search (recently fixed)
      await this.testContactSearch();
      
      // Test 4: Phone service initialization
      await this.testPhoneServiceInit();
      
      // Test 5: Twilio integration readiness
      await this.testTwilioReadiness();
      
      // Report results
      this.reportResults();
      
    } catch (error) {
      console.error('❌ Phone system test failed:', error);
    }
  }

  /**
   * Test database connectivity
   */
  async testDatabaseConnectivity() {
    console.log('🔌 Testing Database Connectivity...');
    
    try {
      const { data, error } = await supabase
        .from('phone_lines')
        .select('count')
        .limit(1);

      if (error) throw error;

      this.addResult('Database Connectivity', true, 'Successfully connected to Supabase');
      console.log('✅ Database connection successful');
      
    } catch (error) {
      this.addResult('Database Connectivity', false, error.message);
      console.log('❌ Database connection failed:', error.message);
    }
  }

  /**
   * Test phone lines configuration
   */
  async testPhoneLines() {
    console.log('📱 Testing Phone Lines Configuration...');
    
    try {
      const { data: phoneLines, error } = await supabase
        .from('phone_lines')
        .select('id, number, friendly_name, line_type, status, is_active, capabilities')
        .eq('is_active', true);

      if (error) throw error;

      if (phoneLines.length === 0) {
        this.addResult('Phone Lines', false, 'No active phone lines found');
        console.log('❌ No active phone lines configured');
        return;
      }

      this.addResult('Phone Lines', true, `Found ${phoneLines.length} active phone lines`);
      console.log(`✅ Phone lines configured: ${phoneLines.length} active lines`);
      
      // Log phone line details
      phoneLines.forEach(line => {
        console.log(`  📞 ${line.friendly_name}: ${line.number} (${line.line_type})`);
      });
      
    } catch (error) {
      this.addResult('Phone Lines', false, error.message);
      console.log('❌ Phone lines test failed:', error.message);
    }
  }

  /**
   * Test contact search functionality
   */
  async testContactSearch() {
    console.log('👥 Testing Contact Search...');
    
    try {
      // Test the recently fixed contact search
      const results = await ContactSearchService.searchAllContacts('702', { limit: 3 });
      
      this.addResult('Contact Search', true, `Found ${results.length} contacts`);
      console.log(`✅ Contact search working: ${results.length} results`);
      
      if (results.length > 0) {
        console.log('  Sample contacts:');
        results.slice(0, 2).forEach(contact => {
          console.log(`    📋 ${contact.firstName} ${contact.lastName} - ${contact.phone || contact.mobile}`);
        });
      }
      
    } catch (error) {
      this.addResult('Contact Search', false, error.message);
      console.log('❌ Contact search failed:', error.message);
    }
  }

  /**
   * Test phone service initialization
   */
  async testPhoneServiceInit() {
    console.log('🔧 Testing Phone Service Initialization...');
    
    try {
      // Test phone access check
      const hasAccess = await PhoneService.checkAccess();
      
      if (hasAccess) {
        this.addResult('Phone Service Access', true, 'Phone access granted');
        console.log('✅ Phone access granted');
      } else {
        this.addResult('Phone Service Access', false, 'Phone access denied');
        console.log('❌ Phone access denied');
        return;
      }

      // Test getting phone lines
      const phoneLines = await PhoneService.getPhoneLines();
      
      this.addResult('Phone Service Lines', true, `Retrieved ${phoneLines.length} phone lines`);
      console.log(`✅ Phone service can access ${phoneLines.length} lines`);
      
    } catch (error) {
      this.addResult('Phone Service Init', false, error.message);
      console.log('❌ Phone service initialization failed:', error.message);
    }
  }

  /**
   * Test Twilio integration readiness
   */
  async testTwilioReadiness() {
    console.log('📡 Testing Twilio Integration Readiness...');
    
    try {
      // Check if Twilio Edge Functions are deployed
      const functions = [
        'get-twilio-token',
        'phone-initiate-call',
        'twilio-voice-incoming',
        'twilio-voice-outbound'
      ];

      let deployedFunctions = 0;
      
      for (const funcName of functions) {
        try {
          // Test if function exists (will return 401 for auth, but that means it exists)
          const response = await fetch(`https://bmmfmmdpphbndezgugtx.supabase.co/functions/v1/${funcName}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ test: true })
          });
          
          // 401 or 400 means function exists but needs auth/proper params
          if (response.status === 401 || response.status === 400) {
            deployedFunctions++;
            console.log(`  ✅ ${funcName} - Deployed`);
          } else if (response.status === 404) {
            console.log(`  ❌ ${funcName} - Not found`);
          } else {
            console.log(`  ⚠️ ${funcName} - Status: ${response.status}`);
          }
        } catch (error) {
          console.log(`  ❌ ${funcName} - Error: ${error.message}`);
        }
      }

      if (deployedFunctions >= 3) {
        this.addResult('Twilio Functions', true, `${deployedFunctions}/${functions.length} functions deployed`);
        console.log(`✅ Twilio integration ready: ${deployedFunctions}/${functions.length} functions`);
      } else {
        this.addResult('Twilio Functions', false, `Only ${deployedFunctions}/${functions.length} functions deployed`);
        console.log(`⚠️ Partial Twilio deployment: ${deployedFunctions}/${functions.length} functions`);
      }
      
    } catch (error) {
      this.addResult('Twilio Integration', false, error.message);
      console.log('❌ Twilio integration test failed:', error.message);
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
    console.log('\n📊 PHONE SYSTEM TEST RESULTS');
    console.log('==============================');
    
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

    // Overall assessment
    if (failed === 0) {
      console.log('\n🎉 ALL TESTS PASSED! Phone system is ready for calls.');
      console.log('📞 You should be able to make and receive calls.');
    } else if (passed >= failed) {
      console.log('\n⚠️ MOSTLY WORKING! Some issues detected but core functionality should work.');
      console.log('📞 Basic calling should work, but check failed tests.');
    } else {
      console.log('\n❌ SIGNIFICANT ISSUES! Phone system needs attention.');
      console.log('📞 Calling may not work properly until issues are resolved.');
    }

    // Specific recommendations
    console.log('\n💡 RECOMMENDATIONS:');
    if (this.testResults.find(r => r.test === 'Phone Lines' && r.success)) {
      console.log('✅ Phone lines are configured - outbound calling should work');
    }
    if (this.testResults.find(r => r.test === 'Contact Search' && r.success)) {
      console.log('✅ Contact search is working - phone lookup should work');
    }
    if (this.testResults.find(r => r.test === 'Twilio Functions' && r.success)) {
      console.log('✅ Twilio functions deployed - call routing should work');
    }
  }
}

// Export for use in React Native
export default PhoneSystemTester;

// If running directly in Node.js
if (typeof require !== 'undefined' && require.main === module) {
  const tester = new PhoneSystemTester();
  tester.runTests();
}
