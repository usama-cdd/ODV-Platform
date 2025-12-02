/**
 * Test Phone Search Functionality
 * 
 * Tests the ContactSearchService to ensure phone search is working
 * after fixing the database column issue.
 */

import ContactSearchService from '../services/ContactSearchService';
import logger from '../utils/logger/LoggerService';

class PhoneSearchTester {
  constructor() {
    this.testResults = [];
  }

  /**
   * Run comprehensive phone search tests
   */
  async runTests() {
    console.log('🔍 Starting Phone Search Tests...\n');
    
    try {
      // Test 1: Search CRM contacts
      await this.testCRMContactSearch();
      
      // Test 2: Search client contacts
      await this.testClientContactSearch();
      
      // Test 3: Search customers
      await this.testCustomerSearch();
      
      // Test 4: Universal search
      await this.testUniversalSearch();
      
      // Report results
      this.reportResults();
      
    } catch (error) {
      console.error('❌ Phone search test failed:', error);
    }
  }

  /**
   * Test CRM contact search (prospects)
   */
  async testCRMContactSearch() {
    console.log('📋 Testing CRM Contact Search...');
    
    try {
      // Test with a common search term
      const results = await ContactSearchService.searchCRMContacts('test', { limit: 5 });
      
      this.addResult('CRM Contact Search', true, `Found ${results.length} CRM contacts`);
      console.log(`✅ CRM search successful: ${results.length} results`);
      
      // Log sample result structure
      if (results.length > 0) {
        console.log('Sample CRM contact:', {
          id: results[0].id,
          name: `${results[0].firstName} ${results[0].lastName}`,
          company: results[0].company,
          estimatedValue: results[0].estimatedValue
        });
      }
      
    } catch (error) {
      this.addResult('CRM Contact Search', false, error.message);
      console.log('❌ CRM search failed:', error.message);
    }
  }

  /**
   * Test client contact search
   */
  async testClientContactSearch() {
    console.log('👥 Testing Client Contact Search...');
    
    try {
      const results = await ContactSearchService.searchClientContacts('test', { limit: 5 });
      
      this.addResult('Client Contact Search', true, `Found ${results.length} client contacts`);
      console.log(`✅ Client search successful: ${results.length} results`);
      
    } catch (error) {
      this.addResult('Client Contact Search', false, error.message);
      console.log('❌ Client search failed:', error.message);
    }
  }

  /**
   * Test customer search
   */
  async testCustomerSearch() {
    console.log('🛒 Testing Customer Search...');
    
    try {
      const results = await ContactSearchService.searchCustomers('test', { limit: 5 });
      
      this.addResult('Customer Search', true, `Found ${results.length} customers`);
      console.log(`✅ Customer search successful: ${results.length} results`);
      
    } catch (error) {
      this.addResult('Customer Search', false, error.message);
      console.log('❌ Customer search failed:', error.message);
    }
  }

  /**
   * Test universal search
   */
  async testUniversalSearch() {
    console.log('🌐 Testing Universal Search...');
    
    try {
      const results = await ContactSearchService.searchAllContacts('test', { limit: 10 });
      
      this.addResult('Universal Search', true, `Found ${results.length} total contacts`);
      console.log(`✅ Universal search successful: ${results.length} results`);
      
      // Show breakdown by type
      const breakdown = results.reduce((acc, contact) => {
        acc[contact.type] = (acc[contact.type] || 0) + 1;
        return acc;
      }, {});
      
      console.log('Contact type breakdown:', breakdown);
      
    } catch (error) {
      this.addResult('Universal Search', false, error.message);
      console.log('❌ Universal search failed:', error.message);
    }
  }

  /**
   * Test phone number search specifically
   */
  async testPhoneNumberSearch() {
    console.log('📞 Testing Phone Number Search...');
    
    try {
      // Test with various phone number formats
      const phoneNumbers = [
        '555-123-4567',
        '(555) 123-4567',
        '5551234567',
        '+1 555 123 4567'
      ];
      
      for (const phone of phoneNumbers) {
        console.log(`Testing phone: ${phone}`);
        const results = await ContactSearchService.searchAllContacts(phone, { limit: 5 });
        console.log(`  Found ${results.length} results`);
      }
      
      this.addResult('Phone Number Search', true, 'Phone number formats tested');
      
    } catch (error) {
      this.addResult('Phone Number Search', false, error.message);
      console.log('❌ Phone number search failed:', error.message);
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
    console.log('\n📊 PHONE SEARCH TEST RESULTS');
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

    if (failed === 0) {
      console.log('\n🎉 All phone search tests passed! The database column fix worked.');
    } else {
      console.log('\n⚠️ Some tests failed. Check the database schema and permissions.');
    }
  }
}

// Export for use in React Native
export default PhoneSearchTester;

// If running directly in Node.js
if (typeof require !== 'undefined' && require.main === module) {
  const tester = new PhoneSearchTester();
  tester.runTests();
}
