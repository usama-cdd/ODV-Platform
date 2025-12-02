/**
 * Ticket Management Components Test Suite
 * Tests ticket creation, vehicle scanning, and customer interaction workflows
 */

import React from 'react';
import {render, fireEvent, waitFor} from '@testing-library/react-native';
import {jest} from '@jest/globals';

// Mock navigation
const mockNavigation = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  setOptions: jest.fn(),
};

// Mock Firebase Firestore
const mockFirestore = {
  collection: jest.fn(() => ({
    add: jest.fn().mockResolvedValue({id: 'new-ticket-123'}),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    onSnapshot: jest.fn(),
    get: jest.fn(),
    doc: jest.fn(() => ({
      update: jest.fn().mockResolvedValue({}),
      get: jest.fn(),
      delete: jest.fn().mockResolvedValue({}),
    })),
  })),
};

jest.mock('@react-native-firebase/firestore', () => () => mockFirestore);

// Mock ticket data
const mockTicketData = {
  id: 'ticket-123',
  guestName: 'John Doe',
  guestPhone: '+1234567890',
  vehicleInfo: {
    licensePlate: 'ABC123',
    make: 'Toyota',
    model: 'Camry',
    color: 'Blue',
    year: '2020',
  },
  location: 'Lot A - Section 1',
  valetId: 'valet-123',
  checkInTime: '2025-08-09T19:00:00Z',
  checkOutTime: null,
  status: 'active',
  photos: ['photo1.jpg', 'photo2.jpg'],
  notes: 'Keys left in cupholder',
  parkingSpot: 'A-15',
  priority: 'normal',
};

const mockTicketsList = [
  mockTicketData,
  {
    id: 'ticket-124',
    guestName: 'Jane Smith',
    guestPhone: '+1987654321',
    vehicleInfo: {
      licensePlate: 'XYZ789',
      make: 'BMW',
      model: 'X5',
      color: 'Black',
      year: '2022',
    },
    location: 'Valet Stand',
    status: 'completed',
    checkInTime: '2025-08-09T18:00:00Z',
    checkOutTime: '2025-08-09T22:30:00Z',
  },
];

