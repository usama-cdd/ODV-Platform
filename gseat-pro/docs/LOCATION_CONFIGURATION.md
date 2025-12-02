# Location Configuration System

Complete system for managing location-specific settings, rates, billing, and classifications.

## 🎯 Overview

**Access:** Tap the location header banner (with client logo) on TicketListScreen

**Three Configuration Tabs:**
1. **Rates** - Pricing and rate selection
2. **Host Pay** - Billing configuration
3. **Classifications** - Counting without charging

---

## 📋 Features

### 1. Rates Management

**What it does:**
- View all rates for the current location
- Select active rate for new tickets
- Add custom rates
- Support for different rate types: Standard, Valet, Host Pay

**Example Rates:**
```
Standard Valet      $15.00   [STANDARD]  ✓ Active
Premium Valet       $25.00   [VALET]
Comp VIP           $0.00    [HOST_PAY]
Event Parking      $10.00   [STANDARD]
```

**Adding a Rate:**
1. Tap "Add New Rate"
2. Enter name (e.g., "Premium Valet")
3. Enter amount (e.g., "25.00")
4. Select type (Standard/Valet/Host Pay)
5. Tap "Add Rate"

### 2. Host Pay Settings

**What it does:**
- Configure host-paid tickets (location pays, not guest)
- Compiled curbside - Batch billing for curbside tickets
- Invoice capture - Capture invoice details for specific guests
- Group billing - Enable for events and large parties

**Toggles:**
```
✓ Enable Host Pay          ON
✓ Compiled Curbside        ON  (Batch billing)
✓ Invoice Capture          ON  (Capture details)
✓ Group Billing            ON  (Event support)
```

**Use Cases:**
- VIP/Comp guests - No charge, but tracked
- Corporate events - Group billing with invoice
- Curbside service - Compiled and billed monthly
- Special arrangements - Custom invoice capture

### 3. Classifications

**What it does:**
- Track vehicle counts without charging
- Different destinations at same location
- Reporting and analytics by classification

**Example: Firebirds & La Grange**
```
Both locations:
- Same physical valet location
- Both complimentary valet (no charge)
- Need to track separately for reports

Classifications:
┌─────────────────────────────────┐
│ 🏷️ Firebirds                   │
│ Counting only - No charge       │
└─────────────────────────────────┘

┌─────────────────────────────────┐
│ 🏷️ La Grange                   │
│ Counting only - No charge       │
└─────────────────────────────────┘
```

**Adding a Classification:**
1. Go to Classifications tab
2. Tap "Add New Classification"
3. Enter name (e.g., "Firebirds")
4. Tap "Add Classification"
5. Amount is automatically $0.00

**Reports:**
The system can generate classification reports:
```sql
SELECT * FROM get_classification_report(location_id, start_date, end_date);

Results:
┌──────────────┬──────────────┬──────────────┐
│ Name         │ Ticket Count │ Total Amount │
├──────────────┼──────────────┼──────────────┤
│ Firebirds    │ 147          │ $0.00        │
│ La Grange    │ 89           │ $0.00        │
└──────────────┴──────────────┴──────────────┘
```

---

## 🗄️ Database Schema

### Rates Table
```sql
CREATE TABLE rates (
  id UUID PRIMARY KEY,
  location_id UUID REFERENCES locations(id),
  client_id UUID REFERENCES clients(id),
  name TEXT NOT NULL,
  amount DECIMAL(10,2) DEFAULT 0,
  type TEXT DEFAULT 'standard', -- standard, valet, host_pay
  is_classification BOOLEAN DEFAULT false, -- Counting only
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);
```

### Location Settings Table
```sql
CREATE TABLE location_settings (
  id UUID PRIMARY KEY,
  location_id UUID UNIQUE REFERENCES locations(id),
  active_rate_id UUID REFERENCES rates(id),

  -- Host pay
  host_pay_enabled BOOLEAN DEFAULT false,
  compiled_curbside BOOLEAN DEFAULT false,
  invoice_capture BOOLEAN DEFAULT false,
  group_billing BOOLEAN DEFAULT false,

  -- Escalation (configurable per location)
  escalation_timeout INTEGER DEFAULT 180000, -- 3 min
  repeat_alert_interval INTEGER DEFAULT 30000, -- 30 sec

  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);
```

