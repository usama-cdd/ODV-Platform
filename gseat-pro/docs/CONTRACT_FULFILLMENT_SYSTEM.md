# Contract Fulfillment System - GSeat Pro

## Overview

The Contract Fulfillment System ensures that service agreements are properly tracked and fulfilled. When you commit to a client that "we need 2 valets Friday night," the system automatically creates assignments, tracks coverage, and updates service status based on actual fulfillment.

## Core Concept

**Service Agreement → Required Staffing → Auto Assignments → Coverage Tracking → Status Updates**

### Example Flow
```
Manager: "Service Friday requires 2 valets"
    ↓
System: Creates 2 "open" assignment slots
    ↓
Valet 1: Accepts assignment
    ↓
Valet 2: Accepts assignment
    ↓
System: Service status → "staffed" (requirements met!)
    ↓
Valet 1 & 2: Check in
    ↓
System: Service status → "in_progress"
    ↓
Service ends
    ↓
System: Service status → "completed" → "ready_to_invoice" → "invoiced" → "paid"
```

## Database Schema

### New Fields on `services` Table

| Field | Type | Default | Purpose |
|-------|------|---------|---------|
| `required_valets` | INTEGER | 1 | How many valets the contract requires |
| `checked_in_count` | INTEGER | 0 | Real-time count of valets checked in |
| `current_coverage_percentage` | NUMERIC | 0 | (checked_in_count / required_valets) * 100 |

### Service Status Lifecycle

```
draft
  ↓
scheduled (contract locked in with requirements)
  ↓
understaffed ←→ staffed (auto-updated based on assignments)
  ↓
in_progress (at least 1 valet checked in)
  ↓
completed (service ended)
  ↓
ready_to_invoice
  ↓
invoiced
  ↓
paid
```

**Status Rules:**
- `'scheduled'` - Service created with requirements set
- `'understaffed'` - assignments < required_valets
- `'staffed'` - assignments >= required_valets
- `'in_progress'` - Service is active (valets working)
- `'completed'` - Service has ended
- `'ready_to_invoice'` → `'invoiced'` → `'paid'` - Billing phases

## ServiceManager API

### 1. Set Contract Requirements

```javascript
const result = await ServiceManager.updateServiceRequiredValets(serviceId, 2);
// Sets required_valets = 2 for a service
// Returns: {success: boolean, service: object}
```

### 2. Auto-Create Assignments

```javascript
const result = await ServiceManager.autoCreateAssignmentsForService(
  serviceId,
  clientId,
  locationId
);
// Creates N "pending" assignments (one per required valet)
// Returns: {success: boolean, created: number, assignments: Array}
```

### 3. Check Fulfillment Status

```javascript
const result = await ServiceManager.updateServiceFulfillmentStatus(serviceId);
// Checks if (assignments >= required_valets)
// Auto-updates service status: scheduled → staffed/understaffed
// Returns: {success, service, isFulfilled, coverage: number}
```

### 4. Get Coverage Info

```javascript
const result = await ServiceManager.getServiceCoverage(serviceId);
// Returns current staffing level and percentage
// {success, coverage: 75, required: 2, assigned: 1, isStaffed: false}
```

### 5. Track Check-Ins

```javascript
const result = await ServiceManager.incrementServiceCheckInCount(serviceId);
// Increments checked_in_count when valet checks in
// Returns: {success, checkedInCount: 1}
```

## Usage Pattern: Scheduled Service Workflow

### Step 1: Create Service
```javascript
const result = await ServiceManager.ensureActiveService(clientId, locationId);
// Creates service with status='scheduled', required_valets=1 (default)
```

### Step 2: Set Contract Requirements
```javascript
await ServiceManager.updateServiceRequiredValets(service.id, 2);
// "This service needs 2 valets"
```

### Step 3: Auto-Create Assignments
```javascript
await ServiceManager.autoCreateAssignmentsForService(service.id, clientId, locationId);
// Creates 2 "open" assignments waiting for valets to accept
```

### Step 4: Valets Accept Assignments
```javascript
// When valet accepts → assignment linked to service
const linkResult = await ServiceManager.linkAssignmentToService(service.id, assignmentId);
// Automatically calls updateServiceFulfillmentStatus()
// If now 2 assignments exist: service.status → "staffed" ✅
```

