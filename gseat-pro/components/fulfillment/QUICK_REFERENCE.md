# Daily Fulfillment Dashboard - Quick Reference Card

## 30-Second Setup

```jsx
import DailyFulfillmentDashboard from '@/components/fulfillment/DailyFulfillmentDashboard';
import { useCourtVisionServices } from '@/hooks/useCourtVisionServices';

export default function Screen() {
  const { services } = useCourtVisionServices('today');
  return <DailyFulfillmentDashboard services={services} />;
}
```

## Component Props

```javascript
<DailyFulfillmentDashboard
  services={[]}              // Array of service objects
  date="2025-10-31"          // YYYY-MM-DD format
  onReviewPress={(data)=>{}} // Callback for review button
  analyticsService={null}    // Optional analytics
/>
```

## Service Object Format

```javascript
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
  notes: "Optional"
}
```

## Hook Usage

```javascript
const {
  services,           // Array of services
  loading,            // Is loading?
  error,              // Error message
  stats,              // Aggregated stats
  refresh,            // Manual refresh
  isOnline            // Connection status
} = useCourtVisionServices('today', {
  subscribe: true,
  refreshInterval: 0
});
```

## What You Get

| Feature | Details |
|---------|---------|
| Summary | "X/Y fulfilled" with progress bar |
| Colors | Green (all OK) / Red (unfulfilled) |
| Alerts | Red banner + haptic + sound |
| List | Services with valet counts |
| Navigation | Previous/Next day buttons |
| Real-Time | Auto-updates via Supabase |
| Analytics | Optional event tracking |
| Responsive | Works on all screen sizes |

## Color Meanings

| Color | Meaning |
|-------|---------|
| 🟢 Green | All services fulfilled |
| 🔴 Red | Any service unfulfilled |
| 🟡 Gold | Primary action buttons |
| ⚪ Gray | Secondary/disabled states |

## Status Indicators

| Icon | Meaning |
|------|---------|
| ✓ | Service fulfilled |
| ⚠ | Service unfulfilled |
| • | Dot shows fulfillment status |

## Callback: onReviewPress(data)

```javascript
data = {
  fulfilledCount: 2,
  unfulfilledCount: 1,
  totalServices: 3,
  fulfillmentPercentage: 67,
  services: [...],
  unfulfilledServices: [...]
}
```

## Common Usage Patterns

### Pattern 1: Basic
```jsx
<DailyFulfillmentDashboard services={services} />
```

### Pattern 2: With Navigation
```jsx
<DailyFulfillmentDashboard
  services={services}
  onReviewPress={(data) => navigation.navigate('Review', {data})}
/>
```

### Pattern 3: With Data Hook
```jsx
const { services, loading, error } = useCourtVisionServices('today');

if (loading) return <Spinner />;
if (error) return <ErrorView error={error} />;

return <DailyFulfillmentDashboard services={services} />;
```

### Pattern 4: With Auto-Refresh
```jsx
const { services } = useCourtVisionServices('today', {
  refreshInterval: 30000 // Auto-refresh every 30s
});

return <DailyFulfillmentDashboard services={services} />;
```

### Pattern 5: Full Setup
```jsx
export default function CourtVisionScreen({ navigation }) {
  const { services, loading, error, refresh } = useCourtVisionServices('today', {
    subscribe: true,
    onError: (err) => Alert.alert('Error', err.message)
  });

  if (loading) return <Spinner />;

  return (
    <DailyFulfillmentDashboard
      services={services}
      onReviewPress={(data) => {
        navigation.navigate('Review', {data});
      }}
      analyticsService={AnalyticsService}
    />
  );
}
```

## Files You Need

- ✅ `/components/fulfillment/DailyFulfillmentDashboard.jsx` - Main component
- ✅ `/hooks/useCourtVisionServices.js` - Data fetching
- ✅ `/constants/colors.js` - Theme colors (already exists)

## Testing with Mock Data

```jsx
import { MOCK_SERVICES } from '@/components/fulfillment/USAGE_EXAMPLES';

// All fulfilled (green)
<DailyFulfillmentDashboard services={MOCK_SERVICES.allFulfilled} />

// Partially fulfilled (red alert)
<DailyFulfillmentDashboard services={MOCK_SERVICES.partiallyFulfilled} />

// All unfulfilled (loud alert)
<DailyFulfillmentDashboard services={MOCK_SERVICES.allUnfulfilled} />

// Empty
<DailyFulfillmentDashboard services={MOCK_SERVICES.empty} />
```

## Alert System

Triggers when:
- ANY service has `assignedValets < requiredValets`
- OR status is 'unfulfilled'

Features:
- Red banner at top
- Device vibration (haptic feedback)
- System alert sound
- Lists unfulfilled services
- Auto-dismisses in 8 seconds
- Can manually close with X

## Date Navigation

```
[◄ Previous] [Oct 31, 2025 (Today)] [Next ►]
```

Changes displayed services automatically

## Performance

- Handles 100+ services efficiently
- Real-time subscriptions included
- Memoized calculations
- Smooth 60fps animations

## Dependencies (Already Installed)

- react-native
- react-native-vector-icons
- react-native-haptic-feedback
- react-native-sound

## Debugging

```javascript
// Check if hook is working
const { services, error, isOnline } = useCourtVisionServices('today');
console.log('Services:', services);
console.log('Error:', error);
console.log('Online:', isOnline);

// Test alert system
const testData = {
  id: '1',
  name: 'Test Service',
  requiredValets: 5,
  assignedValets: 2, // Short = alert!
  checkedInValets: 2,
  date: new Date().toISOString().split('T')[0],
  timePeriod: '12:00 PM - 2:00 PM'
};
<DailyFulfillmentDashboard services={[testData]} />
```

## Common Issues

| Issue | Solution |
|-------|----------|
| No services showing | Check date format (YYYY-MM-DD) |
| Alert not working | Check if `assignedValets < requiredValets` |
| Sound not playing | Check device isn't on silent |
| Real-time not syncing | Check Supabase subscription enabled |
| Styling looks off | Check COLORS imported correctly |

## Key Numbers

| Item | Value |
|------|-------|
| Summary cards | 1-2 |
| Service items | Variable |
| Action buttons | 3 |
| Max services handled | 500+ |
| Auto-refresh interval | Configurable (0 = off) |
| Alert auto-dismiss | 8 seconds |
| Touch target size | 48px minimum |

## Vegas Gold Theme

```
Primary: #AEA36D
Dark: #8A8155
Light: #C9BF8F
Success: #27AE60
Error: #E74C3C
Info: #3498DB
Background: #111827
Cards: #1F2937
```

## Quick Checklist

- [ ] Import component and hook
- [ ] Create services array
- [ ] Add to screen component
- [ ] Test with mock data
- [ ] Set up real Supabase data
- [ ] Add navigation callback
- [ ] Test date navigation
- [ ] Verify alert system
- [ ] Check responsiveness
- [ ] Enable analytics (optional)

## More Help

- **Full Guide**: `/components/fulfillment/INTEGRATION_GUIDE.md`
- **Examples**: `/components/fulfillment/USAGE_EXAMPLES.jsx`
- **README**: `/components/fulfillment/README.md`
- **Integration**: `/COURT_VISION_INTEGRATION.md`

---

**Start here → Copy Example 1 → Replace `services` → Done!**

Go to `/components/fulfillment/USAGE_EXAMPLES.jsx` for complete working examples.
