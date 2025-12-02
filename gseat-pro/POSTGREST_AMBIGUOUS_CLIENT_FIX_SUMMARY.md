# PostgREST Ambiguous Client Relationship Fix Summary

## Problem
PostgREST error PGRST201 when fetching assignments with embedded clients:
```
Could not embed because more than one relationship was found for 'assignments' and 'clients'
```

## Root Cause
The `assignments` table has TWO foreign keys to the `clients` table:
1. `assignments_client_id_fkey` - Primary client relationship (client_id → clients.id)
2. `assignments_actual_client_id_fkey` - Actual client if different (actual_client_id → clients.id)

When using `.select('*, clients(*)')` without specifying which foreign key to use, PostgREST cannot determine which relationship to follow, resulting in an ambiguous relationship error.

## Solution
Explicitly specify the foreign key constraint name in the embed syntax:
```javascript
// ❌ WRONG - Ambiguous
.select('*, clients(*)')

// ✅ CORRECT - Explicit foreign key
.select('*, clients!assignments_client_id_fkey(*)')
```

## Files Fixed

### 1. `/home/fresh-the-bhuda/odv-platform/gseat-pro/services/AssignmentAutoNavigationService.js`

**Line 48** - `getActiveAssignment()` method:
```javascript
// BEFORE
clients (
  id,
  client_name
)

// AFTER
clients!assignments_client_id_fkey (
  id,
  client_name
)
```

**Line 177** - `getAvailableLocations()` method:
```javascript
// BEFORE (locations -> clients embed)
clients (
  id,
  client_name
)

// AFTER
clients!locations_client_id_fkey (
  id,
  client_name
)
```

**Line 215** - `switchToLocation()` method:
```javascript
// BEFORE (locations -> clients embed)
clients (
  id,
  client_name
)

// AFTER
clients!locations_client_id_fkey (
  id,
  client_name
)
```

### 2. `/home/fresh-the-bhuda/odv-platform/gseat-pro/test-assignment-flow.js`

**Line 69** - Test assignment query:
```javascript
// BEFORE
clients!inner(name, logo_url)

// AFTER
clients!assignments_client_id_fkey!inner(name, logo_url)
```

### 3. `/home/fresh-the-bhuda/odv-platform/gseat-pro/screens/assignments/EnhancedAssignmentsScreen.jsx`

**Line 365** - Council view query (nested embed: assignments -> locations -> clients):
```javascript
// BEFORE
locations (
  id,
  location_name,
  client_id,
  clients (
    id,
    name,
    display_name,
    logo_url
  )
)

// AFTER
locations (
  id,
  location_name,
  client_id,
  clients!locations_client_id_fkey (
    id,
    name,
    display_name,
    logo_url
  )
)
```

**Line 415** - Rostered locations query (nested embed):
```javascript
// BEFORE
locations (
  id,
  location_name,
  client_id,
  clients (
    id,
    name,
    display_name,
    logo_url
  )
)

// AFTER
locations (
  id,
  location_name,
  client_id,
  clients!locations_client_id_fkey (
    id,
    name,
    display_name,
    logo_url
  )
)
```

### 4. `/home/fresh-the-bhuda/odv-platform/gseat-pro/services/RealWalletService.js`

**Line 220** - Already fixed (no changes needed):
```javascript
// Already correct
.select('id, date, created_at, client_id, tips, cc_tips, status, clients!assignments_client_id_fkey(name)')
```

## Database Schema Context

### assignments table foreign keys to clients:
- `client_id` → `clients.id` (via `assignments_client_id_fkey`)
- `actual_client_id` → `clients.id` (via `assignments_actual_client_id_fkey`)

### locations table foreign keys to clients:
- `client_id` → `clients.id` (via `locations_client_id_fkey`)

## PostgREST Foreign Key Syntax

### Direct Embed
```javascript
// Specify foreign key constraint name
.select('*, clients!assignments_client_id_fkey(*)')
```

### Nested Embed
```javascript
// Specify foreign key at each level
.select('*, locations(*, clients!locations_client_id_fkey(*))')
```

### Inner Join with Foreign Key
```javascript
// Use !inner modifier with foreign key
.select('*, clients!assignments_client_id_fkey!inner(*)')
```

## Testing
After applying these fixes, the following operations should work without PGRST201 errors:
1. ✅ Fetching active assignments in AssignmentAutoNavigationService
2. ✅ Loading available locations for location switching
3. ✅ Viewing assignments in EnhancedAssignmentsScreen
4. ✅ Running test-assignment-flow.js

## Related Documentation
- PostgREST Docs: https://postgrest.org/en/stable/references/api/resource_embedding.html#disambiguating-relationships
- Journal Entry: `/home/fresh-the-bhuda/odv-platform/docs/journal/2025-10-23-postgrest-ambiguous-client-fix.md`

## Prevention
When creating new queries that embed the `clients` table from `assignments` or `locations`:
1. Always specify the foreign key constraint name
2. Use `clients!assignments_client_id_fkey` for assignments → clients
3. Use `clients!locations_client_id_fkey` for locations → clients
4. For `actual_client_id` use `clients!assignments_actual_client_id_fkey`