### Step 5: Service Starts
```javascript
// When valets check in → service moves to in_progress
await ServiceManager.incrementServiceCheckInCount(service.id);
// Service status → "in_progress"
```

## Coverage Tracking

The system automatically calculates coverage percentage:

```javascript
coverage_percentage = (checked_in_count / required_valets) * 100
```

### Examples
- Required: 2, Checked In: 1 → 50% coverage ⚠️
- Required: 2, Checked In: 2 → 100% coverage ✅
- Required: 2, Checked In: 3 → 150% coverage (over-staffed)

## Status Auto-Transitions

The system **automatically** updates service status based on:

1. **Assignment Count**
   - assignments < required_valets → `'understaffed'` ⚠️
   - assignments >= required_valets → `'staffed'` ✅

2. **Check-In Count**
   - checked_in_count > 0 → `'in_progress'`

3. **Service Completion**
   - All valets checked out → `'completed'`

## Alerts & Warnings

### Understaffed Service ⚠️
When `status='understaffed'`:
- Service has fewer assignments than required
- Example: Need 2 valets, only 1 assigned
- Action: System should highlight this in UI
- Manager can: Reach out to find more valets, or override

### Over-Staffed Service ✅
When `checked_in_count > required_valets`:
- More valets showed up than contracted
- Example: Contracted 2, had 3 show up
- Action: Still fully fulfilled
- Pay structure: Depends on client agreement

## Integration Points

### When Creating Tickets
```javascript
// Get active service for location
const service = await ServiceManager.getActiveService(locationId);

// Check coverage
const coverage = await ServiceManager.getServiceCoverage(service.id);

if (!coverage.isStaffed) {
  Alert.alert('⚠️ Service Understaffed',
    `Only ${coverage.assigned}/${coverage.required} valets assigned`);
}
```

### When Valet Checks In
```javascript
// Increment checked-in count
await ServiceManager.incrementServiceCheckInCount(service.id);

// Service automatically moves to "in_progress"
```

### When Creating Field Assignments
```javascript
// Link assignment to service
const linkResult = await ServiceManager.linkAssignmentToService(serviceId, assignmentId);

// Service status auto-updates if fulfillment changes
if (linkResult.fulfillmentUpdated) {
  console.log('Service now meets staffing requirements!');
}
```

## Key Features

✅ **Automatic Status Management** - Service status updates based on real staffing
✅ **Clear Requirements** - Contract clearly states "need 2 valets"
✅ **Coverage Tracking** - Real-time percentage of fulfilled requirements
✅ **Alert System** - Highlights understaffed services
✅ **Flexible Staffing** - Can have more than required (still fulfilled)
✅ **Audit Trail** - assignment_ids tracks who's assigned to service

## Next Steps for UI

1. **Service Dashboard** - Show all services with status and coverage
2. **Understaffed Alerts** - Highlight services needing more valets
3. **Coverage Widget** - Display "2/2 valets assigned" visually
4. **Auto-Assignment Display** - Show "open assignment" opportunities to valets
5. **Scheduling Interface** - Admin creates services with required_valets

## Example: Capital Grille Friday Night

```javascript
// Friday dinner service: need 2 valets
const service = await ServiceManager.ensureActiveService(capitalGrilleClientId, capitalGrilleLocationId);
await ServiceManager.updateServiceRequiredValets(service.id, 2);
await ServiceManager.autoCreateAssignmentsForService(service.id, capitalGrilleClientId, capitalGrilleLocationId);

// System creates 2 "open" assignments
// Valets see: "Capital Grille - Friday Dinner (1 valet slot open)"
//
// Valet A accepts → system checks: 1/2 assignments → still "understaffed"
// Valet B accepts → system checks: 2/2 assignments → "staffed" ✅
//
// Valet A checks in → service → "in_progress"
// Valet B checks in → still "in_progress"
//
// 11pm: Both check out → service → "completed"
// System ready for invoicing
```

---

**Last Updated:** October 30, 2025
**System Version:** 1.0 - Contract Fulfillment
