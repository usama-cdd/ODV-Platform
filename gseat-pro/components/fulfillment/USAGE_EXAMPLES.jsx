/**
 * Daily Service Fulfillment Dashboard - Usage Examples
 * Complete working examples for Court Vision integration
 *
 * Location: /gseat-pro/components/fulfillment/USAGE_EXAMPLES.jsx
 */

import React, {useState, useEffect} from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import DailyFulfillmentDashboard from './DailyFulfillmentDashboard';
import {COLORS} from '../../constants/colors';

// ============================================================================
// EXAMPLE 1: Basic Implementation
// ============================================================================
/**
 * Simplest possible implementation
 * Just pass services and handle review
 */
export function BasicExample() {
  const mockServices = [
    {
      id: '1',
      name: 'Breakfast Setup',
      date: '2025-10-31',
      timePeriod: '7:00 AM - 9:00 AM',
      requiredValets: 3,
      assignedValets: 3,
      checkedInValets: 3,
      isFulfilled: true,
    },
    {
      id: '2',
      name: 'Lunch Service',
      date: '2025-10-31',
      timePeriod: '11:00 AM - 2:00 PM',
      requiredValets: 4,
      assignedValets: 2,
      checkedInValets: 1,
      isFulfilled: false,
    },
  ];

  const handleReview = (data) => {
    console.log('Reviewed:', data);
    Alert.alert('Review Clicked', `${data.fulfilledCount}/${data.totalServices} fulfilled`);
  };

  return (
    <DailyFulfillmentDashboard
      services={mockServices}
      onReviewPress={handleReview}
    />
  );
}

// ============================================================================
// EXAMPLE 2: With Supabase Real-Time Data
// ============================================================================
/**
 * Integration with Supabase for real-time service updates
 * Fetches services from database and subscribes to changes
 */
export function SupabaseRealtimeExample({supabaseClient}) {
  const [services, setServices] = useState([]);
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    // Fetch initial data
    const fetchServices = async () => {
      const {data, error} = await supabaseClient
        .from('court_vision_services')
        .select('*')
        .eq('date', today)
        .order('timePeriod', {ascending: true});

      if (error) {
        console.error('Error fetching services:', error);
        return;
      }

      // Transform data to component format
      const transformed = data.map(service => ({
        id: service.id,
        name: service.service_name,
        type: service.service_type,
        date: service.date,
        timePeriod: service.time_period,
        requiredValets: service.required_valets,
        assignedValets: service.assigned_valets,
        checkedInValets: service.checked_in_valets,
        status: service.status,
        notes: service.notes,
        isFulfilled:
          service.status === 'fulfilled' ||
          (service.assigned_valets >= service.required_valets &&
            service.required_valets > 0),
      }));

      setServices(transformed);
    };

    // Subscribe to real-time changes
    const subscription = supabaseClient
      .from('court_vision_services')
      .on('*', (payload) => {
        console.log('Service update:', payload);
        fetchServices(); // Refresh on any change
      })
      .subscribe();

    fetchServices();

    return () => {
      subscription.unsubscribe();
    };
  }, [supabaseClient, today]);

  const handleReview = (data) => {
    console.log('Unfulfilled services:', data.unfulfilledServices);
    // Navigate to detail screen or take action
  };

  return (
    <DailyFulfillmentDashboard
      services={services}
      date={today}
      onReviewPress={handleReview}
    />
  );
}

// ============================================================================
// EXAMPLE 3: With Analytics Tracking
// ============================================================================
/**
 * Complete example with analytics integration
 * Tracks all user interactions and fulfillment metrics
 */
export function AnalyticsExample({analyticsService}) {
  const [services, setServices] = useState([]);
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    // Load services
    const loadServices = async () => {
      // Mock API call
      const response = await fetch('/api/services?date=' + today);
      const data = await response.json();
      setServices(data);

      // Track page view
      analyticsService.trackEvent('fulfillment_dashboard_viewed', {
        date: today,
        serviceCount: data.length,
      });
    };

    loadServices();
  }, [today, analyticsService]);

  const handleReview = (data) => {
    // Track review action with detailed metrics
    analyticsService.trackEvent('fulfillment_review_clicked', {
      date: today,
      fulfilledCount: data.fulfilledCount,
      unfulfilledCount: data.unfulfilledCount,
      fulfillmentPercentage: data.fulfillmentPercentage,
      unfulfilledServicesList: data.unfulfilledServices
        .map(s => s.name)
        .join(', '),
    });

    // Additional analytics: track which services failed
    data.unfulfilledServices.forEach(service => {
      analyticsService.trackEvent('service_unfulfilled', {
        serviceId: service.id,
        serviceName: service.name,
        shortageCount: service.requiredValets - service.assignedValets,
      });
    });

    // Navigate to review screen
    console.log('Navigate to review with:', data);
  };

  return (
    <DailyFulfillmentDashboard
      services={services}
      date={today}
      onReviewPress={handleReview}
      analyticsService={analyticsService}
    />
  );
}

