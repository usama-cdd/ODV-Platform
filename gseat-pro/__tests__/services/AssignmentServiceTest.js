/**
 * Assignment Management Test Suite
 * Tests real-time assignment sync, accept/decline workflow, and coverage requests
 */

import {jest} from '@jest/globals';

// Mock Firestore
const mockFirestore = {
  collection: jest.fn(() => ({
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    onSnapshot: jest.fn(),
    get: jest.fn(),
    add: jest.fn(),
    doc: jest.fn(() => ({
      update: jest.fn().mockResolvedValue({}),
      get: jest.fn(),
      onSnapshot: jest.fn(),
    })),
  })),
};

jest.mock('@react-native-firebase/firestore', () => () => mockFirestore);

const mockAssignments = [
  {
    id: 'assignment-1',
    valetId: 'test-user-123',
    clientId: 'client-1',
    location: 'Lot A - Section 1',
    startTime: '2025-08-09T18:00:00Z',
    endTime: '2025-08-09T22:00:00Z',
    status: 'pending',
    priority: 'high',
    vehicleCount: 2,
    specialInstructions: 'VIP event - white gloves required',
  },
  {
    id: 'assignment-2',
    valetId: 'test-user-123',
    clientId: 'client-2',
    location: 'Downtown Garage',
    startTime: '2025-08-09T19:00:00Z',
    endTime: '2025-08-09T23:00:00Z',
    status: 'active',
    priority: 'medium',
    vehicleCount: 5,
    specialInstructions: null,
  },
];

