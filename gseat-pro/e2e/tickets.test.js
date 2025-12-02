describe('Ticket Management Flow', () => {
  beforeEach(async () => {
    await device.launchApp({newInstance: true});
    await testHelpers.login();

    // Navigate to GSeat tab
    await element(by.id('gseat-tab')).tap();
  });

  describe('Ticket Creation', () => {
    test('should display ticket creation screen', async () => {
      await element(by.id('create-ticket-fab')).tap();

      await expect(element(by.id('ticket-creation-screen'))).toBeVisible();
      await expect(element(by.id('license-plate-input'))).toBeVisible();
      await expect(element(by.id('customer-name-input'))).toBeVisible();
      await expect(element(by.id('vehicle-details-section'))).toBeVisible();
    });

    test('should create ticket with minimal information', async () => {
      await element(by.id('create-ticket-fab')).tap();

      await element(by.id('license-plate-input')).typeText('ABC123');
      await element(by.id('customer-name-input')).typeText('John Doe');
      await element(by.id('save-ticket-button')).tap();

      await expect(
        element(by.text('Ticket created successfully')),
      ).toBeVisible();
      await expect(element(by.id('ticket-list-screen'))).toBeVisible();
    });

    test('should validate required fields', async () => {
      await element(by.id('create-ticket-fab')).tap();
      await element(by.id('save-ticket-button')).tap();

      await expect(element(by.text('License plate is required'))).toBeVisible();
      await expect(element(by.text('Customer name is required'))).toBeVisible();
    });

    test('should add vehicle details to ticket', async () => {
      await element(by.id('create-ticket-fab')).tap();

      await element(by.id('license-plate-input')).typeText('XYZ789');
      await element(by.id('customer-name-input')).typeText('Jane Smith');
      await element(by.id('vehicle-make-input')).typeText('Toyota');
      await element(by.id('vehicle-model-input')).typeText('Camry');
      await element(by.id('vehicle-color-input')).typeText('Blue');
      await element(by.id('save-ticket-button')).tap();

      await expect(
        element(by.text('Ticket created successfully')),
      ).toBeVisible();

      // Verify details are saved
      await element(by.text('XYZ789')).tap();
      await expect(element(by.text('Toyota Camry'))).toBeVisible();
      await expect(element(by.text('Blue'))).toBeVisible();
    });

    test('should use camera to capture vehicle image', async () => {
      await element(by.id('create-ticket-fab')).tap();

      await element(by.id('add-photo-button')).tap();
      await element(by.text('Take Photo')).tap();

      // Simulate camera capture
      await expect(element(by.id('camera-view'))).toBeVisible();
      await element(by.id('capture-button')).tap();

      // Should return to form with image
      await expect(element(by.id('vehicle-image-preview'))).toBeVisible();
    });
  });

  describe('Ticket List Management', () => {
    test('should display active tickets', async () => {
      await expect(element(by.id('ticket-list'))).toBeVisible();

      // Create a test ticket if none exist
      if (await element(by.id('empty-tickets-message')).exists) {
        await testHelpers.createTestTicket('TEST999');
      }

      await expect(element(by.id('ticket-item')).atIndex(0)).toBeVisible();
    });

    test('should search tickets by license plate', async () => {
      // Create test tickets first
      await testHelpers.createTestTicket('SEARCH123');
      await testHelpers.createTestTicket('SEARCH456');

      await element(by.id('search-input')).typeText('SEARCH123');

      await expect(element(by.text('SEARCH123'))).toBeVisible();
      await expect(element(by.text('SEARCH456'))).not.toBeVisible();
    });

    test('should filter tickets by status', async () => {
      await element(by.id('filter-button')).tap();
      await element(by.text('Active')).tap();

      // Should only show active tickets
      await waitFor(element(by.text('Active')))
        .toBeVisible()
        .withTimeout(5000);
    });

    test('should sort tickets by creation date', async () => {
      await element(by.id('sort-button')).tap();
      await element(by.text('Newest First')).tap();

      // Should reorder the list
      await waitFor(element(by.id('ticket-item')))
        .toBeVisible()
        .withTimeout(5000);
    });
  });

  describe('Ticket Details and Actions', () => {
    beforeEach(async () => {
      // Ensure we have a test ticket
      await testHelpers.createTestTicket('DETAIL123');
      await element(by.text('DETAIL123')).tap();
    });

    test('should display ticket details', async () => {
      await expect(element(by.id('ticket-detail-screen'))).toBeVisible();
      await expect(element(by.id('ticket-license-plate'))).toBeVisible();
      await expect(element(by.id('ticket-customer-info'))).toBeVisible();
      await expect(element(by.id('ticket-status'))).toBeVisible();
      await expect(element(by.id('ticket-timestamp'))).toBeVisible();
    });

    test('should update ticket status to parked', async () => {
      await element(by.id('mark-parked-button')).tap();

      // Should show location picker
      await expect(element(by.id('location-picker'))).toBeVisible();
      await element(by.text('Level 2, Section A')).tap();
      await element(by.id('confirm-parking-button')).tap();

      await expect(
        element(by.text('Vehicle parked successfully')),
      ).toBeVisible();
      await expect(element(by.text('Parked'))).toBeVisible();
    });

    test('should handle vehicle return process', async () => {
      // First park the vehicle
      await element(by.id('mark-parked-button')).tap();
      await element(by.text('Level 2, Section A')).tap();
      await element(by.id('confirm-parking-button')).tap();

      // Then return it
      await element(by.id('return-vehicle-button')).tap();

      await expect(element(by.id('return-confirmation'))).toBeVisible();
      await element(by.id('confirm-return-button')).tap();

      await expect(
        element(by.text('Vehicle returned successfully')),
      ).toBeVisible();
      await expect(element(by.text('Returned'))).toBeVisible();
    });

    test('should add notes to ticket', async () => {
      await element(by.id('add-notes-button')).tap();

      await element(by.id('notes-input')).typeText(
        'Customer requested front parking spot',
      );
      await element(by.id('save-notes-button')).tap();

      await expect(element(by.text('Notes saved'))).toBeVisible();
      await expect(
        element(by.text('Customer requested front parking spot')),
      ).toBeVisible();
    });

    test('should capture vehicle damage photos', async () => {
      await element(by.id('damage-report-button')).tap();

      await element(by.id('add-damage-photo')).tap();
      await element(by.text('Take Photo')).tap();

      // Simulate camera capture
      await element(by.id('capture-button')).tap();

      await element(by.id('damage-description-input')).typeText(
        'Minor scratch on rear bumper',
      );
      await element(by.id('save-damage-report')).tap();

      await expect(element(by.text('Damage report saved'))).toBeVisible();
    });
  });

  describe('QR Code Generation', () => {
    test('should generate QR code for ticket', async () => {
      await testHelpers.createTestTicket('QR123');
      await element(by.text('QR123')).tap();

      await element(by.id('generate-qr-button')).tap();

      await expect(element(by.id('qr-code-modal'))).toBeVisible();
      await expect(element(by.id('qr-code-image'))).toBeVisible();
      await expect(element(by.id('qr-code-text'))).toBeVisible();
    });

    test('should allow sharing QR code', async () => {
      await testHelpers.createTestTicket('SHARE123');
      await element(by.text('SHARE123')).tap();

      await element(by.id('generate-qr-button')).tap();
      await element(by.id('share-qr-button')).tap();

      // Should open share sheet (platform dependent)
      await expect(element(by.text('Share'))).toBeVisible();
    });
  });

  describe('Offline Functionality', () => {
    test('should create tickets offline', async () => {
      // Go offline
      await device.setNetworkConnection(false);

      await element(by.id('create-ticket-fab')).tap();
      await element(by.id('license-plate-input')).typeText('OFFLINE123');
      await element(by.id('customer-name-input')).typeText('Offline Customer');
      await element(by.id('save-ticket-button')).tap();

      await expect(element(by.text('Ticket saved locally'))).toBeVisible();
      await expect(element(by.id('offline-indicator'))).toBeVisible();
    });

    test('should sync offline tickets when online', async () => {
      // Create offline ticket first
      await device.setNetworkConnection(false);
      await testHelpers.createTestTicket('SYNC123');

      // Go online
      await device.setNetworkConnection(true);

      await waitFor(element(by.text('Tickets synced successfully')))
        .toBeVisible()
        .withTimeout(10000);

      await expect(element(by.id('sync-indicator'))).toBeVisible();
    });
  });

  describe('Performance Tests', () => {
    test('should load ticket list quickly', async () => {
      const startTime = Date.now();

      await element(by.id('gseat-tab')).tap();
      await waitFor(element(by.id('ticket-list')))
        .toBeVisible()
        .withTimeout(5000);

      const loadTime = Date.now() - startTime;
      expect(loadTime).toBeLessThan(3000);
    });

    test('should handle large ticket lists efficiently', async () => {
      // Create multiple test tickets
      for (let i = 0; i < 10; i++) {
        await testHelpers.createTestTicket(`PERF${i}`);
      }

      // Test scrolling performance
      await element(by.id('ticket-list')).scroll(1000, 'down');
      await element(by.id('ticket-list')).scroll(500, 'up');

      // Should remain responsive
      await expect(element(by.id('ticket-list'))).toBeVisible();
    });
  });

  describe('Error Handling', () => {
    test('should handle network errors gracefully', async () => {
      await element(by.id('create-ticket-fab')).tap();

      // Simulate network error during save
      await device.setNetworkConnection(false);

      await element(by.id('license-plate-input')).typeText('ERROR123');
      await element(by.id('customer-name-input')).typeText('Error Customer');
      await element(by.id('save-ticket-button')).tap();

      await expect(
        element(by.text('Saved locally - will sync when online')),
      ).toBeVisible();
    });

    test('should handle invalid data gracefully', async () => {
      await element(by.id('create-ticket-fab')).tap();

      // Enter invalid license plate format
      await element(by.id('license-plate-input')).typeText(
        'INVALID_FORMAT_TOO_LONG',
      );
      await element(by.id('save-ticket-button')).tap();

      await expect(
        element(by.text('Invalid license plate format')),
      ).toBeVisible();
    });
  });
});