// ============================================================================
// EXAMPLE 4: With Date Range Filtering
// ============================================================================
/**
 * Allows filtering services across multiple days
 * User can navigate and view history
 */
export function DateRangeExample() {
  const [services, setServices] = useState([]);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split('T')[0]
  );

  useEffect(() => {
    // Load services for selected date
    const loadServices = async () => {
      // In real app, filter by selectedDate
      const mockData = generateServicesForDate(selectedDate);
      setServices(mockData);
    };

    loadServices();
  }, [selectedDate]);

  const generateServicesForDate = (dateStr) => {
    const date = new Date(dateStr);
    const dayOfWeek = date.getDay();

    // Simulate different fulfillment rates for different days
    const baseServices = [
      {
        id: '1',
        name: 'Breakfast Setup',
        timePeriod: '7:00 AM - 9:00 AM',
        requiredValets: 3,
        assignedValets: 3,
        checkedInValets: 2,
      },
      {
        id: '2',
        name: 'Lunch Service',
        timePeriod: '11:00 AM - 2:00 PM',
        requiredValets: 4,
        assignedValets: dayOfWeek === 0 ? 2 : 4, // Weekends have issues
        checkedInValets: dayOfWeek === 0 ? 2 : 3,
      },
      {
        id: '3',
        name: 'Dinner Service',
        timePeriod: '5:00 PM - 9:00 PM',
        requiredValets: 5,
        assignedValets: 5,
        checkedInValets: 4,
      },
    ];

    return baseServices.map(s => ({
      ...s,
      date: dateStr,
      isFulfilled: s.assignedValets >= s.requiredValets,
    }));
  };

  const handleReview = (data) => {
    console.log(`Reviewed ${selectedDate}:`, data);
  };

  return (
    <DailyFulfillmentDashboard
      services={services}
      date={selectedDate}
      onReviewPress={handleReview}
    />
  );
}

// ============================================================================
// EXAMPLE 5: Court Vision Integration (Complete)
// ============================================================================
/**
 * Full integration with Court Vision backend
 * Includes:
 * - Real-time data sync
 * - Error handling
 * - Loading states
 * - Navigation integration
 * - Analytics
 */
export function CourtVisionIntegrationExample({
  navigation,
  supabaseClient,
  analyticsService,
}) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch from Court Vision API via Supabase
        const {data, error: fetchError} = await supabaseClient
          .from('court_vision_services')
          .select(
            `
            id,
            service_name,
            service_type,
            date,
            time_period,
            required_valets,
            assigned_valets,
            checked_in_valets,
            status,
            notes
          `
          )
          .eq('date', today)
          .order('time_period', {ascending: true});

        if (fetchError) throw fetchError;

        // Transform and enrich data
        const enriched = await Promise.all(
          data.map(async (service) => {
            // Fetch assigned valet details if needed
            const {data: valets} = await supabaseClient
              .from('service_assignments')
              .select('valet_id, checked_in')
              .eq('service_id', service.id);

            return {
              id: service.id,
              name: service.service_name,
              type: service.service_type,
              date: service.date,
              timePeriod: service.time_period,
              requiredValets: service.required_valets,
              assignedValets: service.assigned_valets,
              checkedInValets: service.checked_in_valets,
              status: service.status,
              notes: service.notes,
              isFulfilled:
                service.status === 'fulfilled' ||
                (service.assigned_valets >= service.required_valets),
              assignedValets: valets || [],
            };
          })
        );

        setServices(enriched);

        // Track dashboard load
        if (analyticsService) {
          analyticsService.trackEvent('court_vision_dashboard_loaded', {
            date: today,
            totalServices: enriched.length,
            fulfilledCount: enriched.filter(s => s.isFulfilled).length,
          });
        }
      } catch (err) {
        console.error('Error loading Court Vision services:', err);
        setError(err.message);

        if (analyticsService) {
          analyticsService.trackEvent('court_vision_load_error', {
            error: err.message,
          });
        }
      } finally {
        setLoading(false);
      }
    };

    loadData();

    // Subscribe to real-time updates
    const subscription = supabaseClient
      .from('court_vision_services')
      .on('*', (payload) => {
        if (payload.eventType === 'UPDATE') {
          // Refresh data on updates
          loadData();
        }
      })
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [supabaseClient, today, analyticsService]);

  const handleReviewPress = async (dashboardData) => {
    // Track review action
    if (analyticsService) {
      analyticsService.trackEvent('court_vision_review_started', {
        date: today,
        unfulfilledCount: dashboardData.unfulfilledCount,
      });
    }

    // Navigate to detailed review screen
    navigation.navigate('CourtVisionReview', {
      date: today,
      dashboardData,
      unfulfilled: dashboardData.unfulfilledServices,
    });
  };

  // Show error state
  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Error: {error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => setLoading(true)}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <DailyFulfillmentDashboard
      services={services}
      date={today}
      onReviewPress={handleReviewPress}
      analyticsService={analyticsService}
    />
  );
}