describe('Assignment Management System', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Real-time Assignment Loading', () => {
    test('should load assignments for current user', async () => {
      const mockSnapshot = {
        docs: mockAssignments.map(assignment => ({
          id: assignment.id,
          data: () => assignment,
          exists: true,
        })),
      };

      mockFirestore.collection().get.mockResolvedValue(mockSnapshot);

      const assignmentService = require('../../services/assignmentService');
      const assignments = await assignmentService.getActiveAssignments(
        'test-user-123',
      );

      expect(assignments).toHaveLength(2);
      expect(assignments[0].id).toBe('assignment-1');
      expect(assignments[0].status).toBe('pending');
      expect(mockFirestore.collection).toHaveBeenCalledWith('assignments');
    });

    test('should filter assignments by status', async () => {
      const pendingAssignments = mockAssignments.filter(
        a => a.status === 'pending',
      );
      const mockSnapshot = {
        docs: pendingAssignments.map(assignment => ({
          id: assignment.id,
          data: () => assignment,
        })),
      };

      mockFirestore.collection().get.mockResolvedValue(mockSnapshot);

      const assignmentService = require('../../services/assignmentService');
      const assignments = await assignmentService.getAssignmentsByStatus(
        'test-user-123',
        'pending',
      );

      expect(assignments).toHaveLength(1);
      expect(assignments[0].status).toBe('pending');
    });

    test('should handle real-time updates', () => {
      const mockCallback = jest.fn();
      const assignmentService = require('../../services/assignmentService');

      // Setup real-time listener
      assignmentService.listenForAssignmentUpdates(
        'test-user-123',
        mockCallback,
      );

      // Simulate Firestore snapshot change
      const mockSnapshot = {
        docChanges: () => [
          {
            type: 'modified',
            doc: {
              id: 'assignment-1',
              data: () => ({...mockAssignments[0], status: 'accepted'}),
            },
          },
        ],
      };

      // Trigger the callback that onSnapshot would call
      const snapshotCallback =
        mockFirestore.collection().onSnapshot.mock.calls[0][0];
      snapshotCallback(mockSnapshot);

      expect(mockCallback).toHaveBeenCalledWith({
        type: 'modified',
        assignment: expect.objectContaining({
          id: 'assignment-1',
          status: 'accepted',
        }),
      });
    });
  });

  describe('Assignment Accept/Decline Workflow', () => {
    test('should accept assignment successfully', async () => {
      const assignmentService = require('../../services/assignmentService');
      const result = await assignmentService.acceptAssignment('assignment-1', {
        contractorDecision: 'accept',
        timestamp: Date.now(),
        notes: '1099 contractor accepting independently',
      });

      expect(result.success).toBe(true);
      expect(mockFirestore.collection().doc().update).toHaveBeenCalledWith({
        status: 'accepted',
        acceptedAt: expect.any(Number),
        contractorDecision: 'accept',
        notes: '1099 contractor accepting independently',
      });
    });

    test('should decline assignment with reason', async () => {
      const assignmentService = require('../../services/assignmentService');
      const result = await assignmentService.declineAssignment('assignment-1', {
        reason: 'scheduling_conflict',
        notes: 'Already committed to another client',
        suggestAlternative: true,
      });

      expect(result.success).toBe(true);
      expect(mockFirestore.collection().doc().update).toHaveBeenCalledWith({
        status: 'declined',
        declinedAt: expect.any(Number),
        declineReason: 'scheduling_conflict',
        notes: 'Already committed to another client',
        suggestAlternative: true,
      });
    });

    test('should handle 1099 contractor compliance tracking', async () => {
      const assignmentService = require('../../services/assignmentService');

      // Test independent contractor decision tracking
      const result = await assignmentService.recordContractorDecision(
        'assignment-1',
        {
          decision: 'accept',
          isIndependentDecision: true,
          timestamp: Date.now(),
          ipAddress: '192.168.1.100',
          deviceInfo: 'Android 14, GSeat Pro v3.0.0',
        },
      );

      expect(result.success).toBe(true);
      expect(mockFirestore.collection().doc().update).toHaveBeenCalledWith(
        expect.objectContaining({
          contractorDecision: expect.objectContaining({
            decision: 'accept',
            isIndependentDecision: true,
            timestamp: expect.any(Number),
          }),
        }),
      );
    });
  });

  describe('Coverage Request System', () => {
    test('should request coverage for accepted assignment', async () => {
      const assignmentService = require('../../services/assignmentService');
      const result = await assignmentService.requestCoverage('assignment-1', {
        reason: 'emergency',
        urgency: 'high',
        notes: 'Family emergency - need immediate replacement',
        suggestedReplacements: ['valet-456', 'valet-789'],
      });

      expect(result.success).toBe(true);
      expect(mockFirestore.collection).toHaveBeenCalledWith('coverageRequests');
      expect(mockFirestore.collection().add).toHaveBeenCalledWith(
        expect.objectContaining({
          assignmentId: 'assignment-1',
          reason: 'emergency',
          urgency: 'high',
          status: 'pending',
          requestedAt: expect.any(Number),
        }),
      );
    });

    test('should find available coverage valets', async () => {
      const mockAvailableValets = [
        {
          id: 'valet-456',
          name: 'John Doe',
          location: 'Lot A',
          availability: 'available',
        },
        {
          id: 'valet-789',
          name: 'Jane Smith',
          location: 'Downtown',
          availability: 'available',
        },
      ];

      const mockSnapshot = {
        docs: mockAvailableValets.map(valet => ({
          id: valet.id,
          data: () => valet,
        })),
      };

      mockFirestore.collection().get.mockResolvedValue(mockSnapshot);

      const assignmentService = require('../../services/assignmentService');
      const availableValets = await assignmentService.findAvailableCoverage(
        'assignment-1',
      );

      expect(availableValets).toHaveLength(2);
      expect(availableValets[0].availability).toBe('available');
    });
  });

  describe('Priority and Scheduling', () => {
    test('should prioritize high-priority assignments', () => {
      const assignmentService = require('../../services/assignmentService');
      const sorted =
        assignmentService.sortAssignmentsByPriority(mockAssignments);

      expect(sorted[0].priority).toBe('high');
      expect(sorted[0].id).toBe('assignment-1');
    });

    test('should detect scheduling conflicts', () => {
      const assignmentService = require('../../services/assignmentService');
      const conflicting = [
        {startTime: '2025-08-09T18:00:00Z', endTime: '2025-08-09T22:00:00Z'},
        {startTime: '2025-08-09T21:00:00Z', endTime: '2025-08-09T23:00:00Z'},
      ];

      const hasConflict =
        assignmentService.detectSchedulingConflict(conflicting);
      expect(hasConflict).toBe(true);
    });

    test('should calculate assignment duration', () => {
      const assignmentService = require('../../services/assignmentService');
      const duration = assignmentService.calculateAssignmentDuration(
        mockAssignments[0],
      );

      expect(duration).toBe(4 * 60 * 60 * 1000); // 4 hours in milliseconds
    });
  });

  describe('BricksOS Integration', () => {
    test('should sync with BricksOS assignment data', async () => {
      const mockBricksOSData = {
        assignments: mockAssignments,
        lastSyncTime: Date.now(),
        version: '1.0.0',
      };

      // Mock BricksOS service
      jest.mock('../../services/bricksOSService', () => ({
        getAssignments: jest.fn().mockResolvedValue(mockBricksOSData),
      }));

      const assignmentService = require('../../services/assignmentService');
      const syncResult = await assignmentService.syncWithBricksOS(
        'test-user-123',
      );

      expect(syncResult.success).toBe(true);
      expect(syncResult.assignmentsCount).toBe(2);
    });

    test('should handle BricksOS sync failures gracefully', async () => {
      jest.mock('../../services/bricksOSService', () => ({
        getAssignments: jest.fn().mockRejectedValue(new Error('Network error')),
      }));

      const assignmentService = require('../../services/assignmentService');
      const syncResult = await assignmentService.syncWithBricksOS(
        'test-user-123',
      );

      expect(syncResult.success).toBe(false);
      expect(syncResult.fallbackToLocal).toBe(true);
    });
  });

  describe('Offline Capability', () => {
    test('should cache assignments for offline access', async () => {
      const assignmentService = require('../../services/assignmentService');
      await assignmentService.cacheAssignments(mockAssignments);

      // Mock AsyncStorage
      const AsyncStorage = require('@react-native-async-storage/async-storage');
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'cached_assignments',
        expect.stringContaining('assignment-1'),
      );
    });

    test('should load cached assignments when offline', async () => {
      const AsyncStorage = require('@react-native-async-storage/async-storage');
      AsyncStorage.getItem.mockResolvedValue(
        JSON.stringify({
          data: mockAssignments,
          timestamp: Date.now(),
          expires: Date.now() + 24 * 60 * 60 * 1000,
        }),
      );

      const assignmentService = require('../../services/assignmentService');
      const cached = await assignmentService.getCachedAssignments();

      expect(cached).toHaveLength(2);
      expect(cached[0].id).toBe('assignment-1');
    });
  });
});

// Test utilities
export const createMockAssignment = (overrides = {}) => ({
  id: `assignment-${Date.now()}`,
  valetId: 'test-user-123',
  clientId: 'client-1',
  location: 'Test Location',
  startTime: new Date().toISOString(),
  endTime: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(), // 4 hours later
  status: 'pending',
  priority: 'medium',
  vehicleCount: 1,
  ...overrides,
});

export const mockFirestoreSnapshot = assignments => ({
  docs: assignments.map(assignment => ({
    id: assignment.id,
    data: () => assignment,
    exists: true,
  })),
  docChanges: () =>
    assignments.map(assignment => ({
      type: 'added',
      doc: {
        id: assignment.id,
        data: () => assignment,
      },
    })),
});
