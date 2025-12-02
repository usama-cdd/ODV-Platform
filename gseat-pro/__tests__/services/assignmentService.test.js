/**
 * @jest-environment jsdom
 */

import * as AssignmentService from '../../services/AssignmentService';

// Mock Firebase modules
const mockUser = {
  uid: 'testUserId',
  email: 'test@example.com',
};

const mockAssignment = {
  id: 'assignment123',
  valetId: 'testUserId',
  clientId: 'client123',
  status: 'assigned',
  scheduledDate: new Date().toISOString(),
  location: 'Test Garage',
  shift: 'morning',
  createdAt: new Date().toISOString(),
};

const mockAccount = {
  id: 'client123',
  name: 'Test Client',
  address: '123 Main St',
  isActive: true,
  settings: {
    allowEarlyCheckin: true,
    maxVehicles: 50,
  }
};

jest.mock('@react-native-firebase/auth', () => ({
  default: () => ({
    currentUser: mockUser,
  }),
}));

jest.mock('@react-native-firebase/firestore', () => ({
  default: () => ({
    collection: jest.fn(() => ({
      doc: jest.fn(() => ({
        get: jest.fn(() =>
          Promise.resolve({
            exists: true,
            data: () => ({
              id: 'testUserId',
              badges: ['roster_testUserId_client123', 'cert-client-client456'],
              role: 'valet',
            }),
            id: 'testUserId',
          }),
        ),
        set: jest.fn(() => Promise.resolve()),
        update: jest.fn(() => Promise.resolve()),
        onSnapshot: jest.fn(callback => {
          callback({
            exists: true,
            data: () => mockAssignment,
            id: 'assignment123',
          });
          return jest.fn();
        }),
      })),
      where: jest.fn(() => ({
        where: jest.fn(() => ({
          get: jest.fn(() =>
            Promise.resolve({
              docs: [
                {
                  id: 'assignment123',
                  data: () => mockAssignment,
                },
              ],
            }),
          ),
          onSnapshot: jest.fn(callback => {
            callback({
              docs: [
                {
                  id: 'assignment123',
                  data: () => mockAssignment,
                },
              ],
            });
            return jest.fn();
          }),
        })),
        get: jest.fn(() =>
          Promise.resolve({
            docs: [
              {
                id: 'client123',
                data: () => mockAccount,
              },
            ],
          }),
        ),
        onSnapshot: jest.fn(callback => {
          callback({
            docs: [
              {
                id: 'assignment123',
                data: () => mockAssignment,
              },
            ],
          });
          return jest.fn();
        }),
      })),
      add: jest.fn(() => Promise.resolve({id: 'newAssignmentId'})),
      get: jest.fn(() =>
        Promise.resolve({
          docs: [
            {
              id: 'assignment123',
              data: () => mockAssignment,
            },
          ],
        }),
      ),
    })),
    serverTimestamp: jest.fn(() => ({isServerTimestamp: true})),
  }),
}));

jest.mock('../../services/getUserAssignments', () => ({
  getUserAssignments: jest.fn(() => Promise.resolve([mockAssignment])),
}));