// ============================================================================
// EXAMPLE 6: Testing with Mock Data
// ============================================================================
/**
 * Complete mock data for testing all states
 * Use for development and testing without backend
 */
export const MOCK_SERVICES = {
  allFulfilled: [
    {
      id: '1',
      name: 'Breakfast Setup',
      type: 'standard',
      date: '2025-10-31',
      timePeriod: '7:00 AM - 9:00 AM',
      requiredValets: 3,
      assignedValets: 3,
      checkedInValets: 3,
      status: 'fulfilled',
      notes: 'All staff arrived on time',
    },
    {
      id: '2',
      name: 'Lunch Service',
      type: 'premium',
      date: '2025-10-31',
      timePeriod: '11:00 AM - 2:00 PM',
      requiredValets: 4,
      assignedValets: 4,
      checkedInValets: 4,
      status: 'fulfilled',
    },
    {
      id: '3',
      name: 'Afternoon Break',
      type: 'standard',
      date: '2025-10-31',
      timePeriod: '2:00 PM - 4:00 PM',
      requiredValets: 2,
      assignedValets: 2,
      checkedInValets: 2,
      status: 'fulfilled',
    },
  ],

  partiallyFulfilled: [
    {
      id: '1',
      name: 'Breakfast Setup',
      type: 'standard',
      date: '2025-10-31',
      timePeriod: '7:00 AM - 9:00 AM',
      requiredValets: 3,
      assignedValets: 3,
      checkedInValets: 3,
      status: 'fulfilled',
    },
    {
      id: '2',
      name: 'Lunch Service',
      type: 'premium',
      date: '2025-10-31',
      timePeriod: '11:00 AM - 2:00 PM',
      requiredValets: 4,
      assignedValets: 2,
      checkedInValets: 2,
      status: 'unfulfilled',
      notes: 'Two staff called in sick',
    },
    {
      id: '3',
      name: 'Dinner Service',
      type: 'premium',
      date: '2025-10-31',
      timePeriod: '5:00 PM - 9:00 PM',
      requiredValets: 5,
      assignedValets: 4,
      checkedInValets: 3,
      status: 'unfulfilled',
      notes: 'One more valet needed',
    },
  ],

  allUnfulfilled: [
    {
      id: '1',
      name: 'Breakfast Setup',
      type: 'standard',
      date: '2025-10-31',
      timePeriod: '7:00 AM - 9:00 AM',
      requiredValets: 3,
      assignedValets: 1,
      checkedInValets: 1,
      status: 'unfulfilled',
    },
    {
      id: '2',
      name: 'Lunch Service',
      type: 'premium',
      date: '2025-10-31',
      timePeriod: '11:00 AM - 2:00 PM',
      requiredValets: 4,
      assignedValets: 2,
      checkedInValets: 1,
      status: 'unfulfilled',
    },
  ],

  empty: [],
};

/**
 * Test component showing all states
 */
export function MockDataTestingExample() {
  const [currentSet, setCurrentSet] = useState('partiallyFulfilled');

  const dataSets = {
    allFulfilled: 'All Fulfilled ✓',
    partiallyFulfilled: 'Partially Fulfilled ⚠',
    allUnfulfilled: 'All Unfulfilled ⚠⚠',
    empty: 'No Services',
  };

  return (
    <View style={styles.testContainer}>
      <View style={styles.testButtons}>
        {Object.entries(dataSets).map(([key, label]) => (
          <TouchableOpacity
            key={key}
            style={[
              styles.testButton,
              currentSet === key && styles.testButtonActive,
            ]}
            onPress={() => setCurrentSet(key)}>
            <Text
              style={[
                styles.testButtonText,
                currentSet === key && styles.testButtonTextActive,
              ]}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <DailyFulfillmentDashboard
        services={MOCK_SERVICES[currentSet]}
        onReviewPress={(data) =>
          console.log('Reviewed:', currentSet, data)
        }
      />
    </View>
  );
}

// Styles
const styles = StyleSheet.create({
  testContainer: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  testButtons: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    backgroundColor: COLORS.cardBackground,
  },
  testButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    alignItems: 'center',
  },
  testButtonActive: {
    backgroundColor: COLORS.vegasGold,
  },
  testButtonText: {
    color: COLORS.vegasGold,
    fontSize: 11,
    fontWeight: '600',
  },
  testButtonTextActive: {
    color: '#000000',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.darkBg,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 14,
    marginBottom: 20,
  },
  retryButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#000000',
    fontWeight: '600',
  },
});

// Export all examples for testing
export const EXAMPLES = {
  BasicExample,
  SupabaseRealtimeExample,
  AnalyticsExample,
  DateRangeExample,
  CourtVisionIntegrationExample,
  MockDataTestingExample,
};

export default DailyFulfillmentDashboard;
