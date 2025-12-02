# GSEAT Pro Navigation Integration Guide

This guide explains how to use the enhanced navigation functionality in GSEAT Pro for directing users to assignment locations using their preferred map application.

> **Status**: ✅ **PRODUCTION READY** - Fully implemented and tested
> **Last Updated**: October 21, 2025
> **Version**: 1.0.0

## Overview

The navigation system supports:
- **Google Maps** (iOS & Android)
- **Apple Maps** (iOS only)
- **Waze** (iOS & Android)
- User preference storage
- Automatic app detection
- Fallback to web-based maps

## Quick Start

### 1. Basic Navigation

```javascript
import NavigationService from '../services/NavigationService';

// Navigate to coordinates
const success = await NavigationService.navigateToLocation(
  40.7589, // latitude
  -73.9851, // longitude
  {
    label: 'Times Square',
    address: '1 Times Square, New York, NY',
    showAppSelector: true, // Let user choose app
  }
);
```

### 2. Assignment Navigation

```javascript
// Navigate to assignment location (automatically extracts coordinates)
const success = await NavigationService.navigateToAssignmentLocation(assignment, {
  showAppSelector: false, // Use preferred app
});
```

### 3. User Preferences

```javascript
// Get user's preferred navigation app
const preferredApp = await NavigationService.getPreferredNavigationApp();

// Set preferred app
await NavigationService.setPreferredNavigationApp('google_maps');

// Get available apps on device
const availableApps = await NavigationService.getAvailableNavigationApps();
```

## Integration Examples

### Assignment Acceptance Flow

The navigation is already integrated into the assignment acceptance flow:

1. User accepts assignment
2. Success dialog shows with "Get Directions" option
3. Clicking directions opens preferred navigation app
4. If no location data, shows manual address info

### Assignment Detail Screen

A navigation button appears for accepted assignments:
- Shows only for `accepted` or `active` assignments
- Positioned next to the main action button
- Uses assignment location data automatically

## Navigation Apps

### Supported Apps

| App | iOS | Android | URL Scheme |
|-----|-----|---------|------------|
| Google Maps | ✅ | ✅ | `comgooglemaps://` / `google.navigation:` |
| Apple Maps | ✅ | ❌ | `http://maps.apple.com/` |
| Waze | ✅ | ✅ | `waze://` |

### App Detection

The service automatically detects which apps are installed:

```javascript
const apps = await NavigationService.getAvailableNavigationApps();
// Returns: [{ type: 'google_maps', name: 'Google Maps', icon: 'map', available: true }]
```

### Fallback Behavior

If the preferred app isn't available:
1. Try other installed apps
2. Fall back to web-based maps
3. Show error if all fail

## Location Data Sources

The navigation service extracts location data from assignments in this order:

1. **assignment.location_id** → Fetch from `locations` table
2. **assignment.client_id** → Fetch from `clients` table  
3. **assignment.location** → Direct coordinates in assignment object
4. **Geocoding** → Convert address to coordinates (future feature)

### Expected Data Formats

#### Locations Table
```sql
CREATE TABLE locations (
  id UUID PRIMARY KEY,
  name TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  zip TEXT,
  coordinates JSONB -- { "latitude": 40.7589, "longitude": -73.9851 }
);
```

#### Clients Table
```sql
CREATE TABLE clients (
  id UUID PRIMARY KEY,
  name TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  zip TEXT,
  location JSONB -- { "latitude": 40.7589, "longitude": -73.9851 }
);
```

#### Assignment Object
```javascript
{
  id: 'assignment-id',
  location_id: 'location-uuid', // Preferred
  client_id: 'client-uuid',     // Fallback
  location: {                   // Direct fallback
    coordinates: {
      latitude: 40.7589,
      longitude: -73.9851
    },
    address: '1 Times Square, New York, NY',
    name: 'Assignment Location'
  }
}
```

## UI Components

### NavigationPreferences Component

Add to settings screens:

```javascript
import NavigationPreferences from '../components/settings/NavigationPreferences';

// In your settings screen
<NavigationPreferences onClose={() => setShowNavPrefs(false)} />
```

### NavigationTest Component

For testing during development:

```javascript
import NavigationTest from '../components/testing/NavigationTest';

// For debugging navigation functionality
<NavigationTest onClose={() => setShowTest(false)} />
```

## Error Handling

The navigation service handles errors gracefully:

```javascript
try {
  const success = await NavigationService.navigateToLocation(lat, lng);
  if (!success) {
    // Show manual location info
    Alert.alert('Location Info', getLocationDisplayInfo());
  }
} catch (error) {
  // Handle navigation errors
  Alert.alert('Navigation Error', 'Unable to open navigation app.');
}
```

## Calendar Integration

Navigation works alongside calendar integration:

1. User accepts assignment
2. Assignment added to calendar (existing feature)
3. User can navigate to location from assignment details
4. Both features work independently

## Testing

Use the NavigationTest component to verify:
- App detection works correctly
- Navigation URLs open properly
- Preference storage functions
- Assignment location extraction

### Test Scenarios

1. **No navigation apps installed** → Should show appropriate message
2. **Multiple apps available** → Should show app selector
3. **Preferred app set** → Should use preferred app automatically
4. **Invalid coordinates** → Should handle gracefully
5. **Missing location data** → Should show manual address info

## Future Enhancements

Planned improvements:
- Geocoding service for address-to-coordinates conversion
- Real-time traffic integration
- Estimated arrival time display
- Route optimization for multiple assignments
- Integration with parking location picker

## Troubleshooting

### Common Issues

**Navigation doesn't open:**
- Check if navigation apps are installed
- Verify coordinates are valid numbers
- Test with NavigationTest component

**Wrong app opens:**
- Check user's preferred app setting
- Verify app detection logic
- Test app URL schemes

**Location not found:**
- Verify assignment has location data
- Check database foreign key relationships
- Test with mock assignment data

### Debug Logging

Enable debug logging to troubleshoot:

```javascript
import logger from '../utils/logger/LoggerService';

// Navigation service logs all operations
// Check logs for detailed error information
```

## API Reference

### NavigationService Methods

- `navigateToLocation(lat, lng, options)` - Navigate to coordinates
- `navigateToAssignmentLocation(assignment, options)` - Navigate to assignment
- `getPreferredNavigationApp()` - Get user preference
- `setPreferredNavigationApp(appType)` - Set user preference
- `getAvailableNavigationApps()` - Get installed apps
- `showNavigationAppSelector()` - Show app selection dialog

### Navigation App Constants

```javascript
import { NAV_APPS } from '../services/NavigationService';

NAV_APPS.GOOGLE_MAPS  // 'google_maps'
NAV_APPS.APPLE_MAPS   // 'apple_maps'
NAV_APPS.WAZE         // 'waze'
```
