/**
 * Quick Assignment Modal Tests
 * Tests the on-the-spot assignment creation functionality
 */

import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import QuickAssignmentModal from '../../components/assignments/QuickAssignmentModal';
import QuickAssignmentService from '../../services/QuickAssignmentService';

// Mock dependencies
jest.mock('../../contexts/ThemeContext', () => ({
  useTheme: () => ({
    colors: {
      background: '#000',
      text: '#fff',
      textSecondary: '#aaa',
      textDisabled: '#666',
      card: '#1a1a1a',
      cardDisabled: '#0a0a0a',
      border: '#333',
      borderDisabled: '#222',
      primary: '#AEA36D',
      warning: '#FF9800',
    },
  }),
}));

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: {
      valetProfile: {
        id: 'test-valet-id',
      },
    },
  }),
}));

jest.mock('../../contexts/LocationContext', () => ({
  useLocation: () => ({
    currentLocationCoords: {
      latitude: 40.7128,
      longitude: -74.0060,
    },
  }),
}));

jest.mock('../../services/QuickAssignmentService');
jest.mock('../../utils/logger/LoggerService', () => ({
  info: jest.fn(),
  error: jest.fn(),
}));

// Mock Alert
jest.spyOn(Alert, 'alert');

describe('QuickAssignmentModal', () => {
  const mockOnClose = jest.fn();
  const mockOnAssignmentCreated = jest.fn();

  const mockLocations = [
    {
      id: 'location-1',
      location_name: 'Test Location 1',
      city: 'New York',
      state: 'NY',
      client_id: 'client-1',
      latitude: 40.7128,
      longitude: -74.0060,
      distance: 100,
      isEligible: true,
      displayName: 'Test Location 1',
      clientName: 'Test Client 1',
      clients: {
        name: 'Test Client 1',
        display_name: 'Test Client 1',
      },
    },
    {
      id: 'location-2',
      location_name: 'Test Location 2',
      city: 'Brooklyn',
      state: 'NY',
      client_id: 'client-2',
      latitude: 40.6782,
      longitude: -73.9442,
      distance: 500,
      isEligible: false,
      displayName: 'Test Location 2',
      clientName: 'Test Client 2',
      clients: {
        name: 'Test Client 2',
        display_name: 'Test Client 2',
      },
    },
  ];

  const mockProducts = [
    {
      id: 'product-1',
      name: 'Valet',
      client_rate: 35,
      valet_rate: 25,
      service_category: 'valet',
    },
    {
      id: 'product-2',
      name: 'Shuttle',
      client_rate: 40,
      valet_rate: 30,
      service_category: 'transportation',
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    QuickAssignmentService.getAvailableLocations.mockResolvedValue(mockLocations);
    QuickAssignmentService.getAvailableProducts.mockResolvedValue(mockProducts);
    QuickAssignmentService.createQuickAssignment.mockResolvedValue({
      assignment: { id: 'test-assignment-id' },
      checkInResult: { success: true },
      success: true,
    });
  });

  it('renders correctly when visible', async () => {
    const { getByText } = render(
      <QuickAssignmentModal
        visible={true}
        onClose={mockOnClose}
        onAssignmentCreated={mockOnAssignmentCreated}
      />
    );

    await waitFor(() => {
      expect(getByText('Quick Assignment')).toBeTruthy();
      expect(getByText('Select Location')).toBeTruthy();
    });
  });

  it('loads and displays available locations', async () => {
    const { getByText } = render(
      <QuickAssignmentModal
        visible={true}
        onClose={mockOnClose}
        onAssignmentCreated={mockOnAssignmentCreated}
      />
    );

    await waitFor(() => {
      expect(getByText('Test Location 1')).toBeTruthy();
      expect(getByText('Test Location 2')).toBeTruthy();
      expect(getByText('Not rostered at this location')).toBeTruthy();
    });

    expect(QuickAssignmentService.getAvailableLocations).toHaveBeenCalledWith(
      { latitude: 40.7128, longitude: -74.0060 },
      'test-valet-id'
    );
  });

  it('allows selecting eligible locations only', async () => {
    const { getByText, queryByText } = render(
      <QuickAssignmentModal
        visible={true}
        onClose={mockOnClose}
        onAssignmentCreated={mockOnAssignmentCreated}
      />
    );

    await waitFor(() => {
      expect(getByText('Test Location 1')).toBeTruthy();
    });

    // Click on eligible location
    fireEvent.press(getByText('Test Location 1'));

    await waitFor(() => {
      expect(getByText('Select Service')).toBeTruthy();
    });
  });

  it('loads products when location is selected', async () => {
    const { getByText } = render(
      <QuickAssignmentModal
        visible={true}
        onClose={mockOnClose}
        onAssignmentCreated={mockOnAssignmentCreated}
      />
    );

    await waitFor(() => {
      expect(getByText('Test Location 1')).toBeTruthy();
    });

    // Select location
    fireEvent.press(getByText('Test Location 1'));

    await waitFor(() => {
      expect(QuickAssignmentService.getAvailableProducts).toHaveBeenCalledWith('client-1');
      expect(getByText('Valet')).toBeTruthy();
      expect(getByText('Shuttle')).toBeTruthy();
    });
  });

  it('creates assignment and checks in automatically', async () => {
    const { getByText } = render(
      <QuickAssignmentModal
        visible={true}
        onClose={mockOnClose}
        onAssignmentCreated={mockOnAssignmentCreated}
      />
    );

    // Wait for locations to load and select one
    await waitFor(() => {
      expect(getByText('Test Location 1')).toBeTruthy();
    });
    fireEvent.press(getByText('Test Location 1'));

    // Wait for products to load and select one
    await waitFor(() => {
      expect(getByText('Valet')).toBeTruthy();
    });
    fireEvent.press(getByText('Valet'));

    // Confirm creation
    await waitFor(() => {
      expect(getByText('Create & Check In')).toBeTruthy();
    });
    fireEvent.press(getByText('Create & Check In'));

    await waitFor(() => {
      expect(QuickAssignmentService.createQuickAssignment).toHaveBeenCalled();
      expect(Alert.alert).toHaveBeenCalledWith(
        'Assignment Created!',
        expect.stringContaining('You\'ve been checked into your Valet shift'),
        expect.any(Array)
      );
    });
  });

  it('handles no available locations', async () => {
    QuickAssignmentService.getAvailableLocations.mockResolvedValue([]);

    render(
      <QuickAssignmentModal
        visible={true}
        onClose={mockOnClose}
        onAssignmentCreated={mockOnAssignmentCreated}
      />
    );

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'No Locations Available',
        'You don\'t have roster access to any locations. Contact your KOT for assignment access.',
        expect.any(Array)
      );
    });
  });

  it('handles assignment creation errors', async () => {
    QuickAssignmentService.createQuickAssignment.mockRejectedValue(
      new Error('Failed to create assignment')
    );

    const { getByText } = render(
      <QuickAssignmentModal
        visible={true}
        onClose={mockOnClose}
        onAssignmentCreated={mockOnAssignmentCreated}
      />
    );

    // Go through the flow
    await waitFor(() => {
      expect(getByText('Test Location 1')).toBeTruthy();
    });
    fireEvent.press(getByText('Test Location 1'));

    await waitFor(() => {
      expect(getByText('Valet')).toBeTruthy();
    });
    fireEvent.press(getByText('Valet'));

    await waitFor(() => {
      expect(getByText('Create & Check In')).toBeTruthy();
    });
    fireEvent.press(getByText('Create & Check In'));

    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Error',
        'Failed to create assignment. Please try again.'
      );
    });
  });

  it('closes modal and resets state', () => {
    const { getByTestId } = render(
      <QuickAssignmentModal
        visible={true}
        onClose={mockOnClose}
        onAssignmentCreated={mockOnAssignmentCreated}
      />
    );

    // Find and press close button (using MaterialCommunityIcons close icon)
    const closeButton = getByTestId('close-button');
    fireEvent.press(closeButton);

    expect(mockOnClose).toHaveBeenCalled();
  });
});