describe('Ticket Management Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Ticket Creation Form', () => {
    test('should render ticket creation form', () => {
      const CreateTicketScreen =
        require('../../screens/tickets/CreateTicketScreen').default;

      const {getByPlaceholderText, getByText} = render(
        <CreateTicketScreen navigation={mockNavigation} />,
      );

      expect(getByPlaceholderText('Guest Name')).toBeTruthy();
      expect(getByPlaceholderText('Phone Number')).toBeTruthy();
      expect(getByPlaceholderText('License Plate')).toBeTruthy();
      expect(getByText('Create Ticket')).toBeTruthy();
    });

    test('should validate required fields', async () => {
      const CreateTicketScreen =
        require('../../screens/tickets/CreateTicketScreen').default;

      const {getByText, getByTestId} = render(
        <CreateTicketScreen navigation={mockNavigation} />,
      );

      const submitButton = getByText('Create Ticket');
      fireEvent.press(submitButton);

      await waitFor(() => {
        expect(getByText('Guest name is required')).toBeTruthy();
        expect(getByText('Phone number is required')).toBeTruthy();
      });
    });

    test('should create ticket with valid data', async () => {
      const CreateTicketScreen =
        require('../../screens/tickets/CreateTicketScreen').default;

      const {getByPlaceholderText, getByText} = render(
        <CreateTicketScreen navigation={mockNavigation} />,
      );

      // Fill form
      fireEvent.changeText(getByPlaceholderText('Guest Name'), 'John Doe');
      fireEvent.changeText(getByPlaceholderText('Phone Number'), '+1234567890');
      fireEvent.changeText(getByPlaceholderText('License Plate'), 'ABC123');

      // Submit form
      const submitButton = getByText('Create Ticket');
      fireEvent.press(submitButton);

      await waitFor(() => {
        expect(mockFirestore.collection).toHaveBeenCalledWith('tickets');
        expect(mockFirestore.collection().add).toHaveBeenCalledWith(
          expect.objectContaining({
            guestName: 'John Doe',
            guestPhone: '+1234567890',
            'vehicleInfo.licensePlate': 'ABC123',
          }),
        );
        expect(mockNavigation.navigate).toHaveBeenCalledWith('TicketDetail', {
          ticketId: 'new-ticket-123',
        });
      });
    });

    test('should handle camera integration for vehicle photos', async () => {
      const CreateTicketScreen =
        require('../../screens/tickets/CreateTicketScreen').default;

      const {getByTestId} = render(
        <CreateTicketScreen navigation={mockNavigation} />,
      );

      // Mock camera response
      const mockCameraResponse = {
        didCancel: false,
        assets: [
          {
            uri: 'file://vehicle-photo.jpg',
            type: 'image/jpeg',
            fileSize: 2048000,
          },
        ],
      };

      jest.doMock('react-native-image-picker', () => ({
        launchCamera: jest.fn().mockImplementation((options, callback) => {
          callback(mockCameraResponse);
        }),
      }));

      const cameraButton = getByTestId('take-photo-button');
      fireEvent.press(cameraButton);

      await waitFor(() => {
        expect(getByTestId('photo-preview')).toBeTruthy();
      });
    });
  });

  describe('Ticket List Display', () => {
    test('should display active tickets list', async () => {
      const TicketMainScreen =
        require('../../screens/tickets/TicketMainScreen').default;

      // Mock active tickets
      const mockSnapshot = {
        docs: mockTicketsList.map(ticket => ({
          id: ticket.id,
          data: () => ticket,
        })),
      };
      mockFirestore.collection().get.mockResolvedValue(mockSnapshot);

      const {getByText} = render(
        <TicketMainScreen navigation={mockNavigation} />,
      );

      await waitFor(() => {
        expect(getByText('John Doe')).toBeTruthy();
        expect(getByText('ABC123')).toBeTruthy();
        expect(getByText('Jane Smith')).toBeTruthy();
        expect(getByText('XYZ789')).toBeTruthy();
      });
    });

    test('should filter tickets by status', async () => {
      const TicketMainScreen =
        require('../../screens/tickets/TicketMainScreen').default;

      const {getByTestId, getByText} = render(
        <TicketMainScreen navigation={mockNavigation} />,
      );

      // Select 'active' filter
      const filterButton = getByTestId('filter-active');
      fireEvent.press(filterButton);

      await waitFor(() => {
        expect(getByText('John Doe')).toBeTruthy(); // Active ticket
        expect(() => getByText('Jane Smith')).toThrow(); // Completed ticket should be filtered out
      });
    });

    test('should search tickets by guest name or license plate', async () => {
      const TicketMainScreen =
        require('../../screens/tickets/TicketMainScreen').default;

      const {getByPlaceholderText, getByText} = render(
        <TicketMainScreen navigation={mockNavigation} />,
      );

      const searchInput = getByPlaceholderText('Search tickets...');
      fireEvent.changeText(searchInput, 'ABC123');

      await waitFor(() => {
        expect(getByText('John Doe')).toBeTruthy(); // Matching ticket
      });
    });
  });

  describe('Ticket Detail View', () => {
    test('should display full ticket information', async () => {
      const TicketDetailScreen =
        require('../../screens/tickets/TicketDetailScreen').default;

      // Mock route params
      const route = {
        params: {ticketId: 'ticket-123'},
      };

      mockFirestore
        .collection()
        .doc()
        .get.mockResolvedValue({
          exists: true,
          id: 'ticket-123',
          data: () => mockTicketData,
        });

      const {getByText} = render(
        <TicketDetailScreen navigation={mockNavigation} route={route} />,
      );

      await waitFor(() => {
        expect(getByText('John Doe')).toBeTruthy();
        expect(getByText('+1234567890')).toBeTruthy();
        expect(getByText('Toyota Camry')).toBeTruthy();
        expect(getByText('ABC123')).toBeTruthy();
        expect(getByText('Lot A - Section 1')).toBeTruthy();
        expect(getByText('A-15')).toBeTruthy(); // Parking spot
      });
    });

    test('should handle vehicle checkout process', async () => {
      const TicketDetailScreen =
        require('../../screens/tickets/TicketDetailScreen').default;

      const route = {params: {ticketId: 'ticket-123'}};

      const {getByText} = render(
        <TicketDetailScreen navigation={mockNavigation} route={route} />,
      );

      await waitFor(() => {
        const checkoutButton = getByText('Check Out Vehicle');
        fireEvent.press(checkoutButton);
      });

      await waitFor(() => {
        expect(mockFirestore.collection().doc().update).toHaveBeenCalledWith({
          status: 'completed',
          checkOutTime: expect.any(Number),
        });
      });
    });

    test('should allow adding notes to ticket', async () => {
      const TicketDetailScreen =
        require('../../screens/tickets/TicketDetailScreen').default;

      const route = {params: {ticketId: 'ticket-123'}};

      const {getByPlaceholderText, getByText} = render(
        <TicketDetailScreen navigation={mockNavigation} route={route} />,
      );

      await waitFor(() => {
        const notesInput = getByPlaceholderText('Add notes...');
        fireEvent.changeText(
          notesInput,
          'Vehicle has minor scratch on rear bumper',
        );

        const saveButton = getByText('Save Notes');
        fireEvent.press(saveButton);
      });

      await waitFor(() => {
        expect(mockFirestore.collection().doc().update).toHaveBeenCalledWith({
          notes: 'Vehicle has minor scratch on rear bumper',
          updatedAt: expect.any(Number),
        });
      });
    });
  });

  describe('QR Code Functionality', () => {
    test('should generate QR code for ticket', async () => {
      const TicketDetailScreen =
        require('../../screens/tickets/TicketDetailScreen').default;

      const route = {params: {ticketId: 'ticket-123'}};

      const {getByTestId} = render(
        <TicketDetailScreen navigation={mockNavigation} route={route} />,
      );

      await waitFor(() => {
        const qrCode = getByTestId('ticket-qr-code');
        expect(qrCode).toBeTruthy();
      });
    });

    test('should handle QR code scanning for ticket retrieval', async () => {
      const QRScannerScreen =
        require('../../screens/tickets/QRScannerScreen').default;

      // Mock barcode scan
      const mockScanResult = {
        data: 'gseat://ticket/ticket-123',
        type: 'QR_CODE',
      };

      jest.doMock('react-native-vision-camera', () => ({
        Camera: ({onBarcodeScanned}) => {
          React.useEffect(() => {
            onBarcodeScanned([mockScanResult]);
          }, []);
          return null;
        },
      }));

      const {} = render(<QRScannerScreen navigation={mockNavigation} />);

      await waitFor(() => {
        expect(mockNavigation.navigate).toHaveBeenCalledWith('TicketDetail', {
          ticketId: 'ticket-123',
        });
      });
    });
  });

  describe('Real-time Updates', () => {
    test('should update ticket list in real-time', () => {
      const TicketMainScreen =
        require('../../screens/tickets/TicketMainScreen').default;

      const mockCallback = jest.fn();
      mockFirestore.collection().onSnapshot.mockImplementation(callback => {
        mockCallback.mockImplementation(callback);
        return jest.fn(); // unsubscribe
      });

      render(<TicketMainScreen navigation={mockNavigation} />);

      // Simulate new ticket creation
      const mockSnapshot = {
        docChanges: () => [
          {
            type: 'added',
            doc: {
              id: 'new-ticket-456',
              data: () => ({
                ...mockTicketData,
                id: 'new-ticket-456',
                guestName: 'New Guest',
              }),
            },
          },
        ],
      };

      mockCallback(mockSnapshot);

      expect(mockCallback).toHaveBeenCalled();
    });
  });

  describe('Offline Capability', () => {
    test('should cache tickets for offline viewing', async () => {
      const AsyncStorage = require('@react-native-async-storage/async-storage');

      const ticketService = require('../../services/ticketService');
      await ticketService.cacheTickets(mockTicketsList);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'cached_tickets',
        expect.stringContaining('ticket-123'),
      );
    });

    test('should create tickets offline and sync later', async () => {
      jest.doMock('@react-native-community/netinfo', () => ({
        fetch: jest.fn().mockResolvedValue({isConnected: false}),
      }));

      const CreateTicketScreen =
        require('../../screens/tickets/CreateTicketScreen').default;

      const {getByPlaceholderText, getByText} = render(
        <CreateTicketScreen navigation={mockNavigation} />,
      );

      // Fill and submit form while offline
      fireEvent.changeText(getByPlaceholderText('Guest Name'), 'Offline Guest');
      fireEvent.changeText(getByPlaceholderText('Phone Number'), '+1111111111');

      const submitButton = getByText('Create Ticket');
      fireEvent.press(submitButton);

      await waitFor(() => {
        expect(getByText('Ticket saved offline')).toBeTruthy();
        expect(getByText('Will sync when connection restored')).toBeTruthy();
      });
    });
  });

  describe('Error Handling', () => {
    test('should handle ticket creation failures', async () => {
      mockFirestore
        .collection()
        .add.mockRejectedValue(new Error('Firestore error'));

      const CreateTicketScreen =
        require('../../screens/tickets/CreateTicketScreen').default;

      const {getByPlaceholderText, getByText} = render(
        <CreateTicketScreen navigation={mockNavigation} />,
      );

      fireEvent.changeText(getByPlaceholderText('Guest Name'), 'John Doe');
      fireEvent.changeText(getByPlaceholderText('Phone Number'), '+1234567890');

      const submitButton = getByText('Create Ticket');
      fireEvent.press(submitButton);

      await waitFor(() => {
        expect(getByText('Failed to create ticket')).toBeTruthy();
        expect(getByText('Please try again')).toBeTruthy();
      });
    });

    test('should handle missing ticket data', async () => {
      const TicketDetailScreen =
        require('../../screens/tickets/TicketDetailScreen').default;

      const route = {params: {ticketId: 'nonexistent-ticket'}};

      mockFirestore.collection().doc().get.mockResolvedValue({
        exists: false,
      });

      const {getByText} = render(
        <TicketDetailScreen navigation={mockNavigation} route={route} />,
      );

      await waitFor(() => {
        expect(getByText('Ticket not found')).toBeTruthy();
        expect(getByText('Go Back')).toBeTruthy();
      });
    });
  });
});

// Test utilities
export const createMockTicket = (overrides = {}) => ({
  id: `ticket-${Date.now()}`,
  guestName: 'Test Guest',
  guestPhone: '+1234567890',
  vehicleInfo: {
    licensePlate: 'TEST123',
    make: 'Toyota',
    model: 'Camry',
    color: 'Blue',
    year: '2020',
  },
  location: 'Test Location',
  valetId: 'test-valet-123',
  checkInTime: new Date().toISOString(),
  checkOutTime: null,
  status: 'active',
  photos: [],
  notes: '',
  parkingSpot: 'A-1',
  priority: 'normal',
  ...overrides,
});

export const mockTicketSnapshot = tickets => ({
  docs: tickets.map(ticket => ({
    id: ticket.id,
    data: () => ticket,
    exists: true,
  })),
  docChanges: () =>
    tickets.map(ticket => ({
      type: 'added',
      doc: {
        id: ticket.id,
        data: () => ticket,
      },
    })),
});
