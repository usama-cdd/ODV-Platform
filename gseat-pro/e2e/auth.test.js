describe('Authentication Flow', () => {
  beforeEach(async () => {
    await device.launchApp({newInstance: true});
  });

  describe('Login Process', () => {
    test('should display login screen on first launch', async () => {
      await expect(element(by.id('login-screen'))).toBeVisible();
      await expect(element(by.id('email-input'))).toBeVisible();
      await expect(element(by.id('password-input'))).toBeVisible();
      await expect(element(by.id('login-button'))).toBeVisible();
    });

    test('should show validation errors for empty fields', async () => {
      await element(by.id('login-button')).tap();

      await expect(element(by.text('Email is required'))).toBeVisible();
      await expect(element(by.text('Password is required'))).toBeVisible();
    });

    test('should show error for invalid credentials', async () => {
      await element(by.id('email-input')).typeText('invalid@example.com');
      await element(by.id('password-input')).typeText('wrongpassword');
      await element(by.id('login-button')).tap();

      await waitFor(element(by.text('Invalid credentials')))
        .toBeVisible()
        .withTimeout(5000);
    });

    test('should successfully login with valid credentials', async () => {
      await testHelpers.login('test@gseat.com', 'testpassword123');

      await expect(element(by.id('home-screen'))).toBeVisible();
      await expect(element(by.id('welcome-message'))).toBeVisible();
    });

    test('should persist login session', async () => {
      // Login first
      await testHelpers.login();

      // Reload app
      await device.relaunchApp();

      // Should go directly to home screen
      await expect(element(by.id('home-screen'))).toBeVisible();
    });
  });

  describe('Google Sign-In', () => {
    test('should display Google sign-in button', async () => {
      await expect(element(by.id('google-signin-button'))).toBeVisible();
    });

    test('should handle Google sign-in flow', async () => {
      await element(by.id('google-signin-button')).tap();

      // Note: In actual implementation, this would interact with Google's OAuth flow
      // For testing, we mock the response
      await waitFor(element(by.id('home-screen')))
        .toBeVisible()
        .withTimeout(10000);
    });
  });

  describe('Logout Process', () => {
    test('should successfully logout user', async () => {
      // Login first
      await testHelpers.login();

      // Open profile menu and logout
      await testHelpers.logout();

      await expect(element(by.id('login-screen'))).toBeVisible();
    });

    test('should clear all user data on logout', async () => {
      await testHelpers.login();

      // Create some test data
      await element(by.id('assignments-tab')).tap();
      await testHelpers.createTestTicket();

      // Logout
      await testHelpers.logout();

      // Login again and verify data is cleared (if not synced)
      await testHelpers.login();
      await element(by.id('assignments-tab')).tap();

      // Should not see the test ticket in offline mode
      await expect(element(by.text('TEST123'))).not.toExist();
    });
  });

  describe('Password Reset', () => {
    test('should display forgot password option', async () => {
      await element(by.id('forgot-password-link')).tap();

      await expect(element(by.id('reset-password-screen'))).toBeVisible();
      await expect(element(by.id('reset-email-input'))).toBeVisible();
      await expect(element(by.id('send-reset-button'))).toBeVisible();
    });

    test('should send password reset email', async () => {
      await element(by.id('forgot-password-link')).tap();
      await element(by.id('reset-email-input')).typeText('test@gseat.com');
      await element(by.id('send-reset-button')).tap();

      await expect(element(by.text('Reset email sent'))).toBeVisible();
    });
  });

  describe('Session Management', () => {
    test('should handle expired session gracefully', async () => {
      await testHelpers.login();

      // Simulate session expiry (this would be handled by Firebase Auth)
      await device.sendUserNotification({
        trigger: {type: 'push'},
        title: 'Session Expired',
        body: 'Please log in again',
      });

      // Should redirect to login
      await waitFor(element(by.id('login-screen')))
        .toBeVisible()
        .withTimeout(5000);
    });

    test('should maintain session across app backgrounding', async () => {
      await testHelpers.login();

      // Send app to background
      await device.sendToHome();
      await device.launchApp({newInstance: false});

      // Should remain logged in
      await expect(element(by.id('home-screen'))).toBeVisible();
    });
  });
});
