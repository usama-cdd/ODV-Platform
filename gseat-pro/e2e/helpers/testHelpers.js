/**
 * E2E Test Helpers for GSEAT Pro
 * Shared utilities for assignment lifecycle testing
 */

export const testHelpers = {
  /**
   * Login helper
   */
  async login(email = 'testvalet@odv.com', password = 'testpass123') {
    try {
      await element(by.id('email-input')).typeText(email);
      await element(by.id('password-input')).typeText(password);
      await element(by.id('login-button')).tap();

      await waitFor(element(by.id('home-screen')))
        .toBeVisible()
        .withTimeout(10000);

      return true;
    } catch (error) {
      console.error('Login failed:', error);
      return false;
    }
  },

  /**
   * Logout helper
   */
  async logout() {
    try {
      await element(by.id('profile-tab')).tap();
      await element(by.id('logout-button')).tap();
      await element(by.text('Confirm')).tap();

      await waitFor(element(by.id('login-screen')))
        .toBeVisible()
        .withTimeout(5000);

      return true;
    } catch (error) {
      console.error('Logout failed:', error);
      return false;
    }
  },

  /**
   * Navigate to tab
   */
  async navigateToTab(tabId) {
    await element(by.id(`${tabId}-tab`)).tap();
    await expect(element(by.id(`${tabId}-screen`))).toBeVisible();
  },

  /**
   * Wait for loading to complete
   */
  async waitForLoading() {
    await waitFor(element(by.id('loading-indicator')))
      .not.toBeVisible()
      .withTimeout(10000);
  },

  /**
   * Set device location
   */
  async setLocation(latitude, longitude) {
    await device.setLocation(latitude, longitude);
    await new Promise(resolve => setTimeout(resolve, 1000)); // Allow time for location update
  },

  /**
   * Dismiss alerts
   */
  async dismissAlert(buttonText = 'OK') {
    try {
      await element(by.text(buttonText)).tap();
    } catch (error) {
      // Alert might not be present
    }
  },

  /**
   * Take screenshot for debugging
   */
  async screenshot(name) {
    await device.takeScreenshot(name);
  },

  /**
   * Scroll to element
   */
  async scrollToElement(elementId, scrollViewId = 'scroll-view') {
    await waitFor(element(by.id(elementId)))
      .toBeVisible()
      .whileElement(by.id(scrollViewId))
      .scroll(200, 'down');
  },

  /**
   * Type text slowly to avoid input issues
   */
  async typeTextSlowly(elementId, text) {
    const element = by.id(elementId);
    await element(element).tap();
    await element(element).typeText(text);
  },

  /**
   * Wait for network request to complete
   */
  async waitForNetwork(timeout = 5000) {
    await new Promise(resolve => setTimeout(resolve, timeout));
  },

  /**
   * Clear text input
   */
  async clearText(elementId) {
    await element(by.id(elementId)).tap();
    await element(by.id(elementId)).clearText();
  },

  /**
   * Verify element has text matching pattern
   */
  async verifyText(elementId, pattern) {
    const matcher = typeof pattern === 'string'
      ? by.text(pattern)
      : by.text(pattern);
    await expect(element(by.id(elementId).and(matcher))).toBeVisible();
  },

  /**
   * Accept assignment flow
   */
  async acceptAssignment(index = 0) {
    await this.navigateToTab('assignments');
    await element(by.id('assignments-tab-open')).tap();
    await element(by.id(`assignment-item-${index}`)).tap();
    await element(by.id('accept-assignment-button')).tap();
    await this.dismissAlert();
  },

  /**
   * Check in to assignment
   */
  async checkInToAssignment(latitude, longitude) {
    await this.setLocation(latitude, longitude);
    await element(by.id('check-in-button')).tap();
    await this.dismissAlert('OK');
  },

  /**
   * Create ticket with AI
   */
  async createTicket(vehicleData) {
    await element(by.id('create-ticket-button')).tap();

    // Take photo
    await element(by.id('camera-button')).tap();
    await waitFor(element(by.id('camera-view')))
      .toBeVisible()
      .withTimeout(2000);
    await element(by.id('capture-button')).tap();

    // Process with AI or fill manually
    if (vehicleData.useAI) {
      await element(by.id('process-image-button')).tap();
      await this.waitForNetwork(10000); // Wait for AI processing
    } else {
      await this.typeTextSlowly('license-plate-input', vehicleData.licensePlate);
      await this.typeTextSlowly('vehicle-make-input', vehicleData.make);
      await this.typeTextSlowly('vehicle-model-input', vehicleData.model);
      await this.typeTextSlowly('vehicle-color-input', vehicleData.color);
    }

    // Add customer info
    await this.typeTextSlowly('customer-name-input', vehicleData.customerName);

    // Create ticket
    await element(by.id('create-ticket-button')).tap();
    await this.dismissAlert();
  },

  /**
   * Complete assignment
   */
  async completeAssignment(notes = '') {
    await element(by.id('complete-shift-button')).tap();

    if (notes) {
      await element(by.id('add-notes-button')).tap();
      await this.typeTextSlowly('notes-input', notes);
      await element(by.id('save-notes-button')).tap();
    }

    await this.dismissAlert('Complete');
    await this.dismissAlert('OK');
  },

  /**
   * Submit for approval
   */
  async submitForApproval() {
    await element(by.id('approve-assignment-button')).tap();
    await this.dismissAlert();
  },

  /**
   * Seed test assignment data
   */
  async seedTestAssignment(assignmentData = {}) {
    // This would call a test API endpoint or use Supabase directly
    // For now, assumes assignments exist in database
    console.log('Seed test assignment:', assignmentData);
  },

  /**
   * Clean up test data
   */
  async cleanupTestData() {
    // Remove test assignments, tickets, etc.
    console.log('Cleaning up test data');
  },
};

export default testHelpers;
