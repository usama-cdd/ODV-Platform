/**
 * @jest-environment jsdom
 */

import FirebaseService from '../../services/FirebaseService';

// Mock Firebase modules
jest.mock('@react-native-firebase/firestore', () => ({
  default: () => ({
    collection: jest.fn(() => ({
      doc: jest.fn(() => ({
        set: jest.fn(() => Promise.resolve()),
        get: jest.fn(() =>
          Promise.resolve({
            exists: true,
            data: () => ({id: 'test', name: 'Test User'}),
            id: 'test',
          }),
        ),
        update: jest.fn(() => Promise.resolve()),
        delete: jest.fn(() => Promise.resolve()),
        onSnapshot: jest.fn(callback => {
          callback({
            exists: true,
            data: () => ({id: 'test', name: 'Test User'}),
            id: 'test',
          });
          return jest.fn(); // unsubscribe function
        }),
      })),
      add: jest.fn(() => Promise.resolve({id: 'newDocId'})),
      where: jest.fn(() => ({
        get: jest.fn(() =>
          Promise.resolve({
            docs: [{id: 'test1', data: () => ({name: 'Test 1'})}],
          }),
        ),
        onSnapshot: jest.fn(callback => {
          callback({
            docs: [{id: 'test1', data: () => ({name: 'Test 1'})}],
          });
          return jest.fn();
        }),
      })),
      orderBy: jest.fn(() => ({
        limit: jest.fn(() => ({
          get: jest.fn(() => Promise.resolve({docs: []})),
        })),
        get: jest.fn(() => Promise.resolve({docs: []})),
      })),
      get: jest.fn(() => Promise.resolve({docs: []})),
    })),
    serverTimestamp: jest.fn(() => ({isServerTimestamp: true})),
  }),
}));

jest.mock('@react-native-firebase/storage', () => ({
  default: () => ({
    ref: jest.fn(() => ({
      putFile: jest.fn(() =>
        Promise.resolve({
          downloadURL: 'https://example.com/file.jpg',
        }),
      ),
      getDownloadURL: jest.fn(() =>
        Promise.resolve('https://example.com/file.jpg'),
      ),
      delete: jest.fn(() => Promise.resolve()),
    })),
  }),
}));

jest.mock('@react-native-firebase/auth', () => ({
  default: () => ({
    currentUser: {
      uid: 'testUserId',
      email: 'test@example.com',
    },
  }),
}));

describe('FirebaseService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Customer Profile Operations', () => {
    test('should create customer profile successfully', async () => {
      const customerData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@example.com',
        phone: '555-0123',
      };

      const result = await FirebaseService.createCustomerProfile(customerData);
      expect(result).toBeDefined();
      expect(result.id).toBe('newDocId');
    });

    test('should get customer profile by ID', async () => {
      const customerId = 'test123';
      const profile = await FirebaseService.getCustomerProfile(customerId);

      expect(profile).toBeDefined();
      expect(profile.id).toBe('test');
      expect(profile.name).toBe('Test User');
    });

    test('should update customer profile', async () => {
      const customerId = 'test123';
      const updateData = {name: 'Updated Name'};

      await expect(
        FirebaseService.updateCustomerProfile(customerId, updateData),
      ).resolves.not.toThrow();
    });

    test('should search customers by phone', async () => {
      const phoneNumber = '555-0123';
      const results = await FirebaseService.searchCustomersByPhone(phoneNumber);

      expect(Array.isArray(results)).toBe(true);
    });
  });

  describe('License Plate Operations', () => {
    test('should look up customer by license plate', async () => {
      const licensePlate = 'ABC123';
      const customer = await FirebaseService.lookupByLicensePlate(licensePlate);

      expect(customer).toBeDefined();
    });

    test('should handle license plate not found', async () => {
      // Mock empty result
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore.collection().where().get.mockResolvedValueOnce({docs: []});

      const licensePlate = 'NOTFOUND';
      const customer = await FirebaseService.lookupByLicensePlate(licensePlate);

      expect(customer).toBeNull();
    });
  });

  describe('Ticket Operations', () => {
    test('should create ticket successfully', async () => {
      const ticketData = {
        customerId: 'customer123',
        licensePlate: 'ABC123',
        location: 'Garage A',
        status: 'active',
      };

      const result = await FirebaseService.createTicket(ticketData);
      expect(result).toBeDefined();
      expect(result.id).toBe('newDocId');
    });

    test('should listen for tickets with real-time updates', done => {
      const assignmentId = 'assignment123';
      const mockCallback = jest.fn(tickets => {
        expect(Array.isArray(tickets)).toBe(true);
        done();
      });

      const unsubscribe = FirebaseService.listenForTickets(
        assignmentId,
        mockCallback,
      );
      expect(typeof unsubscribe).toBe('function');
    });

    test('should update ticket status', async () => {
      const ticketId = 'ticket123';
      const status = 'completed';

      await expect(
        FirebaseService.updateTicketStatus(ticketId, status),
      ).resolves.not.toThrow();
    });
  });

  describe('Assignment Operations', () => {
    test('should get user assignments', async () => {
      const userId = 'user123';
      const assignments = await FirebaseService.getUserAssignments(userId);

      expect(Array.isArray(assignments)).toBe(true);
    });

    test('should listen for assignment updates', done => {
      const userId = 'user123';
      const mockCallback = jest.fn(assignments => {
        expect(Array.isArray(assignments)).toBe(true);
        done();
      });

      const unsubscribe = FirebaseService.listenForAssignmentUpdates(
        userId,
        mockCallback,
      );
      expect(typeof unsubscribe).toBe('function');
    });
  });

  describe('File Upload Operations', () => {
    test('should upload file successfully', async () => {
      const filePath = '/path/to/file.jpg';
      const uploadPath = 'uploads/file.jpg';

      const downloadUrl = await FirebaseService.uploadFile(
        filePath,
        uploadPath,
      );
      expect(downloadUrl).toBe('https://example.com/file.jpg');
    });

    test('should handle file upload errors', async () => {
      const mockStorage = require('@react-native-firebase/storage').default();
      mockStorage
        .ref()
        .putFile.mockRejectedValueOnce(new Error('Upload failed'));

      const filePath = '/path/to/file.jpg';
      const uploadPath = 'uploads/file.jpg';

      await expect(
        FirebaseService.uploadFile(filePath, uploadPath),
      ).rejects.toThrow('Upload failed');
    });
  });

  describe('Error Handling', () => {
    test('should handle Firestore connection errors', async () => {
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore
        .collection()
        .doc()
        .get.mockRejectedValueOnce(new Error('Network error'));

      const customerId = 'test123';
      await expect(
        FirebaseService.getCustomerProfile(customerId),
      ).rejects.toThrow('Network error');
    });

    test('should handle authentication errors', async () => {
      const mockAuth = require('@react-native-firebase/auth').default();
      mockAuth.currentUser = null;

      const ticketData = {customerId: 'test'};
      await expect(FirebaseService.createTicket(ticketData)).rejects.toThrow();
    });
  });

  describe('Offline Mode', () => {
    test('should use mock data when Firebase is unavailable', async () => {
      // Simulate Firebase unavailable
      const mockFirestore = require('@react-native-firebase/firestore').default;
      mockFirestore.mockImplementationOnce(() => {
        throw new Error('Firebase unavailable');
      });

      const customerId = 'test123';
      const profile = await FirebaseService.getCustomerProfile(customerId);

      // Should return mock data instead of throwing
      expect(profile).toBeDefined();
    });
  });
});
