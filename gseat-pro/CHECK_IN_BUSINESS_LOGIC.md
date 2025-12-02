# Check-In/Check-Out Business Logic

## 📍 Kahan Call Hota Hai (Where It's Called)

### 1. **Quick Check-In Widget** (Home Screen)
**File:** `gseat-pro/components/home/QuickActionsWidget.jsx`
- **Location:** Dashboard/Home screen pe
- **Button:** "Quick Check-In" button
- **Code:**
```javascript
const handleQuickCheckIn = async () => {
  // Direct Supabase update
  await supabase.from('assignments').update({
    checkedIn: true,
    checkInTime: new Date().toISOString(),
    checkInLocation: {latitude, longitude}
  })
}
```

### 2. **Assignment Management Screen**
**File:** `gseat-pro/screens/AssignmentManagementScreen.js`
- **Location:** Assignment detail page
- **Buttons:** "Check In" aur "Check Out" buttons
- **Code:**
```javascript
// Check In
await AssignmentLifecycleService.checkInAssignment(
  assignmentId, 
  userId, 
  {location}
)

// Check Out
await AssignmentLifecycleService.checkOutAssignment(
  assignmentId,
  userId,
  {notes, actualHours, photos}
)
```

### 3. **Geofencing Auto Check-In** (Automatic)
**File:** `gseat-pro/components/geofencing/GeofenceStatusCard.jsx`
- **Location:** CheckInScreen - automatic jab location ke andar aao
- **Manual buttons bhi hai:** "Manual Check In" / "Check Out"
- **Automatic:** GPS se location detect karke automatically check-in

### 4. **Voice Command** (By Voice)
**File:** `gseat-pro/services/voice/VoiceFieldOperationsService.js`
- **Command:** "Check me in" bolo
- **Code:** Voice se direct check-in ho jaega

### 5. **Assignment Workflow Screen**
**File:** `gseat-pro/screens/assignments/AssignmentWorkflowScreen.jsx`
- **Location:** Assignment detail workflow
- **Actions:** Manual check-in/out buttons

---

## 🔄 Business Logic Flow

### **CHECK-IN Process** ✅

```
1. USER TRIGGERS CHECK-IN
   ↓
2. GET GPS LOCATION
   - Request location permission
   - Get current coordinates
   - Validate accuracy (< 100m best)
   ↓
3. VALIDATE GEOFENCE (Optional)
   - Check distance to client location
   - Must be within 500m radius
   - Override possible agar zaroorat ho
   ↓
4. CHECK FOR CONFLICTS
   - Duplicate check-in detection
   - Recent check-in exists? (within 1 minute)
   ↓
5. CREATE TIME ENTRY
   - Insert into time_entries table
   - Record: timestamp, location, device info
   - Idempotency key (prevent duplicates)
   ↓
6. UPDATE ASSIGNMENT
   - Status: 'accepted' → 'in_progress'
   - check_in_time = now
   - check_in_location = GPS coords
   - actual_start_time = now
   ↓
7. START SHIFT TIMER
   - Track working hours
   - Background timer start
   ↓
8. EMIT SUCCESS EVENT
   - Notify UI to refresh
   - Show success message
   - Update geofence status
```

### **CHECK-OUT Process** ✅

```
1. USER TRIGGERS CHECK-OUT
   ↓
2. GET GPS LOCATION
   - Current coordinates
   ↓
3. CALCULATE SHIFT DURATION
   - End time - Start time
   - Total hours worked
   ↓
4. COLLECT DOCUMENTATION (Optional)
   - Notes about shift
   - Photos (incident, completion proof)
   - Tips received
   - Tickets parked count
   ↓
5. CHECK FOR CONFLICTS
   - Already checked out?
   ↓
6. CREATE TIME ENTRY
   - Insert checkout record
   - Record: timestamp, location, duration
   - Extra: tickets_parked, tips_received
   ↓
7. UPDATE ASSIGNMENT
   - Status: 'in_progress' → 'completed'
   - check_out_time = now
   - check_out_location = GPS coords
   - actual_end_time = now
   ↓
8. STOP SHIFT TIMER
   - Calculate total duration
   - Record for payroll
   ↓
9. EMIT SUCCESS EVENT
   - Show completion summary
   - Notify UI
   - Update status
```

