# Ticket Lifecycle Tracking System

## Overview
Complete valet workflow tracking: **WHO did WHAT, WHEN, and WHERE**

## Ticket Number System

### Configuration (Per Location)
- **Default Range**: 1-200 tickets
- **Configurable**: `locations.max_ticket_number`
- **3-digit format**: 001, 002... 100, 101... 200

### Prefix System (Optional)
**Use Case**: Multiple ticketers working simultaneously
- Ticketer A: Uses prefix "8" → 801, 802, 803...
- Ticketer B: Uses prefix "9" → 901, 902, 903...
- Ticketer C: No prefix → 001, 002, 003...

**Database Fields**:
- `ticket_prefix`: Optional prefix (e.g., "8")
- `ticket_sequence`: The actual number (e.g., 1, 2, 3)
- Display: Combines as "801", "802", etc.

**Location Configuration**:
- `max_ticket_number`: Maximum sequence (default 200)
- `ticket_prefix_required`: Whether prefixes are mandatory
- `available_ticket_prefixes`: Array of allowed prefixes

## Complete Lifecycle Tracking

### 1. Greeting/Ticketing
**When**: Customer arrives
```sql
greeted_by          → uuid (valet who greeted)
greeted_at          → timestamptz
ticketed_by         → uuid (valet who created ticket)
ticketed_at         → timestamptz
```

### 2. Parking
**When**: Vehicle is parked
```sql
parked_by           → uuid (valet who parked it)
parked_at           → timestamptz
parking_location    → text (e.g., "L3-A15")
parking_details     → jsonb (coordinates, zone info)
parking_coordinates → jsonb (map pin location)
lot_id              → uuid (which lot - for multi-lot)
lot_name            → text (lot display name)
```

### 3. Vehicle Request
**When**: Customer requests their vehicle
```sql
requested_at        → timestamptz
status              → 'requested'
```

### 4. Ready for Pickup
**When**: Vehicle is ready at front
```sql
marked_ready_by     → uuid (valet who brought vehicle)
marked_ready_at     → timestamptz
status              → 'ready'
```

### 5. Delivery
**When**: Vehicle is delivered to customer
```sql
delivered_by        → uuid (valet who handed keys)
delivered_at        → timestamptz
status              → 'delivered'
```

## Multi-Lot Support

### Scenario
Location with multiple parking lots:
- Valet Lot (close, expensive)
- Overflow Lot (far, cheaper)
- Event Lot (special occasions)

### Implementation
1. **Ticket Creation**: Specify which lot
2. **Lot Toggle**: Switch between lots in UI
3. **Request Handling**:
   - Know which lot to check first
   - See parking map pin for exact location
   - Know who parked it (can radio them)

### Database Fields
```sql
lot_id         → Identifies which lot
lot_name       → Display name
location_id    → Parent location (casino/restaurant)
```

## Message Exchange

### lifecycle_messages (JSONB Array)
Tracks all communication during ticket lifecycle:
```json
[
  {
    "timestamp": "2025-01-14T18:30:00Z",
    "from": "customer",
    "to": "valet",
    "message": "Please bring car to side entrance",
    "type": "special_request"
  },
  {
    "timestamp": "2025-01-14T18:32:00Z",
    "from": "valet",
    "to": "team",
    "message": "Need help with large SUV in L3",
    "type": "team_coordination"
  }
]
```

## Performance Metrics (Already Tracked)

### Speed Metrics
```sql
retrieval_speed_seconds  → How fast vehicle was pulled
service_time_seconds     → Total service duration
response_time_seconds    → Time to respond to request
handoff_time_seconds     → Time to hand over keys
```

### Who Performed Each Action
All actions tracked with valet ID and timestamp:
- `greeted_by` + `greeted_at`
- `ticketed_by` + `ticketed_at`
- `parked_by` + `parked_at`
- `marked_ready_by` + `marked_ready_at`
- `delivered_by` + `delivered_at`

## UI Changes Implemented

### Ticket Card Updates
1. ✅ **Color Tab**: Right border shows vehicle color (no text needed)
2. ✅ **Vehicle Logo**: Make logo displayed on card
3. ✅ **Ticket Number**: 3-digit format with prefix support (#801, #802)
4. ✅ **Who Parked**: Display valet name from `parked_by`
5. ✅ **Parking Location**: Show lot + spot (e.g., "Valet Lot - L3-A15")

### Example Card Display
```
┌─────────────────────────────────────┐
│ #801                           [RED]│ ← Color tab
│ ┌────┐                              │
│ │ 📷 │  Tesla Model S          🚗   │ ← Vehicle logo
│ └────┘  ABC-123                     │
│         John Smith                   │
│         📍 Valet Lot - L3-A15        │
│         Parked by: Mike              │
│         2:30 PM                      │
└─────────────────────────────────────┘
```

## Integration Points

### VoiceAI Integration
- "Customer requesting vehicle #801"
- "Vehicle #801 is in the Valet Lot, parked by Mike"
- "Pull #801 from L3-A15"

### Analytics
- Who parks fastest?
- Which lot fills up first?
- Average retrieval time per lot
- Peak request times

## Next Steps

1. **Update TicketWorkflowService** to populate all WHO/WHEN fields
2. **Enhance Ticket Card** to show parked_by valet name
3. **Add Lot Selector** in parking modal
4. **Implement Lot Toggle** for multi-lot locations
5. **Add Message System** for lifecycle_messages

---
**Database Schema**: All fields added via `add_ticket_lifecycle_tracking` migration
**Backward Compatible**: All new fields are nullable (optional)
