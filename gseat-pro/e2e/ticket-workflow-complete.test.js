/**
 * COMPREHENSIVE TICKET WORKFLOW E2E TESTS
 * Tests the complete ticket lifecycle from creation to completion
 * Covers: State machine, role-based access, performance metrics, payments
 */

import { testHelpers } from './helpers/testHelpers';
import { expect } from 'detox';

describe('Complete Ticket Workflow E2E', () => {
  let testTicketId;
  let testAssignmentId;
  let valetUser;

  beforeAll(async () => {
    await device.launchApp({ newInstance: true });
    valetUser = await testHelpers.loginAsValet();
    testAssignmentId = await testHelpers.ensureActiveAssignment();
  });

  afterEach(async () => {
    // Clean up test tickets
    if (testTicketId) {
      await testHelpers.cleanupTicket(testTicketId);
    }
  });

  // ========================================
  // STATE MACHINE WORKFLOW TESTS
  // ========================================

  describe('Complete State Machine: intake → delivered', () => {
    test('should complete full ticket lifecycle', async () => {
      // STAGE 1: Create Ticket (intake status)
      console.log('🎫 STAGE 1: Creating ticket (intake)');
      await element(by.id('gseat-tab')).tap();
      await element(by.id('create-ticket-fab')).tap();

      await element(by.id('license-plate-input')).typeText('E2E001');
      await element(by.id('customer-phone-input')).typeText('5551234567');
      await element(by.id('vehicle-make-input')).typeText('Tesla');
      await element(by.id('vehicle-model-input')).typeText('Model 3');
      await element(by.id('vehicle-color-input')).typeText('White');

      await element(by.id('save-ticket-button')).tap();

      await waitFor(element(by.text('Ticket created successfully')))
        .toBeVisible()
        .withTimeout(5000);

      // Verify initial status
      await element(by.text('E2E001')).tap();
      await expect(element(by.text('Status: created'))).toBeVisible();

      // Store ticket ID for cleanup
      const ticketId = await testHelpers.getLatestTicketId();
      testTicketId = ticketId;

      // STAGE 2: Mark as Parked
      console.log('🅿️ STAGE 2: Marking as parked');
      await element(by.id('parking-location-button')).tap();
      await element(by.id('zone-input')).typeText('Level 2');
      await element(by.id('spot-input')).typeText('A-15');
      await element(by.id('confirm-parking-button')).tap();

      await waitFor(element(by.text('Vehicle parked successfully')))
        .toBeVisible()
        .withTimeout(5000);

      await expect(element(by.text('Status: parked'))).toBeVisible();
      await expect(element(by.text('Level 2, A-15'))).toBeVisible();

      // Verify parker role was recorded
      const parkerRole = await testHelpers.getTicketRole(ticketId, 'parker');
      expect(parkerRole.user_id).toBe(valetUser.id);

      // STAGE 3: Customer Requests Vehicle (requested status)
      console.log('🔔 STAGE 3: Customer requests vehicle');
      // Simulate customer requesting vehicle (would be from guest app)
      await testHelpers.simulateCustomerRequest(ticketId);

      // Refresh ticket detail screen
      await element(by.id('back-button')).tap();
      await element(by.text('E2E001')).tap();

      await expect(element(by.text('Status: requested'))).toBeVisible();
      await expect(element(by.id('pull-vehicle-button'))).toBeVisible();

      // STAGE 4: Valet Pulls Vehicle (pull status)
      console.log('🚗 STAGE 4: Valet retrieves vehicle');
      await element(by.id('pull-vehicle-button')).tap();
      await element(by.id('confirm-pull-button')).tap();

      await waitFor(element(by.text('Retrieving vehicle')))
        .toBeVisible()
        .withTimeout(5000);

      await expect(element(by.text('Status: pull'))).toBeVisible();

      // Verify retriever role was recorded
      const retrieverRole = await testHelpers.getTicketRole(
        ticketId,
        'retriever',
      );
      expect(retrieverRole.user_id).toBe(valetUser.id);

      // STAGE 5: Vehicle Ready (ready status)
      console.log('✅ STAGE 5: Vehicle ready for customer');
      await element(by.id('mark-ready-button')).tap();
      await element(by.id('confirm-ready-button')).tap();

      await waitFor(element(by.text('Vehicle ready for pickup')))
        .toBeVisible()
        .withTimeout(5000);

      await expect(element(by.text('Status: ready'))).toBeVisible();

      // Verify customer was notified (SMS sent)
      const smsLog = await testHelpers.getSMSLog(ticketId);
      expect(smsLog).toContain('vehicle is ready');

      // STAGE 6: Deliver to Customer (delivered status)
      console.log('🎉 STAGE 6: Delivering to customer');
      await element(by.id('deliver-button')).tap();

      // Process payment
      await element(by.id('payment-amount-input')).typeText('25.00');
      await element(by.id('tip-amount-input')).typeText('5.00');
      await element(by.id('payment-method-picker')).tap();
      await element(by.text('Cash')).tap();
      await element(by.id('confirm-delivery-button')).tap();

      await waitFor(element(by.text('Vehicle delivered successfully')))
        .toBeVisible()
        .withTimeout(5000);

      await expect(element(by.text('Status: delivered'))).toBeVisible();

      // Verify deliverer role was recorded
      const delivererRole = await testHelpers.getTicketRole(
        ticketId,
        'deliverer',
      );
      expect(delivererRole.user_id).toBe(valetUser.id);

      // Verify performance metrics were calculated
      const metrics = await testHelpers.getTicketMetrics(ticketId);
      expect(metrics.retrieval_speed_seconds).toBeGreaterThan(0);
      expect(metrics.service_time_seconds).toBeGreaterThan(0);
      expect(metrics.handoff_time_seconds).toBeGreaterThan(0);

      console.log('✅ Full workflow completed successfully!');
      console.log('📊 Performance Metrics:', metrics);
    });

    test('should enforce valid state transitions', async () => {
      // Create ticket (intake status)
      const ticketId = await testHelpers.createTestTicket('TRANSITION001', {
        status: 'created',
      });
      testTicketId = ticketId;

      await element(by.text('TRANSITION001')).tap();

      // Try to mark as ready without parking first (should fail)
      await element(by.id('more-actions-button')).tap();
      await element(by.text('Mark Ready')).tap();

      await expect(
        element(by.text('Vehicle must be parked before it can be marked ready')),
      ).toBeVisible();

      // Try to deliver without marking ready first (should fail)
      await element(by.id('more-actions-button')).tap();
      await element(by.text('Deliver Vehicle')).tap();

      await expect(
        element(
          by.text('Vehicle must be ready before it can be delivered'),
        ),
      ).toBeVisible();
    });

    test('should prevent invalid backward transitions', async () => {
      // Create ticket and advance to parked status
      const ticketId = await testHelpers.createTestTicket('BACKWARD001');
      testTicketId = ticketId;

      await testHelpers.advanceTicketToStatus(ticketId, 'parked');

      await element(by.text('BACKWARD001')).tap();

      // Try to go back to created status (should fail)
      await element(by.id('more-actions-button')).tap();

      // Should not have option to revert to created
      await expect(element(by.text('Mark as Created'))).not.toBeVisible();
    });
  });

  // ========================================
  // ROLE-BASED ACCESS CONTROL TESTS
  // ========================================

  describe('Role-Based Permission Enforcement', () => {
    test('valet can only see assigned location tickets', async () => {
      // Create tickets at different locations
      const assignedTicketId = await testHelpers.createTestTicket('ASSIGNED001', {
        assignmentId: testAssignmentId,
      });

      const unassignedTicketId = await testHelpers.createTestTicket('UNASSIGNED001', {
        assignmentId: 'different-assignment-id',
      });

      // Navigate to ticket list
      await element(by.id('gseat-tab')).tap();

      // Should see assigned ticket
      await expect(element(by.text('ASSIGNED001'))).toBeVisible();

      // Should NOT see unassigned ticket
      await expect(element(by.text('UNASSIGNED001'))).not.toExist();

      // Cleanup
      await testHelpers.cleanupTicket(assignedTicketId);
      await testHelpers.cleanupTicket(unassignedTicketId);
    });

    test('only retriever can mark vehicle ready', async () => {
      const ticketId = await testHelpers.createTestTicket('RETRIEVER001');
      testTicketId = ticketId;

      // Advance to pull status with different valet
      await testHelpers.advanceTicketToStatus(ticketId, 'pull', {
        retrieverId: 'different-valet-id',
      });

      await element(by.text('RETRIEVER001')).tap();

      // Try to mark ready (should fail - wrong valet)
      await element(by.id('mark-ready-button')).tap();

      await expect(
        element(
          by.text('Only the valet who pulled the vehicle can mark it ready'),
        ),
      ).toBeVisible();
    });

    test('KOT user can see all tickets', async () => {
      // Login as KOT user
      await testHelpers.logout();
      await testHelpers.loginAsKOT();

      // Navigate to ticket list
      await element(by.id('gseat-tab')).tap();

      // Should see tickets from all locations
      const ticketCount = await element(by.id('ticket-item')).getAttributes();
      expect(ticketCount.elements.length).toBeGreaterThan(0);

      // Cleanup
      await testHelpers.logout();
      await testHelpers.loginAsValet();
    });
  });

  // ========================================
  // PERFORMANCE METRICS TESTS
  // ========================================

  describe('Performance Metrics Tracking', () => {
    test('should calculate retrieval speed (Speed Demon metric)', async () => {
      const ticketId = await testHelpers.createTestTicket('SPEED001');
      testTicketId = ticketId;

      // Complete workflow with timing
      const startTime = Date.now();

      await testHelpers.advanceTicketToStatus(ticketId, 'parked');
      await testHelpers.advanceTicketToStatus(ticketId, 'requested');

      const requestTime = Date.now();

      await testHelpers.advanceTicketToStatus(ticketId, 'pull');
      await testHelpers.advanceTicketToStatus(ticketId, 'ready');

      const readyTime = Date.now();

      // Calculate expected retrieval speed
      const expectedRetrievalSeconds = Math.floor((readyTime - requestTime) / 1000);

      // Verify metric was recorded
      const metrics = await testHelpers.getTicketMetrics(ticketId);

      expect(metrics.retrieval_speed_seconds).toBeDefined();
      expect(metrics.retrieval_speed_seconds).toBeCloseTo(
        expectedRetrievalSeconds,
        1, // Allow 1 second tolerance
      );

      console.log(`🏎️ Retrieval speed: ${metrics.retrieval_speed_seconds}s`);
    });

    test('should calculate full service time', async () => {
      const ticketId = await testHelpers.createTestTicket('SERVICE001');
      testTicketId = ticketId;

      const startTime = Date.now();

      // Complete full workflow
      await testHelpers.advanceTicketToStatus(ticketId, 'parked');
      const parkTime = Date.now();

      await testHelpers.completeTicketWorkflow(ticketId);
      const deliverTime = Date.now();

      // Verify service time metric
      const metrics = await testHelpers.getTicketMetrics(ticketId);
      const expectedServiceSeconds = Math.floor((deliverTime - parkTime) / 1000);

      expect(metrics.service_time_seconds).toBeCloseTo(
        expectedServiceSeconds,
        2,
      );

      console.log(`⏱️ Total service time: ${metrics.service_time_seconds}s`);
    });

    test('should track response time (customer wait)', async () => {
      const ticketId = await testHelpers.createTestTicket('RESPONSE001');
      testTicketId = ticketId;

      await testHelpers.advanceTicketToStatus(ticketId, 'parked');
      const parkTime = Date.now();

      // Simulate customer waiting before requesting
      await testHelpers.delay(5000); // 5 seconds

      await testHelpers.advanceTicketToStatus(ticketId, 'requested');
      const requestTime = Date.now();

      const metrics = await testHelpers.getTicketMetrics(ticketId);
      const expectedResponseSeconds = Math.floor((requestTime - parkTime) / 1000);

      expect(metrics.response_time_seconds).toBeCloseTo(
        expectedResponseSeconds,
        1,
      );

      console.log(`⏳ Response time: ${metrics.response_time_seconds}s`);
    });

    test('should award Speed Demon badge for fast retrievals', async () => {
      const ticketId = await testHelpers.createTestTicket('FAST001');
      testTicketId = ticketId;

      // Complete workflow with fast retrieval (< 180 seconds)
      await testHelpers.advanceTicketToStatus(ticketId, 'parked');
      await testHelpers.advanceTicketToStatus(ticketId, 'requested');

      // Simulate very fast retrieval (2 minutes)
      await testHelpers.delay(120000); // 2 minutes

      await testHelpers.advanceTicketToStatus(ticketId, 'pull');
      await testHelpers.advanceTicketToStatus(ticketId, 'ready');

      // Check if Speed Demon badge was awarded
      const badges = await testHelpers.getUserBadges(valetUser.id);
      const speedDemonBadge = badges.find(b => b.badge_type === 'speed-demon');

      expect(speedDemonBadge).toBeDefined();
      expect(speedDemonBadge.status).toBe('active');

      console.log('🏆 Speed Demon badge awarded!');
    });
  });

  // ========================================
  // AI VEHICLE DETECTION TESTS
  // ========================================

  describe('AI Vehicle Detection', () => {
    test('should detect vehicle details from photo', async () => {
      await element(by.id('create-ticket-fab')).tap();

      // Take vehicle photo
      await element(by.id('scan-vehicle-button')).tap();

      // Mock camera capture with test image
      await testHelpers.mockCameraCapture('tesla-model3.jpg');

      // Wait for AI processing
      await waitFor(element(by.text('Photo analyzed')))
        .toBeVisible()
        .withTimeout(10000);

      // Verify fields were auto-filled
      await expect(element(by.id('vehicle-make-input'))).toHaveText('Tesla');
      await expect(element(by.id('vehicle-model-input'))).toHaveText('Model 3');
      await expect(element(by.id('vehicle-color-input'))).toHaveText('White');

      console.log('🤖 AI vehicle detection successful!');
    });

    test('should detect license plate from photo', async () => {
      await element(by.id('create-ticket-fab')).tap();
      await element(by.id('scan-vehicle-button')).tap();

      // Mock camera with image containing license plate
      await testHelpers.mockCameraCapture('vehicle-with-plate.jpg');

      await waitFor(element(by.text('Photo analyzed')))
        .toBeVisible()
        .withTimeout(10000);

      // Verify license plate was detected
      const plateValue = await element(by.id('license-plate-input')).getAttributes();
      expect(plateValue.text).toMatch(/^[A-Z0-9]{5,8}$/);

      console.log(`📋 License plate detected: ${plateValue.text}`);
    });

    test('should allow manual entry if AI detection fails', async () => {
      await element(by.id('create-ticket-fab')).tap();
      await element(by.id('scan-vehicle-button')).tap();

      // Mock camera with poor quality image
      await testHelpers.mockCameraCapture('blurry-vehicle.jpg');

      await waitFor(element(by.text('Could not detect vehicle details')))
        .toBeVisible()
        .withTimeout(10000);

      // Fields should be empty for manual entry
      await expect(element(by.id('vehicle-make-input'))).toHaveText('');
      await expect(element(by.id('vehicle-model-input'))).toHaveText('');

      // User can manually enter
      await element(by.id('vehicle-make-input')).typeText('Honda');
      await element(by.id('vehicle-model-input')).typeText('Civic');

      await element(by.id('save-ticket-button')).tap();

      await expect(
        element(by.text('Ticket created successfully')),
      ).toBeVisible();
    });
  });

  // ========================================
  // SMS NOTIFICATION TESTS
  // ========================================

  describe('SMS Notifications', () => {
    test('should send SMS when ticket is created (Twilio method)', async () => {
      await element(by.id('create-ticket-fab')).tap();

      await element(by.id('license-plate-input')).typeText('SMS001');
      await element(by.id('customer-phone-input')).typeText('5551234567');

      // Select Twilio SMS method
      await element(by.id('sms-method-selector')).tap();
      await element(by.text('Twilio (Professional)')).tap();

      await element(by.id('save-ticket-button')).tap();

      // Verify SMS was sent via Twilio
      const smsLog = await testHelpers.getTwilioSMSLog();
      const sentSMS = smsLog.find(s => s.to === '+15551234567');

      expect(sentSMS).toBeDefined();
      expect(sentSMS.body).toContain('Your valet ticket');
      expect(sentSMS.status).toBe('sent');

      console.log('📱 Twilio SMS sent successfully!');
    });

    test('should open native SMS app (Native method)', async () => {
      await element(by.id('create-ticket-fab')).tap();

      await element(by.id('license-plate-input')).typeText('NATIVE001');
      await element(by.id('customer-phone-input')).typeText('5559876543');

      // Select Native SMS method
      await element(by.id('sms-method-selector')).tap();
      await element(by.text('Native (Valet Phone)')).tap();

      await element(by.id('save-ticket-button')).tap();

      // Should open native SMS app
      await expect(element(by.text('Opening SMS app...'))).toBeVisible();

      // Mock SMS app interaction (platform dependent)
      await testHelpers.mockNativeSMS();

      await expect(
        element(by.text('SMS opened - please send manually')),
      ).toBeVisible();
    });

    test('should send vehicle ready notification', async () => {
      const ticketId = await testHelpers.createTestTicket('READY001', {
        customerPhone: '5551112222',
      });
      testTicketId = ticketId;

      // Complete workflow to ready status
      await testHelpers.advanceTicketToStatus(ticketId, 'ready');

      // Verify SMS notification was sent
      const smsLog = await testHelpers.getTwilioSMSLog();
      const readySMS = smsLog.find(
        s => s.to === '+15551112222' && s.body.includes('ready'),
      );

      expect(readySMS).toBeDefined();
      expect(readySMS.body).toContain('vehicle is ready');

      console.log('🔔 Ready notification sent!');
    });
  });

  // ========================================
  // PAYMENT PROCESSING TESTS
  // ========================================

  describe('Payment Processing', () => {
    test('should process cash payment', async () => {
      const ticketId = await testHelpers.createTestTicket('CASH001');
      testTicketId = ticketId;

      await testHelpers.advanceTicketToStatus(ticketId, 'ready');

      await element(by.text('CASH001')).tap();
      await element(by.id('deliver-button')).tap();

      // Enter payment details
      await element(by.id('payment-amount-input')).typeText('30.00');
      await element(by.id('tip-amount-input')).typeText('5.00');
      await element(by.id('payment-method-picker')).tap();
      await element(by.text('Cash')).tap();

      await element(by.id('confirm-delivery-button')).tap();

      await waitFor(element(by.text('Payment processed successfully')))
        .toBeVisible()
        .withTimeout(5000);

      // Verify payment was recorded
      const ticket = await testHelpers.getTicket(ticketId);
      expect(ticket.payment_status).toBe('completed');
      expect(parseFloat(ticket.price_amount)).toBe(30.00);
      expect(parseFloat(ticket.tip_amount)).toBe(5.00);
      expect(ticket.payment_method).toBe('cash');

      console.log('💵 Cash payment processed!');
    });

    test('should handle tip-only transactions', async () => {
      const ticketId = await testHelpers.createTestTicket('TIP001', {
        priceAmount: 0, // Complimentary valet
      });
      testTicketId = ticketId;

      await testHelpers.advanceTicketToStatus(ticketId, 'ready');

      await element(by.text('TIP001')).tap();
      await element(by.id('deliver-button')).tap();

      // No parking fee, just tip
      await element(by.id('payment-amount-input')).replaceText('0');
      await element(by.id('tip-amount-input')).typeText('10.00');
      await element(by.id('payment-method-picker')).tap();
      await element(by.text('Cash')).tap();

      await element(by.id('confirm-delivery-button')).tap();

      const ticket = await testHelpers.getTicket(ticketId);
      expect(parseFloat(ticket.price_amount)).toBe(0);
      expect(parseFloat(ticket.tip_amount)).toBe(10.00);

      console.log('💰 Tip-only transaction processed!');
    });

    test('should calculate performance revenue correctly', async () => {
      // Create and complete multiple tickets
      const ticketIds = [];
      for (let i = 0; i < 3; i++) {
        const tid = await testHelpers.createAndCompleteTicket({
          licensePlate: `REV00${i}`,
          priceAmount: 25.00,
          tipAmount: 5.00,
        });
        ticketIds.push(tid);
      }

      // Check valet performance stats
      const stats = await testHelpers.getValetStats(valetUser.id);

      expect(stats.total_revenue).toBeGreaterThanOrEqual(75.00); // 3 * $25
      expect(stats.total_tips).toBeGreaterThanOrEqual(15.00); // 3 * $5
      expect(stats.completed_tickets).toBeGreaterThanOrEqual(3);

      console.log('📊 Revenue stats:', stats);

      // Cleanup
      ticketIds.forEach(tid => testHelpers.cleanupTicket(tid));
    });
  });

  // ========================================
  // CUSTOMER HISTORY & RETURNING GUESTS
  // ========================================

  describe('Customer History & Vehicle Tracking', () => {
    test('should recognize returning customer by license plate', async () => {
      // Create first visit
      await testHelpers.createAndCompleteTicket({
        licensePlate: 'RETURN001',
        customerPhone: '5553334444',
        vehicleMake: 'BMW',
        vehicleModel: 'X5',
      });

      // Create second visit - should auto-fill data
      await element(by.id('create-ticket-fab')).tap();
      await element(by.id('license-plate-input')).typeText('RETURN001');
      await element(by.id('lookup-button')).tap();

      await waitFor(element(by.text('Customer found! Details auto-filled.')))
        .toBeVisible()
        .withTimeout(5000);

      // Verify fields were populated
      await expect(element(by.id('customer-phone-input'))).toHaveText(
        '5553334444',
      );
      await expect(element(by.id('vehicle-make-input'))).toHaveText('BMW');
      await expect(element(by.id('vehicle-model-input'))).toHaveText('X5');
      await expect(element(by.id('returning-guest-badge'))).toBeVisible();

      console.log('🔄 Returning customer recognized!');
    });

    test('should display vehicle history', async () => {
      const licensePlate = 'HISTORY001';

      // Create multiple visits
      for (let i = 0; i < 3; i++) {
        await testHelpers.createAndCompleteTicket({
          licensePlate,
          customerPhone: '5556667777',
        });
        await testHelpers.delay(1000); // Small delay between visits
      }

      // View vehicle history
      await element(by.id('search-input')).typeText(licensePlate);
      await element(by.text(licensePlate)).tap();
      await element(by.id('view-history-button')).tap();

      await expect(element(by.id('vehicle-history-screen'))).toBeVisible();
      await expect(element(by.text('Total visits: 3'))).toBeVisible();

      console.log('📚 Vehicle history displayed!');
    });
  });

  // ========================================
  // OFFLINE & SYNC TESTS
  // ========================================

  describe('Offline Mode & Queue Sync', () => {
    test('should queue ticket creation when offline', async () => {
      // Go offline
      await device.setNetworkConnection(false);

      await element(by.id('create-ticket-fab')).tap();
      await element(by.id('license-plate-input')).typeText('OFFLINE001');
      await element(by.id('customer-phone-input')).typeText('5558889999');
      await element(by.id('save-ticket-button')).tap();

      await expect(
        element(by.text('Ticket saved locally - will sync when online')),
      ).toBeVisible();

      await expect(element(by.id('offline-indicator'))).toBeVisible();

      // Go back online
      await device.setNetworkConnection(true);

      await waitFor(element(by.text('Tickets synced successfully')))
        .toBeVisible()
        .withTimeout(15000);

      // Verify ticket was created in database
      const tickets = await testHelpers.searchTickets('OFFLINE001');
      expect(tickets.length).toBeGreaterThan(0);

      console.log('🔄 Offline queue synced!');
    });

    test('should handle conflicts during sync', async () => {
      const ticketId = await testHelpers.createTestTicket('CONFLICT001');

      // Go offline
      await device.setNetworkConnection(false);

      // Update ticket locally
      await element(by.text('CONFLICT001')).tap();
      await element(by.id('add-notes-button')).tap();
      await element(by.id('notes-input')).typeText('Local update');
      await element(by.id('save-notes-button')).tap();

      // Simulate server update while offline
      await testHelpers.updateTicketOnServer(ticketId, {
        special_instructions: 'Server update',
      });

      // Go back online
      await device.setNetworkConnection(true);

      // Should detect conflict
      await expect(
        element(by.text('Sync conflict detected - resolving...')),
      ).toBeVisible();

      // Should merge updates
      const ticket = await testHelpers.getTicket(ticketId);
      expect(ticket.special_instructions).toContain('Server update');
      expect(ticket.metadata.notes).toContain('Local update');

      await testHelpers.cleanupTicket(ticketId);
    });
  });

  // ========================================
  // ERROR HANDLING & EDGE CASES
  // ========================================

  describe('Error Handling & Edge Cases', () => {
    test('should handle duplicate license plates gracefully', async () => {
      await testHelpers.createTestTicket('DUP001', { status: 'parked' });

      // Try to create another ticket with same plate
      await element(by.id('create-ticket-fab')).tap();
      await element(by.id('license-plate-input')).typeText('DUP001');
      await element(by.id('save-ticket-button')).tap();

      await expect(
        element(
          by.text('Vehicle DUP001 is already parked. Create anyway?'),
        ),
      ).toBeVisible();

      // Can still create (different customer might have same plate)
      await element(by.text('Create Anyway')).tap();

      await expect(
        element(by.text('Ticket created successfully')),
      ).toBeVisible();
    });

    test('should validate phone number format', async () => {
      await element(by.id('create-ticket-fab')).tap();
      await element(by.id('license-plate-input')).typeText('PHONE001');
      await element(by.id('customer-phone-input')).typeText('invalid');
      await element(by.id('save-ticket-button')).tap();

      await expect(element(by.text('Invalid phone number'))).toBeVisible();
    });

    test('should handle missing parking location gracefully', async () => {
      const ticketId = await testHelpers.createTestTicket('NOLOC001');
      testTicketId = ticketId;

      await element(by.text('NOLOC001')).tap();

      // Try to mark as parked without location
      await element(by.id('mark-parked-button')).tap();
      await element(by.id('confirm-parking-button')).tap();

      await expect(
        element(by.text('Parking location is required')),
      ).toBeVisible();
    });
  });
});
