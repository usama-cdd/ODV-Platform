const detox = require('detox');

beforeAll(async () => {
  await detox.init();
});

beforeEach(async () => {
  await device.reloadReactNative();
});

afterAll(async () => {
  await detox.cleanup();
});

// Custom matchers and helpers
expect.extend({
  async toBeVisibleAndTappable(received) {
    try {
      await expect(received).toBeVisible();
      await expect(received).toBeTappable();
      return {
        message: () => 'expected element to be visible and tappable',
        pass: true,
      };
    } catch (error) {
      return {
        message: () =>
          `expected element to be visible and tappable but got: ${error.message}`,
        pass: false,
      };
    }
  },
});

// Global test helpers
global.testHelpers = {
  // Wait for element with timeout
  waitForElement: async (elementMatcher, timeout = 10000) => {
    await waitFor(element(elementMatcher)).toBeVisible().withTimeout(timeout);
  },

  // Login helper
  login: async (email = 'test@gseat.com', password = 'testpassword') => {
    await element(by.id('email-input')).typeText(email);
    await element(by.id('password-input')).typeText(password);
    await element(by.id('login-button')).tap();
    await testHelpers.waitForElement(by.id('home-screen'));
  },

  // Logout helper
  logout: async () => {
    await element(by.id('profile-menu-button')).tap();
    await element(by.id('logout-button')).tap();
    await testHelpers.waitForElement(by.id('login-screen'));
  },

  // Create test ticket
  createTestTicket: async (licensePlate = 'TEST123') => {
    await element(by.id('create-ticket-button')).tap();
    await element(by.id('license-plate-input')).typeText(licensePlate);
    await element(by.id('customer-name-input')).typeText('Test Customer');
    await element(by.id('save-ticket-button')).tap();
  },

  // Take screenshot
  takeScreenshot: async name => {
    await device.takeScreenshot(name);
  },

  // Scroll to element
  scrollToElement: async (
    elementMatcher,
    scrollViewMatcher = by.id('scroll-view'),
  ) => {
    await element(scrollViewMatcher).scrollTo('bottom');
    await testHelpers.waitForElement(elementMatcher);
  },
};