describe('AssignmentService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getUserRosteredAccounts', () => {
    test('should get rostered accounts from user badges', async () => {
      const accounts = await AssignmentService.getUserRosteredAccounts();

      expect(Array.isArray(accounts)).toBe(true);
      expect(accounts.length).toBeGreaterThan(0);
      expect(accounts[0]).toHaveProperty('id');
      expect(accounts[0]).toHaveProperty('name');
    });

    test('should handle user with no badges', async () => {
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore
        .collection()
        .doc()
        .get.mockResolvedValueOnce({
          exists: true,
          data: () => ({
            id: 'testUserId',
            badges: [],
            role: 'valet',
          }),
        });

      const accounts = await AssignmentService.getUserRosteredAccounts();
      expect(Array.isArray(accounts)).toBe(true);
    });

    test('should handle unauthenticated user', async () => {
      const mockAuth = require('@react-native-firebase/auth').default();
      mockAuth.currentUser = null;

      await expect(AssignmentService.getUserRosteredAccounts()).rejects.toThrow(
        'No authenticated user',
      );
    });

    test('should extract client IDs from roster badges correctly', async () => {
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore
        .collection()
        .doc()
        .get.mockResolvedValueOnce({
          exists: true,
          data: () => ({
            id: 'testUserId',
            badges: [
              'roster_testUserId_client123',
              'roster_testUserId_client456',
              'cert-client-client789',
              'parking_pro', // Non-roster badge should be ignored
            ],
            role: 'valet',
          }),
        });

      const accounts = await AssignmentService.getUserRosteredAccounts();

      // Should find accounts for client123, client456, and client789
      expect(accounts.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('getCurrentUserAssignments', () => {
    test('should get current user assignments', async () => {
      const assignments = await AssignmentService.getCurrentUserAssignments();

      expect(Array.isArray(assignments)).toBe(true);
      expect(assignments[0]).toHaveProperty('id');
      expect(assignments[0]).toHaveProperty('valetId');
      expect(assignments[0]).toHaveProperty('status');
    });

    test('should handle user with no assignments', async () => {
      const {getUserAssignments} = require('../../services/getUserAssignments');
      getUserAssignments.mockResolvedValueOnce([]);

      const assignments = await AssignmentService.getCurrentUserAssignments();
      expect(assignments).toEqual([]);
    });
  });

  describe('getAssignmentById', () => {
    test('should get assignment by ID', async () => {
      const assignmentId = 'assignment123';
      const assignment = await AssignmentService.getAssignmentById(
        assignmentId
      );

      expect(assignment).toBeDefined();
      expect(assignment.id).toBe(assignmentId);
      expect(assignment).toHaveProperty('valetId');
      expect(assignment).toHaveProperty('status');
    });

    test('should handle non-existent assignment', async () => {
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore.collection().doc().get.mockResolvedValueOnce({
        exists: false,
      });

      const assignmentId = 'nonexistent';
      const assignment = await AssignmentService.getAssignmentById(
        assignmentId,

      expect(assignment).toBeNull();
    });
  });

  describe('updateAssignmentStatus', () => {
    test('should update assignment status successfully', async () => {
      const assignmentId = 'assignment123';
      const newStatus = 'in_progress';

      await expect(
        AssignmentService.updateAssignmentStatus(assignmentId, newStatus),
      ).resolves.not.toThrow();
    });

    test('should validate status values', async () => {
      const assignmentId = 'assignment123';
      const invalidStatus = 'invalid_status';

      await expect(
        AssignmentService.updateAssignmentStatus(assignmentId, invalidStatus),
      ).rejects.toThrow();
    });

    test('should handle Firestore update errors', async () => {
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore
        .collection()
        .doc()
        .update.mockRejectedValueOnce(new Error('Permission denied'));

      const assignmentId = 'assignment123';
      const newStatus = 'completed';

      await expect(
        AssignmentService.updateAssignmentStatus(assignmentId, newStatus),
      ).rejects.toThrow('Permission denied');
    });
  });

  describe('createAssignment', () => {
    test('should create new assignment successfully', async () => {
      const assignmentData = {
        valetId: 'testUserId',
        clientId: 'client123',
        scheduledDate: new Date().toISOString(),
        location: 'Test Location',
        shift: 'evening',
      };

      const result = await AssignmentService.createAssignment(assignmentData);
      expect(result).toBeDefined();
      expect(result.id).toBe('newAssignmentId');
    });

    test('should validate required fields', async () => {
      const incompleteData = {
        valetId: 'testUserId',
        // Missing required fields
      };

      await expect(
        AssignmentService.createAssignment(incompleteData),
      ).rejects.toThrow();
    });

    test('should add server timestamp to created assignment', async () => {
      const assignmentData = {
        valetId: 'testUserId',
        clientId: 'client123',
        scheduledDate: new Date().toISOString(),
        location: 'Test Location',
        shift: 'morning',
      };

      await AssignmentService.createAssignment(assignmentData);

      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      const addCall = mockFirestore.collection().add.mock.calls[0][0];

      expect(addCall).toHaveProperty('createdAt');
      expect(addCall).toHaveProperty('updatedAt');
      expect(addCall.status).toBe('assigned');
    });
  });

  describe('listenToAssignmentUpdates', () => {
    test('should set up real-time listener for assignment updates', () => {
      const assignmentId = 'assignment123';
      const mockCallback = jest.fn();

      const unsubscribe = AssignmentService.listenToAssignmentUpdates(
        assignmentId,
        mockCallback,
      );

      expect(typeof unsubscribe).toBe('function');
      expect(mockCallback).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'assignment123',
          valetId: 'testUserId',
        }),
      );
    });

    test('should handle listener errors', () => {
      const assignmentId = 'assignment123';
      const mockCallback = jest.fn();
      const mockErrorCallback = jest.fn();

      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore
        .collection()
        .doc()
        .onSnapshot.mockImplementationOnce((successCallback, errorCallback) => {
          errorCallback(new Error('Listener error'));
          return jest.fn();
        });

      const unsubscribe = AssignmentService.listenToAssignmentUpdates(
        assignmentId,
        mockCallback,
        mockErrorCallback,
      );

      expect(mockErrorCallback).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('getAssignmentsByStatus', () => {
    test('should get assignments filtered by status', async () => {
      const status = 'assigned';
      const assignments = await AssignmentService.getAssignmentsByStatus(
        status,

      expect(Array.isArray(assignments)).toBe(true);
      assignments.forEach(assignment => {
        expect(assignment.status).toBe(status);
      });
    });

    test('should handle empty results', async () => {
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore.collection().where().get.mockResolvedValueOnce({
        docs: [],
      });

      const status = 'completed';
      const assignments = await AssignmentService.getAssignmentsByStatus(
        status,

      expect(assignments).toEqual([]);
    });
  });

  describe('getAssignmentsByDateRange', () => {
    test('should get assignments within date range', async () => {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      const assignments = await AssignmentService.getAssignmentsByDateRange(
        startDate,
        endDate,
      );

      expect(Array.isArray(assignments)).toBe(true);
      assignments.forEach(assignment => {
        const assignmentDate = new Date(assignment.scheduledDate);
        expect(assignmentDate >= startDate).toBe(true);
        expect(assignmentDate <= endDate).toBe(true);
      });
    });

    test('should validate date parameters', async () => {
      const invalidStartDate = 'not-a-date';
      const endDate = new Date();

      await expect(
        AssignmentService.getAssignmentsByDateRange(invalidStartDate, endDate),
      ).rejects.toThrow();
    });
  });

  describe('Error Handling', () => {
    test('should handle network errors gracefully', async () => {
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore
        .collection()
        .doc()
        .get.mockRejectedValueOnce(new Error('Network error'));

      await expect(
        AssignmentService.getAssignmentById('assignment123'),
      ).rejects.toThrow('Network error');
    });

    test('should handle permission errors', async () => {
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore
        .collection()
        .add.mockRejectedValueOnce(new Error('Permission denied'));

      const assignmentData = {
        valetId: 'testUserId',
        clientId: 'client123',
        scheduledDate: new Date().toISOString(),
        location: 'Test Location',
        shift: 'morning',
      };

      await expect(
        AssignmentService.createAssignment(assignmentData),
      ).rejects.toThrow('Permission denied');
    });
  });
});