---

## 📊 Database Tables Updated

### 1. **`assignments` Table**
```sql
UPDATE assignments SET
  status = 'in_progress',          -- or 'completed' for checkout
  check_in_time = NOW(),           -- timestamp
  check_in_location = {...},       -- {lat, lng}
  actual_start_time = NOW(),       -- for payroll
  updated_at = NOW()
WHERE id = assignment_id;
```

### 2. **`time_entries` Table** (New)
```sql
INSERT INTO time_entries (
  assignment_id,
  valet_id,
  type,                    -- 'checkin' or 'checkout'
  timestamp,
  location,                -- GPS coordinates
  accuracy,                -- GPS accuracy in meters
  device_info,             -- {platform, version, model}
  idempotency_key,         -- prevent duplicates
  notes,
  shift_duration,          -- seconds (checkout only)
  tickets_parked,          -- count (checkout only)
  tips_received            -- amount (checkout only)
) VALUES (...)
```

### 3. **`idempotency_keys` Table**
```sql
-- Prevents duplicate check-ins if user presses button twice
INSERT INTO idempotency_keys (key, operation_type, entity_id)
VALUES ('checkin-{assignmentId}-{timestamp}', 'checkin', assignment_id)
```

---

## 🎯 Key Features

### 1. **Offline Support**
- No internet? Operation queues ho jayega
- Network aane pe automatically sync
- Pending operations tracked in AsyncStorage

### 2. **Idempotency** (Duplicate Prevention)
- Same check-in 2 baar nahi hoga
- Unique key per operation
- Database constraint prevents duplicates

### 3. **GPS Validation**
- Location accuracy check
- Geofence validation (500m radius)
- Fallback to last known location

### 4. **Conflict Resolution**
- Duplicate detection (1 minute window)
- Auto-resolve conflicts
- Retry logic (3 attempts)

### 5. **Automatic Mode** (Life360 Style)
- Background GPS tracking
- Auto check-in when entering location
- Auto check-out when leaving (150m away)
- Battery optimized

---

## 🔧 Configuration

**File:** `CheckInOutService.js`
```javascript
config = {
  maxRetries: 3,              // Retry kar-kar ke
  retryDelay: 1000,           // 1 second delay
  locationTimeout: 10000,     // 10 sec GPS timeout
  locationMaxAge: 5000,       // 5 sec cache
  geofenceRadius: 500,        // 500 meters
  conflictWindow: 60000,      // 1 minute duplicate window
}
```

---

## 🚀 Usage Examples

### Manual Check-In (Button Click)
```javascript
import CheckInOutService from './services/fieldops/CheckInOutService';

const checkInOutService = new CheckInOutService();

// Check In
const result = await checkInOutService.checkIn(
  assignmentId,
  clientId,
  {
    valetId: user.id,
    shiftStartTime: new Date().toISOString(),
    notes: 'Started shift',
    overrideGeofence: false  // true for remote check-in
  }
);

if (result.success) {
  Alert.alert('Success', 'Checked in!');
} else {
  Alert.alert('Error', result.error);
}
```

### Manual Check-Out
```javascript
// Check Out
const result = await checkInOutService.checkOut(
  assignmentId,
  clientId,
  {
    valetId: user.id,
    ticketsParked: 25,
    tipsReceived: 150.00,
    notes: 'Great shift! No incidents.'
  }
);

if (result.success) {
  Alert.alert(
    'Shift Complete', 
    `Duration: ${result.duration} minutes`
  );
}
```

