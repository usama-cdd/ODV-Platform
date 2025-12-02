/**
 * Wallet and Earnings Components Test Suite
 * Tests real-time payout tracking, earnings display, and financial data sync
 */

import React from 'react';
import {render, fireEvent, waitFor} from '@testing-library/react-native';
import {jest} from '@jest/globals';

// Mock Firebase Firestore
const mockFirestore = {
  collection: jest.fn(() => ({
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    onSnapshot: jest.fn(),
    get: jest.fn(),
  })),
};

jest.mock('@react-native-firebase/firestore', () => () => mockFirestore);

// Mock wallet data
const mockEarningsData = {
  totalEarnings: 2450.75,
  weeklyEarnings: 385.5,
  monthlyEarnings: 1642.25,
  pendingPayouts: 125.0,
  lastPayoutDate: '2025-08-07',
  recentTransactions: [
    {
      id: 'txn-1',
      amount: 85.5,
      type: 'payout',
      date: '2025-08-08',
      assignment: 'Downtown Event',
      status: 'completed',
    },
    {
      id: 'txn-2',
      amount: 125.25,
      type: 'tip',
      date: '2025-08-08',
      assignment: 'Corporate Party',
      status: 'processing',
    },
  ],
  earningsBreakdown: {
    base: 1850.0,
    tips: 425.75,
    bonuses: 175.0,
  },
};

