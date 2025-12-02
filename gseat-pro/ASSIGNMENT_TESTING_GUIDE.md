# Assignment Testing Guide

This guide explains how to create test assignments in the GSeat-Pro app.

## Problem

You might see "Total assignments in database: 5" but the list is empty because the `valet_id` in those assignments doesn't match your current user ID.

## Solutions

### 1. **Using the UI (Easiest Method)** ✅

Navigate to the **Assignments** screen when you have no assignments. You'll see:

```
🔧 Dev Tools
┌─────────────────────────────┐
│ Fix Existing Assignments    │
│ Create Test Assignments     │
└─────────────────────────────┘
```

#### Fix Existing Assignments
- Updates ALL assignments in the database to your current user ID
- Use this when assignments exist but aren't showing

#### Create Test Assignments
- Choose to create 1, 3, or 5 test assignments
- Each assignment is created on a different day
- Varies start/end times automatically

### 2. **Programmatically (In Code)**

Import the function:
```javascript
import { createTestAssignment } from '../../services/getUserAssignments';
// or
import { createTestAssignment } from '../../services/assignmentService';
```

#### Create 1 assignment:
```javascript
const assignment = await createTestAssignment();
// Creates 1 assignment for today, 9:00-17:00
```

#### Create multiple assignments:
```javascript
const assignments = await createTestAssignment(5);
// Creates 5 assignments on consecutive days
```

#### Create custom assignment:
```javascript
const assignment = await createTestAssignment(1, {
  client_name: 'My Custom Client',
  location: 'Downtown Garage',
  status: 'active',
  start_time: '10:00',
  end_time: '18:00',
  notes: 'Special event parking',
  customFields: {
    // Any additional fields you want
    parking_rate: 25,
    event_name: 'Concert Night'
  }
});
```

### 3. **Auto-Create on Empty**

This automatically creates test assignments if the user has none:

```javascript
import { autoCreateTestAssignmentsIfEmpty } from '../../services/getUserAssignments';

// In your component's useEffect or initialization
useEffect(() => {
  autoCreateTestAssignmentsIfEmpty(3); // Creates 3 assignments if user has 0
}, []);
```

### 4. **From Console/Debugger**

Open React Native Debugger and run:

```javascript
// Access the service
const { createTestAssignment } = require('./services/getUserAssignments');

// Create assignments
await createTestAssignment(3);
```

## Function Signature

```typescript
/**
 * Create test assignment(s) for the current user
 * @param {number} count - Number of test assignments to create (default: 1)
 * @param {Object} options - Custom values to override defaults
 * @returns {Promise<Object|Array>} Created assignment(s)
 */
createTestAssignment(count = 1, options = {})
```

### Options Object

```javascript
{
  client_name: string,      // Default: 'Test Client {i}'
  location: string,          // Default: 'Test Location {i}'
  status: string,            // Default: 'upcoming'
  start_time: string,        // Default: '9:00', '10:00', '11:00' (varies)
  end_time: string,          // Default: '17:00', '18:00', '19:00' (varies)
  notes: string,             // Default: 'Test assignment {i} created...'
  service_id: string,        // Default: 'test-service-{i}'
  client_id: string,         // Default: 'test-client-{i}'
  location_id: string,       // Default: 'test-location-{i}'
  valet_name: string,        // Default: 'Test Valet'
  customFields: object,      // Any additional custom fields
}
```

## Examples

### Example 1: Create a Week's Schedule
```javascript
await createTestAssignment(7, {
  client_name: 'Regular Client',
  location: 'Main Parking Structure'
});
// Creates 7 assignments, one for each day of the week
```

### Example 2: Create Past Assignments
```javascript
await createTestAssignment(3, {
  status: 'completed',
  date: '2025-10-01' // Specific past date
});
```

### Example 3: Create Active Assignment
```javascript
await createTestAssignment(1, {
  client_name: 'Current Shift',
  location: 'City Center Parking',
  status: 'active',
  start_time: '08:00',
  end_time: '20:00'
});
```

## What Gets Created

Each assignment includes:
- ✅ `valet_id`: Your current user ID (automatically set)
- ✅ `date`: Today + offset for each assignment
- ✅ `start_time` & `end_time`: Varied times (9:00-17:00, 10:00-18:00, etc.)
- ✅ `client_name`, `location`: Numbered (Test Client 1, Test Client 2, etc.)
- ✅ `status`: 'upcoming' by default
- ✅ All required fields for assignments table

## Troubleshooting

### Assignments still not showing?
1. Check console logs for your current `userId`
2. Verify assignments are being created with logs: `🏗️ Creating X test assignment(s)`
3. Pull to refresh the assignments list
4. Check if assignments have the correct `valet_id` value

### Database errors?
- Ensure Supabase is properly configured
- Check your `utils/supabase.js` configuration
- Verify the `assignments` table exists and has correct columns

## Console Logging

When creating assignments, you'll see:
```
🏗️ Creating 3 test assignment(s) for user: abc-123-xyz
✅ Test assignment 1 created: Test Client 1
✅ Test assignment 2 created: Test Client 2
✅ Test assignment 3 created: Test Client 3
🎉 Successfully created 3 test assignment(s)
```

## Best Practices

1. **Start with Fix**: If assignments exist, use "Fix Existing Assignments" first
2. **Create Multiple**: Create 3-5 assignments to test list views and filtering
3. **Vary Data**: Use custom options to test different scenarios
4. **Clean Up**: Delete test assignments after testing (use Supabase dashboard)

## Related Files

- `/services/getUserAssignments.js` - Core functions
- `/services/assignmentService.js` - Re-exports
- `/screens/assignments/EnhancedAssignmentsScreen.jsx` - UI implementation

---

Last Updated: October 8, 2025