### Automatic (Geofencing)
```javascript
// Happens automatically via GeofencingService
// When user enters geofence radius (50m):
GeofencingService.handleAutoCheckIn(geofence, location);

// When user exits geofence (150m):
GeofencingService.handleAutoCheckOut(geofence, location);
```

---

## 🐛 Current Issues & Fixes

### Issue 1: Column Names Mismatch
**Problem:** Code used `checkinAt` but database has `check_in_time`
**Fix:** Updated to use snake_case column names

### Issue 2: Missing Tables
**Problem:** `time_entries` table missing
**Fix:** Created migration `add_check_in_out_support.sql`

### Issue 3: No Error Details
**Problem:** Generic "check-in failed" message
**Fix:** Enhanced logging with code, details, hint

---

## 📝 TODO: Apply Migration

**Run this to fix database:**
```bash
cd /Users/macbook/Documents/Carpediem/odv-platform

# Apply migration
supabase db push

# Or manually via Supabase Dashboard:
# Copy supabase/migrations/add_check_in_out_support.sql
# Paste in SQL Editor → Run
```

**Migration creates:**
- ✅ `check_in_time`, `check_in_location` columns
- ✅ `check_out_time`, `check_out_location` columns  
- ✅ `time_entries` table
- ✅ `idempotency_keys` table
- ✅ Automatic triggers
- ✅ RLS policies

---

## 🎬 User Experience Flow

### Happy Path (Success) ✅
```
1. User taps "Check In" button
2. GPS location fetch (2-5 seconds)
3. Validation passes
4. Database update
5. Success message shown
6. UI refreshes automatically
7. Timer starts in background
```

### Error Scenarios ❌

**1. Location Permission Denied**
```
→ Show: "Please enable location services"
→ Action: Open device settings
```

**2. GPS Not Available**
```
→ Retry 3 times
→ Use last known location
→ Or fail with error message
```

**3. Outside Geofence**
```
→ Show: "Move closer to location (you're 750m away)"
→ Option: "Override" (for managers only)
```

**4. Network Error**
```
→ Queue operation for offline sync
→ Show: "Queued for when online"
→ Auto-sync when network returns
```

**5. Already Checked In**
```
→ Show: "Already checked in at 9:30 AM"
→ Option: "Check Out" instead
```

---

## 📱 Integration Points

### 1. Push Notifications
- Auto check-in → "You're checked in at [Client Name]"
- Auto check-out → "Shift complete: X hours worked"

### 2. Payroll System
- `time_entries` table → payroll calculations
- Actual hours vs scheduled hours
- Overtime detection

### 3. Analytics
- Average check-in time
- Punctuality tracking
- Location accuracy metrics

### 4. Real-time Updates
- Other valets see status change
- Managers get notifications
- Dashboard updates automatically

---

## 🔐 Security & Permissions

### RLS Policies
```sql
-- Valets can only check-in/out for their own assignments
CREATE POLICY "valet_own_time_entries"
  ON time_entries FOR INSERT
  WITH CHECK (valet_id = auth.uid());

-- Admins can see all check-ins
CREATE POLICY "admin_view_all"
  ON time_entries FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM valets
    WHERE auth.uid() = valets.auth_user_id
      AND valets.role IN ('admin', 'manager')
  ));
```

---

## Summary

**Kab Call Hota Hai:**
1. ✅ Manual button click (3+ places)
2. ✅ Automatic geofencing (background)
3. ✅ Voice command ("check me in")
4. ✅ Quick action widget (home screen)

**Kya Karta Hai:**
1. ✅ GPS location capture
2. ✅ Validate geofence (500m radius)
3. ✅ Create time entry record
4. ✅ Update assignment status
5. ✅ Start/stop shift timer
6. ✅ Offline queue support
7. ✅ Prevent duplicates

**Database Changes:**
1. ✅ `assignments` → status, timestamps
2. ✅ `time_entries` → audit trail
3. ✅ `idempotency_keys` → prevent duplicates

**Next Step:** Run the migration! 🚀

