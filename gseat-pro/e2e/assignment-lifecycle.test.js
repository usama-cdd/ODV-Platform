/**
 * GSEAT Pro Assignment Lifecycle E2E Tests
 * Tests complete flow: publish → accept → check-in → ticket → check-out → approve
 *
 * Run with: npm run test:e2e:android
 */

describe('Assignment Lifecycle (Complete Flow)', () => {
  let testAssignmentId;
  let testValetId;
  let testClientId;
  let testLocationId;

  beforeAll(async () => {
    // Launch app in headless emulator
    await device.launchApp({
      newInstance: true,
      permissions: {
        location: 'always',
        camera: 'YES',
        photos: 'YES',
      },
    });

    // Login as test valet
    await element(by.id('email-input')).typeText('testval et@odv.com');
    await element(by.id('password-input')).typeText('testpass123');
    await element(by.id('login-button')).tap();

    // Wait for home screen
    await waitFor(element(by.id('home-screen')))
      .toBeVisible()
      .withTimeout(10000);
  });

  afterAll(async () => {
    // Cleanup test data if needed
  });

  describe('1. Assignment Discovery & Acceptance', () => {
    it('should navigate to assignments screen', async () => {
      await element(by.id('assignments-tab')).tap();
      await expect(element(by.id('assignments-screen'))).toBeVisible();
    });

    it('should show open assignments tab', async () => {
      await element(by.id('assignments-tab-open')).tap();
      await expect(element(by.id('open-assignments-list'))).toBeVisible();
    });

    it('should display available published assignments', async () => {
      // Wait for assignments to load
      await waitFor(element(by.id('assignment-item-0')))
        .toBeVisible()
        .withTimeout(5000);

      // Verify assignment has required fields
      await expect(element(by.id('assignment-client-name'))).toBeVisible();
      await expect(element(by.id('assignment-location'))).toBeVisible();
      await expect(element(by.id('assignment-rate'))).toBeVisible();
    });

    it('should accept an open assignment', async () => {
      // Tap first available assignment
      await element(by.id('assignment-item-0')).tap();

      // Tap accept button
      await element(by.id('accept-assignment-button')).tap();

      // Verify success message
      await waitFor(element(by.text('Assignment Accepted')))
        .toBeVisible()
        .withTimeout(3000);

      await element(by.text('OK')).tap();

      // Verify assignment moved to "My Shifts"
      await element(by.id('assignments-tab-mine')).tap();
      await expect(element(by.id('my-assignments-list'))).toBeVisible();
      await expect(element(by.id('assignment-item-0'))).toBeVisible();
    });
  });

  describe('2. Check-In Flow', () => {
    it('should navigate to assignment workflow', async () => {
      await element(by.id('assignment-item-0')).tap();
      await expect(element(by.id('assignment-workflow-screen'))).toBeVisible();
    });

    it('should show assignment details', async () => {
      await expect(element(by.id('assignment-client-name'))).toBeVisible();
      await expect(element(by.id('assignment-location'))).toBeVisible();
      await expect(element(by.id('assignment-status'))).toHaveText('ACCEPTED');
    });

    it('should check in to assignment', async () => {
      // Mock location if needed (geofence validation)
      await device.setLocation(36.1129, -115.1765); // Bellagio coords

      await element(by.id('check-in-button')).tap();

      // Wait for check-in confirmation
      await waitFor(element(by.text('Checked In')))
        .toBeVisible()
        .withTimeout(3000);

      await element(by.text('OK')).tap();

      // Verify status updated
      await expect(element(by.id('assignment-status'))).toHaveText('IN PROGRESS');

      // Verify timer started
      await expect(element(by.id('assignment-timer'))).toBeVisible();
    });
  });

  describe('3. Ticketing Flow', () => {
    it('should navigate to ticketing screen', async () => {
      await element(by.id('create-ticket-button')).tap();
      await expect(element(by.id('ticketing-screen'))).toBeVisible();
    });

    it('should capture vehicle photo', async () => {
      await element(by.id('camera-button')).tap();

      // Wait for camera to initialize
      await waitFor(element(by.id('camera-view')))
        .toBeVisible()
        .withTimeout(2000);

      // Take photo
      await element(by.id('capture-button')).tap();

      // Verify photo captured
      await expect(element(by.id('photo-preview'))).toBeVisible();
    });

    it('should process license plate with AI', async () => {
      await element(by.id('process-image-button')).tap();

      // Wait for AI processing
      await waitFor(element(by.id('license-plate-input')))
        .toHaveText(/.+/)
        .withTimeout(10000);

      // Verify AI extracted data
      await expect(element(by.id('vehicle-make-input'))).toHaveText(/.+/);
      await expect(element(by.id('vehicle-model-input'))).toHaveText(/.+/);
      await expect(element(by.id('vehicle-color-input'))).toHaveText(/.+/);
    });

    it('should create ticket with vehicle details', async () => {
      // Fill in any missing fields
      await element(by.id('customer-name-input')).typeText('John Smith');

      // Select parking location
      await element(by.id('parking-location-button')).tap();
      await element(by.text('Level 2 - Row A')).tap();

      // Create ticket
      await element(by.id('create-ticket-button')).tap();

      // Verify ticket created
      await waitFor(element(by.text('Ticket Created')))
        .toBeVisible()
        .withTimeout(3000);

      await element(by.text('OK')).tap();

      // Verify returned to assignment screen
      await expect(element(by.id('assignment-workflow-screen'))).toBeVisible();
    });

    it('should display ticket count in assignment', async () => {
      await expect(element(by.id('tickets-count'))).toHaveText('1 ticket');
    });
  });

  describe('4. Check-Out Flow', () => {
    it('should complete shift with check-out', async () => {
      await element(by.id('complete-shift-button')).tap();

      // Confirm completion
      await waitFor(element(by.text('Complete Shift?')))
        .toBeVisible()
        .withTimeout(2000);

      await element(by.text('Complete')).tap();

      // Wait for completion confirmation
      await waitFor(element(by.text('Shift Completed')))
        .toBeVisible()
        .withTimeout(3000);

      await element(by.text('OK')).tap();

      // Verify status updated
      await expect(element(by.id('assignment-status'))).toHaveText('COMPLETED');
    });

    it('should show submit for approval option', async () => {
      await expect(element(by.id('approve-assignment-button'))).toBeVisible();
    });

    it('should add shift notes', async () => {
      await element(by.id('add-notes-button')).tap();

      await element(by.id('notes-input')).typeText('Great shift! 15 vehicles parked. No incidents.');

      await element(by.id('save-notes-button')).tap();

      await expect(element(by.id('notes-preview'))).toHaveText('Great shift!');
    });

    it('should submit for approval', async () => {
      await element(by.id('approve-assignment-button')).tap();

      // Wait for submission confirmation
      await waitFor(element(by.text('Assignment Approved')))
        .toBeVisible()
        .withTimeout(3000);

      await element(by.text('OK')).tap();

      // Verify status updated
      await expect(element(by.id('assignment-status'))).toHaveText('APPROVED');
    });
  });

  describe('5. Real Rap Radio Integration', () => {
    it('should access voice PTT during active assignment', async () => {
      // Navigate back to assignment screen
      await element(by.id('back-button')).tap();
      await element(by.id('assignments-tab-mine')).tap();
      await element(by.id('assignment-item-0')).tap();

      // Open Real Rap Radio
      await element(by.id('ptt-button')).longPress(2000);

      // Verify PTT active
      await expect(element(by.id('ptt-active-indicator'))).toBeVisible();
    });

    it('should show assignment context in voice interface', async () => {
      await element(by.id('voice-menu-button')).tap();

      // Verify assignment info displayed
      await expect(element(by.id('active-assignment-banner'))).toBeVisible();
      await expect(element(by.id('assignment-client-name'))).toBeVisible();
    });
  });

  describe('6. Assignment History & Verification', () => {
    it('should display completed assignment in history', async () => {
      await element(by.id('back-button')).tap();
      await element(by.id('assignments-tab')).tap();
      await element(by.id('assignments-tab-history')).tap();

      await expect(element(by.id('completed-assignment-0'))).toBeVisible();
    });

    it('should show assignment earnings', async () => {
      await element(by.id('completed-assignment-0')).tap();

      await expect(element(by.id('assignment-earnings'))).toBeVisible();
      await expect(element(by.id('tickets-issued'))).toHaveText('1');
    });

    it('should verify assignment added to payout queue', async () => {
      await element(by.id('wallet-tab')).tap();

      await expect(element(by.id('pending-payouts'))).toBeVisible();
      await expect(element(by.id('payout-item-0'))).toBeVisible();
    });
  });

  describe('7. Geofencing & Location Validation', () => {
    it('should prevent check-in when outside geofence', async () => {
      // Accept another assignment
      await element(by.id('assignments-tab')).tap();
      await element(by.id('assignments-tab-open')).tap();
      await element(by.id('assignment-item-0')).tap();
      await element(by.id('accept-assignment-button')).tap();
      await element(by.text('OK')).tap();

      // Set location outside geofence
      await device.setLocation(36.2000, -115.2000); // Far from location

      // Try to check in
      await element(by.id('assignments-tab-mine')).tap();
      await element(by.id('assignment-item-0')).tap();
      await element(by.id('check-in-button')).tap();

      // Verify geofence error
      await waitFor(element(by.text(/outside.*location/i)))
        .toBeVisible()
        .withTimeout(3000);

      await element(by.text('OK')).tap();
    });

    it('should allow check-in when inside geofence', async () => {
      // Set location inside geofence
      await device.setLocation(36.1129, -115.1765); // Correct location

      await element(by.id('check-in-button')).tap();

      await waitFor(element(by.text('Checked In')))
        .toBeVisible()
        .withTimeout(3000);

      await element(by.text('OK')).tap();
    });
  });

  describe('8. Offline Sync & Queue', () => {
    it('should queue actions when offline', async () => {
      // Disable network
      await device.setURLBlacklist(['*']);

      // Try to create ticket
      await element(by.id('create-ticket-button')).tap();
      await element(by.id('camera-button')).tap();
      await element(by.id('capture-button')).tap();
      await element(by.id('license-plate-input')).typeText('TEST123');
      await element(by.id('vehicle-make-input')).typeText('Toyota');
      await element(by.id('vehicle-model-input')).typeText('Camry');
      await element(by.id('customer-name-input')).typeText('Jane Doe');
      await element(by.id('create-ticket-button')).tap();

      // Verify queued notification
      await expect(element(by.text(/queued.*sync/i))).toBeVisible();
    });

    it('should sync queued actions when online', async () => {
      // Re-enable network
      await device.setURLBlacklist([]);

      // Wait for auto-sync
      await waitFor(element(by.id('sync-complete-indicator')))
        .toBeVisible()
        .withTimeout(10000);

      // Verify ticket created
      await expect(element(by.id('tickets-count'))).toHaveText('2 tickets');
    });
  });

  describe('9. Error Handling & Edge Cases', () => {
    it('should handle assignment conflicts gracefully', async () => {
      // Try to accept assignment already accepted by another valet
      await element(by.id('back-button')).multiTap(2);
      await element(by.id('assignments-tab-open')).tap();

      // Mock scenario where assignment gets taken before acceptance
      // This would need backend seed data
      // await element(by.id('assignment-item-0')).tap();
      // await element(by.id('accept-assignment-button')).tap();
      // await expect(element(by.text(/already.*assigned/i))).toBeVisible();
    });

    it('should validate ticket data before submission', async () => {
      await element(by.id('assignments-tab-mine')).tap();
      await element(by.id('assignment-item-0')).tap();
      await element(by.id('create-ticket-button')).tap();

      // Try to create ticket without required fields
      await element(by.id('create-ticket-button')).tap();

      // Verify validation errors
      await expect(element(by.text(/required/i))).toBeVisible();
    });
  });

  describe('10. Performance & Load Testing', () => {
    it('should handle rapid assignment status changes', async () => {
      // This tests real-time subscription performance
      const startTime = Date.now();

      // Trigger multiple status updates rapidly
      await element(by.id('check-out-button')).tap();
      await element(by.text('Complete')).tap();

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Verify update completed in reasonable time
      expect(duration).toBeLessThan(2000);
    });

    it('should load large ticket lists efficiently', async () => {
      await element(by.id('tickets-tab')).tap();

      const startTime = Date.now();
      await waitFor(element(by.id('tickets-list')))
        .toBeVisible()
        .withTimeout(3000);
      const endTime = Date.now();

      expect(endTime - startTime).toBeLessThan(3000);
    });
  });
});