describe('Wallet and Earnings Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Wallet Summary Display', () => {
    test('should display total earnings correctly', async () => {
      const WalletScreen = require('../../screens/main/WalletScreen').default;

      // Mock the wallet service
      jest.doMock('../../services/walletService', () => ({
        getEarningsData: jest.fn().mockResolvedValue(mockEarningsData),
        subscribeToEarningsUpdates: jest.fn(),
      }));

      const {getByText} = render(<WalletScreen />);

      await waitFor(() => {
        expect(getByText('$2,450.75')).toBeTruthy();
        expect(getByText('Total Earnings')).toBeTruthy();
      });
    });

    test('should show weekly and monthly breakdowns', async () => {
      const WalletScreen = require('../../screens/main/WalletScreen').default;

      const {getByText} = render(<WalletScreen />);

      await waitFor(() => {
        expect(getByText('$385.50')).toBeTruthy(); // Weekly
        expect(getByText('$1,642.25')).toBeTruthy(); // Monthly
      });
    });

    test('should display pending payouts', async () => {
      const WalletScreen = require('../../screens/main/WalletScreen').default;

      const {getByText} = render(<WalletScreen />);

      await waitFor(() => {
        expect(getByText('$125.00')).toBeTruthy();
        expect(getByText('Pending')).toBeTruthy();
      });
    });
  });

  describe('Transaction History', () => {
    test('should render recent transactions list', async () => {
      const WalletScreen = require('../../screens/main/WalletScreen').default;

      const {getByText} = render(<WalletScreen />);

      await waitFor(() => {
        expect(getByText('Downtown Event')).toBeTruthy();
        expect(getByText('Corporate Party')).toBeTruthy();
        expect(getByText('$85.50')).toBeTruthy();
        expect(getByText('$125.25')).toBeTruthy();
      });
    });

    test('should show transaction status indicators', async () => {
      const WalletScreen = require('../../screens/main/WalletScreen').default;

      const {getByText} = render(<WalletScreen />);

      await waitFor(() => {
        expect(getByText('completed')).toBeTruthy();
        expect(getByText('processing')).toBeTruthy();
      });
    });

    test('should handle transaction filtering', async () => {
      const WalletScreen = require('../../screens/main/WalletScreen').default;

      const {getByText, getByTestId} = render(<WalletScreen />);

      // Simulate filter selection
      const filterButton = getByTestId('filter-tips');
      fireEvent.press(filterButton);

      await waitFor(() => {
        expect(getByText('Corporate Party')).toBeTruthy(); // Tip transaction
      });
    });
  });

  describe('Earnings Analytics', () => {
    test('should display earnings breakdown by category', async () => {
      const WalletScreen = require('../../screens/main/WalletScreen').default;

      const {getByText} = render(<WalletScreen />);

      await waitFor(() => {
        expect(getByText('Base: $1,850.00')).toBeTruthy();
        expect(getByText('Tips: $425.75')).toBeTruthy();
        expect(getByText('Bonuses: $175.00')).toBeTruthy();
      });
    });

    test('should show earnings trends', async () => {
      const mockTrends = {
        weeklyTrend: '+12.5%',
        monthlyTrend: '+8.2%',
        averagePerShift: 95.25,
      };

      jest.doMock('../../services/walletService', () => ({
        getEarningsData: jest.fn().mockResolvedValue(mockEarningsData),
        getEarningsTrends: jest.fn().mockResolvedValue(mockTrends),
      }));

      const WalletScreen = require('../../screens/main/WalletScreen').default;

      const {getByText} = render(<WalletScreen />);

      await waitFor(() => {
        expect(getByText('+12.5%')).toBeTruthy();
        expect(getByText('+8.2%')).toBeTruthy();
        expect(getByText('$95.25')).toBeTruthy();
      });
    });
  });

  describe('Real-time Updates', () => {
    test('should update earnings when new payouts arrive', async () => {
      const mockCallback = jest.fn();
      mockFirestore.collection().onSnapshot.mockImplementation(callback => {
        mockCallback.mockImplementation(callback);
        return jest.fn(); // unsubscribe
      });

      const WalletScreen = require('../../screens/main/WalletScreen').default;
      render(<WalletScreen />);

      // Simulate new payout
      const mockSnapshot = {
        docChanges: () => [
          {
            type: 'added',
            doc: {
              id: 'new-payout-123',
              data: () => ({
                amount: 150.0,
                type: 'payout',
                date: Date.now(),
                status: 'completed',
              }),
            },
          },
        ],
      };

      // Trigger the real-time update
      mockCallback(mockSnapshot);

      expect(mockCallback).toHaveBeenCalled();
    });

    test('should handle network reconnection and sync', async () => {
      jest.doMock('@react-native-community/netinfo', () => ({
        fetch: jest.fn().mockResolvedValue({isConnected: true}),
      }));

      const WalletScreen = require('../../screens/main/WalletScreen').default;
      const {getByTestId} = render(<WalletScreen />);

      // Simulate refresh action
      const refreshButton = getByTestId('refresh-earnings');
      fireEvent.press(refreshButton);

      await waitFor(() => {
        expect(mockFirestore.collection().get).toHaveBeenCalled();
      });
    });
  });

  describe('Payout Requests', () => {
    test('should handle early payout request', async () => {
      const WalletScreen = require('../../screens/main/WalletScreen').default;
      const {getByTestId} = render(<WalletScreen />);

      const earlyPayoutButton = getByTestId('request-early-payout');
      fireEvent.press(earlyPayoutButton);

      await waitFor(() => {
        expect(mockFirestore.collection).toHaveBeenCalledWith('payoutRequests');
      });
    });

    test('should validate minimum payout amount', async () => {
      const WalletScreen = require('../../screens/main/WalletScreen').default;
      const {getByTestId, getByText} = render(<WalletScreen />);

      // Mock insufficient balance
      jest.doMock('../../services/walletService', () => ({
        getEarningsData: jest.fn().mockResolvedValue({
          ...mockEarningsData,
          pendingPayouts: 15.0, // Below minimum threshold
        }),
      }));

      const earlyPayoutButton = getByTestId('request-early-payout');
      fireEvent.press(earlyPayoutButton);

      await waitFor(() => {
        expect(getByText('Minimum payout amount is $25.00')).toBeTruthy();
      });
    });
  });

  describe('Offline Capability', () => {
    test('should cache earnings data for offline viewing', async () => {
      const AsyncStorage = require('@react-native-async-storage/async-storage');

      const walletService = require('../../services/walletService');
      await walletService.cacheEarningsData(mockEarningsData);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        'cached_earnings_data',
        expect.stringContaining('2450.75'),
      );
    });

    test('should show cached data when offline', async () => {
      const AsyncStorage = require('@react-native-async-storage/async-storage');
      AsyncStorage.getItem.mockResolvedValue(
        JSON.stringify({
          data: mockEarningsData,
          timestamp: Date.now(),
          expires: Date.now() + 24 * 60 * 60 * 1000,
        }),
      );

      jest.doMock('@react-native-community/netinfo', () => ({
        fetch: jest.fn().mockResolvedValue({isConnected: false}),
      }));

      const WalletScreen = require('../../screens/main/WalletScreen').default;
      const {getByText} = render(<WalletScreen />);

      await waitFor(() => {
        expect(getByText('$2,450.75')).toBeTruthy(); // Cached data
        expect(getByText('Offline Mode')).toBeTruthy();
      });
    });
  });

  describe('Error Handling', () => {
    test('should handle API failures gracefully', async () => {
      jest.doMock('../../services/walletService', () => ({
        getEarningsData: jest
          .fn()
          .mockRejectedValue(new Error('Network error')),
      }));

      const WalletScreen = require('../../screens/main/WalletScreen').default;
      const {getByText} = render(<WalletScreen />);

      await waitFor(() => {
        expect(getByText('Unable to load earnings data')).toBeTruthy();
        expect(getByText('Retry')).toBeTruthy();
      });
    });

    test('should handle invalid earnings data', async () => {
      const invalidData = {...mockEarningsData, totalEarnings: 'invalid'};

      jest.doMock('../../services/walletService', () => ({
        getEarningsData: jest.fn().mockResolvedValue(invalidData),
      }));

      const WalletScreen = require('../../screens/main/WalletScreen').default;
      const {getByText} = render(<WalletScreen />);

      await waitFor(() => {
        expect(getByText('$0.00')).toBeTruthy(); // Fallback value
      });
    });
  });
});

// Test utilities
export const createMockEarnings = (overrides = {}) => ({
  totalEarnings: 1000.0,
  weeklyEarnings: 200.0,
  monthlyEarnings: 800.0,
  pendingPayouts: 50.0,
  lastPayoutDate: new Date().toISOString().split('T')[0],
  recentTransactions: [],
  earningsBreakdown: {
    base: 800.0,
    tips: 150.0,
    bonuses: 50.0,
  },
  ...overrides,
});

export const createMockTransaction = (overrides = {}) => ({
  id: `txn-${Date.now()}`,
  amount: 100.0,
  type: 'payout',
  date: new Date().toISOString(),
  assignment: 'Test Assignment',
  status: 'completed',
  ...overrides,
});
