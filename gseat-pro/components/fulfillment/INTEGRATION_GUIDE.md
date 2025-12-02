# Daily Service Fulfillment Dashboard - Integration Guide

## Overview

The `DailyFulfillmentDashboard` component provides a comprehensive interface for Court Vision service fulfillment tracking. It displays daily service completion status, valet assignments, and alerts for unfulfilled services.

## Component Location

```
/gseat-pro/components/fulfillment/DailyFulfillmentDashboard.jsx
```

## Features

### 1. Daily Summary Card
- **Display**: "X/Y services fulfilled" with progress percentage
- **Color Coding**:
  - Green (#27AE60): All services fulfilled ✓
  - Red (#E74C3C): Any service unfulfilled ⚠
- **Shows**: Today and previous day comparison
- **Progress Bar**: Visual fulfillment percentage

### 2. Service List
Each service displays:
- Service name and type (Breakfast, Lunch, Dinner, etc.)
- Time period/slot
- Required valets vs. assigned valets (with shortage warning)
- Checked-in count
- Status badge (✓ Fulfilled / ⚠ Unfulfilled)
- Optional notes

### 3. Unfulfilled Warning System
- **Large Red Banner**: Appears at top when services unfulfilled
- **Alert Features**:
  - Haptic feedback (vibration on mobile)
  - Noisy notification (system alert sound)
  - Lists first 3 unfulfilled services
  - Shows count of additional services
  - Auto-dismisses after 8 seconds
  - Manual close button (X)
- **Animations**: Smooth slide-in and fade animations

### 4. Vegas Gold Theme
- Primary color: #AEA36D (Vegas Gold)
- Dark background: #111827
- Status colors: Green (success), Red (error), Blue (info)
- Consistent with ODV Platform branding

### 5. Responsive Design
- Mobile-first design
- Adapts to all screen sizes
- Horizontal scrolling for wide content
- Touch-friendly button sizes

## Usage

### Basic Implementation

```jsx
import DailyFulfillmentDashboard from '@/components/fulfillment/DailyFulfillmentDashboard';

export default function CourtVisionScreen() {
  const [services, setServices] = useState([]);

  const handleReview = (dashboardData) => {
    console.log('Review clicked:', dashboardData);
    // Navigate to detailed review screen
  };

  return (
    <DailyFulfillmentDashboard
      services={services}
      date={new Date().toISOString().split('T')[0]}
      onReviewPress={handleReview}
    />
  );
}
```

### With Analytics

```jsx
import AnalyticsService from '@/services/AnalyticsService';

<DailyFulfillmentDashboard
  services={services}
  date={new Date().toISOString().split('T')[0]}
  onReviewPress={handleReview}
  analyticsService={AnalyticsService}
/>
```

## Data Schema

### Service Object Format

```typescript
interface Service {
  id: string;                    // Unique identifier
  name: string;                  // Service name (e.g., "Breakfast")
  type?: string;                 // Service type (e.g., "standard", "premium")
  date: string;                  // YYYY-MM-DD format
  timePeriod: string;            // Time slot (e.g., "7:00 AM - 9:00 AM")
  requiredValets: number;        // Number of valets needed
  assignedValets: number;        // Number of valets assigned
  checkedInValets: number;       // Number of valets who checked in
  status?: string;               // "fulfilled" | "pending" | "unfulfilled"
  notes?: string;                // Additional notes about service
}
```

### Example Service Data

```javascript
const courtVisionServices = [
  {
    id: "service-1",
    name: "Breakfast Setup",
    type: "standard",
    date: "2025-10-31",
    timePeriod: "7:00 AM - 9:00 AM",
    requiredValets: 3,
    assignedValets: 3,
    checkedInValets: 2,
    status: "fulfilled",
    notes: "All staff on time"
  },
  {
    id: "service-2",
    name: "Lunch Service",
    type: "premium",
    date: "2025-10-31",
    timePeriod: "11:00 AM - 2:00 PM",
    requiredValets: 4,
    assignedValets: 2,  // Short 2 valets!
    checkedInValets: 2,
    status: "unfulfilled",
    notes: "Two staff called in sick"
  },
  {
    id: "service-3",
    name: "Dinner Service",
    type: "premium",
    date: "2025-10-31",
    timePeriod: "5:00 PM - 9:00 PM",
    requiredValets: 5,
    assignedValets: 5,
    checkedInValets: 3,
    status: "pending"
  }
];
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `services` | Array | `[]` | Array of service objects |
| `date` | String | Today's date | Date string in YYYY-MM-DD format |
| `onReviewPress` | Function | `() => {}` | Callback when review button is pressed |
| `analyticsService` | Object | `null` | Optional analytics service for tracking |

## Callback Functions

### onReviewPress(dashboardData)

Called when the "Review Details" button is pressed.

**Parameters:**
```typescript
dashboardData: {
  fulfilledCount: number;
  unfulfilledCount: number;
  services: Service[];
  totalServices: number;
  fulfillmentPercentage: number;
  unfulfilledServices: Service[];
}
```

**Example:**
```jsx
const handleReviewPress = (data) => {
  console.log(`${data.fulfilledCount} of ${data.totalServices} fulfilled`);
  console.log('Unfulfilled:', data.unfulfilledServices);

  // Navigate to review screen
  navigation.navigate('FulfillmentReview', {data});
};
```

## Styling & Customization

### Colors
The component uses the `COLORS` constant from `/gseat-pro/constants/colors.js`:

```javascript
vegasGold: '#AEA36D',      // Primary/accent color
darkBg: '#111827',         // Background
cardBackground: '#1F2937', // Card backgrounds
text: '#FFFFFF',           // Primary text
textSecondary: '#9CA3AF',  // Secondary text
success: '#27AE60',        // Success/green
error: '#E74C3C',          // Error/red
```

### Responsive Design
- **Mobile**: Single column layout, full-width buttons
- **Tablet**: Cards scale up, buttons remain accessible
- **Desktop**: Optimized for larger screens

## Features in Detail

### Smart Fulfillment Detection

The component automatically detects unfulfilled services:
```javascript
isFulfilled = (assignedValets >= requiredValets && requiredValets > 0)
```

### Shortage Warnings
- Displays "Short X" indicator when assigned < required
- Shows in red for visual emphasis
- Calculated as: `requiredValets - assignedValets`

### Date Navigation
- "Previous" button: Navigate to previous day
- "Next" button: Navigate to next day
- Shows "(Today)" indicator on current date
- Formats date as "Oct 31, 2025"

### Refresh Control
- Pull-to-refresh gesture support
- Uses Vegas Gold color for refresh indicator
- Refreshes data for selected date

### Alert System

#### When Alert Triggers:
1. Unfulfilled service detected
2. Red banner slides in from top
3. Haptic feedback (vibration)
4. System alert sound plays
5. Shows top 3 services + count of remaining
6. Auto-hides after 8 seconds
7. Can be manually closed

#### Sound & Vibration:
- Uses native platform sounds
- Haptic feedback via `react-native-haptic-feedback`
- Fallback to vibration if sound unavailable

## Analytics Events

When `analyticsService` is provided, the component tracks:

### Events Tracked:
```javascript
// On dashboard load
'fulfillment_dashboard_loaded': {
  date: string,
  serviceCount: number,
  fulfilledCount: number,
  unfulfilledCount: number
}

// On review button click
'fulfillment_review_clicked': {
  date: string,
  unfulfilledCount: number
}
```

## Integration with Court Vision

### Step 1: Fetch Services
```javascript
const fetchCourtVisionServices = async (date) => {
  try {
    const response = await fetch(
      `/api/court-vision/services?date=${date}`
    );
    return response.json();
  } catch (error) {
    console.error('Error fetching services:', error);
    return [];
  }
};
```

### Step 2: Set Up Component
```javascript
export default function CourtVisionDashboardScreen() {
  const [services, setServices] = useState([]);
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const loadServices = async () => {
      const data = await fetchCourtVisionServices(today);
      setServices(data);
    };
    loadServices();
  }, []);

  return (
    <DailyFulfillmentDashboard
      services={services}
      date={today}
      onReviewPress={(data) => {
        navigation.navigate('ServiceReview', {data});
      }}
      analyticsService={AnalyticsService}
    />
  );
}
```

### Step 3: Handle Review Navigation
```javascript
const handleReviewPress = (dashboardData) => {
  navigation.navigate('FulfillmentReviewScreen', {
    date: selectedDate,
    services: dashboardData.unfulfilledServices,
    fulfillmentData: dashboardData
  });
};
```

## Troubleshooting

### Alert Sound Not Playing
- Check platform support (iOS/Android)
- Ensure app has notification permissions
- Sound files must be in app bundle
- Fallback to haptic feedback (always works)

### Services Not Showing
- Verify date format is YYYY-MM-DD
- Check service date matches selected date
- Ensure `services` array is not null/undefined
- Services array must be valid array of objects

### Styling Issues
- Verify `COLORS` imported from correct path
- Check React Native version compatibility
- Ensure dark mode theme is applied
- Test on multiple device sizes

### Performance Issues
- Large service lists (100+): Implement virtualization
- Disable animations if sluggish: Modify `useNativeDriver`
- Memoize component if parent re-renders: `React.memo()`

## Migration Notes

This component replaces the basic service list views and adds:
- Intelligent alert system
- Better visual hierarchy
- Vegas Gold consistent branding
- Mobile-optimized interactions
- Analytics integration
- Date navigation

## Future Enhancements

- [ ] Bulk actions (reassign valets, mark fulfilled)
- [ ] Real-time updates via Supabase subscriptions
- [ ] Service history graph (last 7 days)
- [ ] Export fulfillment report
- [ ] Custom alert sounds
- [ ] Service template library
- [ ] Valet roster inline preview

## Dependencies

- React Native
- react-native-vector-icons (MaterialCommunityIcons)
- react-native-haptic-feedback
- react-native-sound

All dependencies are already included in `gseat-pro/package.json`.

## Support

For issues or questions:
1. Check this integration guide
2. Review example usage below
3. Check component JSDoc comments
4. Review `/docs/` for architecture docs