### Ticket Classifications Table
```sql
CREATE TABLE ticket_classifications (
  id UUID PRIMARY KEY,
  ticket_id UUID REFERENCES tickets(id),
  classification_id UUID REFERENCES rates(id),
  classified_at TIMESTAMPTZ,

  UNIQUE(ticket_id) -- One classification per ticket
);
```

---

## 🔄 Workflow Examples

### Example 1: Standard Valet Service
```
1. Guest arrives → Create ticket
2. System uses active rate → $15.00 Standard Valet
3. Guest pays on retrieval
4. Ticket complete
```

### Example 2: Complimentary Valet with Classification
```
1. Guest arrives at Firebirds
2. Valet creates ticket → Selects "Firebirds" classification
3. Amount: $0.00 (complimentary)
4. System tracks: Firebirds +1 ticket
5. Guest leaves, no payment required
6. Report shows: Firebirds served 147 guests this month
```

### Example 3: Corporate Event with Group Billing
```
1. Enable Group Billing for location
2. Create tickets with "Event Parking" rate
3. Enable Invoice Capture
4. All tickets tagged with event ID
5. Month end: Generate invoice for all event tickets
6. Bill corporate client directly
```

---

## 📊 Helper Functions

### Get Active Rate
```sql
SELECT * FROM get_active_rate('location_id');

Returns:
- rate_id
- rate_name
- rate_amount
- rate_type
```

### Get Classification Report
```sql
SELECT * FROM get_classification_report(
  'location_id',
  '2025-01-01',
  '2025-01-31'
);

Returns:
- classification_name
- ticket_count
- total_amount (always $0 for classifications)
```

---

## 🎨 UI Components

### LocationConfigModal.jsx
**Main configuration screen with 3 tabs**

**Location:** `/components/location/LocationConfigModal.jsx`

**Features:**
- Rate selection with visual cards
- Add rate form with type selector
- Host pay toggle switches
- Classification list with add form
- Real-time Supabase updates

### Integration in TicketListScreen.jsx
**Location header is tappable:**
```jsx
<TouchableOpacity
  style={styles.locationHeaderContent}
  onPress={() => setShowLocationConfig(true)}>
  {/* Logo, name, role */}
  <Text style={styles.locationTapHint}>Tap for configuration</Text>
  <Ionicons name="settings-outline" />
</TouchableOpacity>
```

---

## 🚀 Future Enhancements

1. **Dynamic Rate Scheduling**
   - Peak hours pricing
   - Event-based rates
   - Time-of-day adjustments

2. **Advanced Group Billing**
   - Sub-accounts per event
   - Custom invoice templates
   - Automated billing cycles

3. **Classification Analytics**
   - Peak times per classification
   - Average duration tracking
   - Predictive capacity planning

4. **Rate Templates**
   - Copy rates between locations
   - Franchise-wide rate management
   - Seasonal rate packages

---

## 📝 Migration File

**File:** `supabase/migrations/20251010210000_location_configuration_system.sql`

**What it creates:**
- `rates` table with RLS policies
- `location_settings` table with RLS policies
- `ticket_classifications` table with RLS policies
- Helper functions for reports
- Default data for existing locations

**Apply migration:**
```bash
# If using Supabase CLI
supabase db reset

# Or manually in Supabase dashboard:
# Copy SQL from migration file and run in SQL editor
```

---

## 🔐 Security

**Row Level Security (RLS) is enabled on all tables:**
- Authenticated users can view all rates
- Authenticated users can manage rates
- Authenticated users can update settings
- All operations logged with timestamps

**No public access** - All configuration requires authentication

---

## 📖 Quick Reference

### Configuration Access
**Tap location header → Configuration modal opens**

### Rate Selection
**Rates tab → Tap rate card → Selected (checkmark appears)**

### Host Pay
**Host Pay tab → Toggle switches → Saves automatically**

### Classifications
**Classifications tab → Add → Enter name → Creates $0 rate**

### Viewing Active Rate
**Location header shows current settings**
**Ticket creation uses active rate automatically**

---

*This configuration system enables flexible pricing, billing options, and analytics while maintaining simplicity for valets in the field.*
