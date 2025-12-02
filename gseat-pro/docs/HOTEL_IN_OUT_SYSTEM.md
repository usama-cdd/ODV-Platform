# Hotel In/Out System - Complete Implementation

**Status:** READY FOR DEVELOPMENT
**Type:** Hotel Guest Valet with In/Out Privileges
**Rate:** $30/night (configurable by hotel)
**Hotels Using This:** Renaissance, Moxy, Heldrich

---

## 🎯 What Makes This Different from Group Billing

### Group Billing System
- Corporate events, weddings, conferences
- Multiple unrelated customers under one bill
- Rate per vehicle (e.g., $25/vehicle)
- Bill at end of event
- Invoice to event organizer

### Hotel In/Out System
- Individual hotel guests with multi-day stays
- Each guest has their own reservation
- Rate per night (e.g., $30/night)
- Guest can come and go unlimited times
- Bill at checkout based on nights stayed
- **License plate recognition** - no new ticket for returns
- Can be added to hotel room bill
- Invoice to hotel (not individual guests)

---

## 🚗 How It Works

### 1. Guest Reservation (from Oobeo or Manual)
```
Guest: John Smith
Room: 412
License Plate: ABC123
Check-in: Dec 15
Check-out: Dec 18
Nights: 3
Rate: $30/night
Billing: Hotel Invoice
```

**System creates reservation** in advance - guest is now "in the system"

---

### 2. Initial Check-In (Guest Arrives)
```
📱 Valet scans ABC123
✅ System finds reservation: "John Smith, Room 412"
🚗 Valet delivers car to parking (Level 2, A-15)
📄 Movement logged: "initial_checkin"
```

**Status:** `reserved` → `checked_in`
**Display:** "Welcome John Smith! Vehicle parked at Level 2, A-15"

---

### 3. Guest Requests Vehicle (Going Out)
```
📱 Valet scans ABC123
✅ System recognizes: "John Smith going out"
🚗 Valet retrieves car from Level 2, A-15
📄 Movement logged: "guest_departure"
```

**Status:** `checked_in` → `out`
**Display:** "Vehicle delivered to John Smith, Room 412. Enjoy your day!"
**Key:** NO NEW TICKET - system knows they're out

---

### 4. Guest Returns (Coming Back)
```
📱 Valet scans ABC123
✅ System recognizes: "John Smith returning - Trip #2"
🚗 Valet parks car at Level 2, A-15
📄 Movement logged: "guest_return"
```

**Status:** `out` → `checked_in`
**Display:** "👋 Welcome Back John Smith! Trip #2. Parked at Level 2, A-15"
**Key:** System welcomes them back - no confusion, no new check-in

---

### 5. Guest Goes Out Again (Multiple Times)
This can happen unlimited times during their stay:
- Morning: Out for breakfast → Return → Trip #2
- Afternoon: Out for meeting → Return → Trip #3
- Evening: Out for dinner → Return → Trip #4

**Each time:**
- License plate scan recognizes them
- System shows "Welcome Back!" + trip count
- No new ticket created
- Movement logged automatically

---

### 6. Final Checkout (Guest Checks Out of Hotel)
```
📱 Valet scans ABC123
✅ System calculates final bill:
   - 3 nights @ $30/night = $90.00
   - Tax (9%) = $8.10
   - Total = $98.10
   - Total Trips: 8
🚗 Vehicle delivered to guest for last time
📄 Movement logged: "final_checkout"
```

**Status:** `checked_in` → `checked_out`
**Display:**
```
✅ Checkout Complete
John Smith
3 nights @ $30/night
8 trips
Total: $98.10
```

---

### 7. Hotel Invoice (End of Billing Period)
At end of week/month, system generates ONE invoice for hotel:

```
RENAISSANCE HOTEL INVOICE
Invoice #: HINV-RENA-20241220
Billing Period: Dec 15 - Dec 20, 2024

GUESTS:
1. John Smith, Room 412, ABC123
   3 nights @ $30/night = $90.00
   8 trips

2. Sarah Johnson, Room 305, XYZ789
   6 nights @ $30/night = $180.00
   12 trips

3. Mike Davis, Room 501, LMN456
   2 nights @ $30/night = $60.00
   4 trips

Subtotal: $330.00
Tax (9%): $29.70
TOTAL: $359.70

Total Guests: 3
Total Nights: 11
Total Trips: 24
```

**Invoice sent to:** Renaissance Hotel accounting
**NOT sent to:** Individual guests

---

## 💡 Key Features

### License Plate Recognition
- System remembers every guest's plate
- Scan plate → Instant recognition
- Shows guest name, room number, trip count
- No confusion about "new guest" vs "returning guest"

### Status Tracking
- **Reserved:** Guest has reservation, hasn't arrived yet
- **Checked In:** Guest arrived, vehicle with valet
- **Out:** Guest has vehicle, out and about
- **Checked Out:** Guest left hotel, final bill calculated

### Movement History
Every single vehicle movement is logged:
```javascript
movements: [
  { type: 'initial_checkin', timestamp: '...', valet_id: '...', location: 'L2-A15', status: 'in' },
  { type: 'guest_departure', timestamp: '...', valet_id: '...', location: 'L2-A15', status: 'out' },
  { type: 'guest_return', timestamp: '...', valet_id: '...', location: 'L2-A15', status: 'in' },
  { type: 'guest_departure', timestamp: '...', valet_id: '...', location: 'L2-A15', status: 'out' },
  { type: 'guest_return', timestamp: '...', valet_id: '...', location: 'L2-A15', status: 'in' },
  // ... continues for entire stay
  { type: 'final_checkout', timestamp: '...', valet_id: '...', location: 'L2-A15', status: 'checked_out' }
]
```

**Why This Matters:**
- Valet can see guest's entire movement history
- Hotel can verify service quality
- Dispute resolution (if guest claims vehicle wasn't returned, etc.)
- Analytics (average trips per guest, busiest times, etc.)

---

## 🏨 Billing Methods

### Option 1: Room Bill
- Guest charges to hotel room
- Hotel settles with us later
- Most common for business travelers
```javascript
billing_method: 'room_bill'
```

### Option 2: Direct Bill
- Guest pays us directly at checkout
- Credit card charged immediately
- Used when guest wants separate bill
```javascript
billing_method: 'direct_bill'
```

### Option 3: Hotel Invoice
- Hotel pays for all guests
- One invoice to hotel accounting
- Used by Renaissance, Moxy, Heldrich
```javascript
billing_method: 'hotel_invoice'
```

---

## 🔧 Technical Implementation

### Service: HotelInOutService
**File:** `gseat-pro/src/services/HotelInOutService.js`

**Key Methods:**
1. `createHotelReservation(reservationData, valetId)`
   - Create guest reservation (from Oobeo or manual)
   - Returns reservation with all guest details

2. `initialCheckIn(licensePlate, valetId, parkingLocation)`
   - Guest arrives, delivers vehicle
   - Creates first movement record
   - Status: reserved → checked_in

3. `guestRequestsVehicle(licensePlate, valetId)`
   - Guest going out, requests vehicle
   - Creates departure movement
   - Status: checked_in → out

4. `guestReturns(licensePlate, valetId, parkingLocation)`
   - **License plate scan recognizes returning guest**
   - **Shows "Welcome Back!" + trip count**
   - Creates return movement
   - Status: out → checked_in

5. `finalCheckout(licensePlate, valetId)`
   - Guest checks out of hotel
   - Calculates final bill (nights × rate + tax)
   - Creates final checkout movement
   - Status: checked_in → checked_out

6. `generateHotelInvoice(hotelId, startDate, endDate)`
   - Generate invoice for hotel (all guests in period)
   - One invoice to hotel accounting
   - Includes all guests, nights, trips

7. `quickHotelSetup(hotelType, guestData, valetId)`
   - Quick setup for Renaissance, Moxy, Heldrich
   - Pre-configured rates and settings

---

### Database Schema
**File:** `supabase/migrations/20241215000001_hotel_in_out_system.sql`

**Tables:**
1. `hotel_in_out_reservations` - Individual guest reservations
   - Guest info (name, room, confirmation)
   - Vehicle info (plate, make, model, color)
   - Stay details (check-in, check-out, nights)
   - Hotel info (id, name, rate, billing method)
   - Status tracking (reserved, checked_in, out, checked_out)
   - Movement history (JSONB array of all ins/outs)
   - Billing tracking (amount due, amount paid)

2. `hotel_in_out_invoices` - Hotel-level invoices
   - Hotel info (id, name)
   - Billing period (start, end)
   - Counts (guests, nights, trips)
   - Financial (subtotal, tax, total)
   - Line items (all guests in period)
   - Status (building, ready, sent, paid)

**Views:**
1. `active_hotel_guests` - Real-time dashboard of current guests
2. `hotel_billing_dashboard` - Financial summary by hotel

---

## 📊 Analytics & Reporting

### Guest-Level Metrics
- Total nights stayed
- Total trips (comings/goings)
- Average trips per day
- Time patterns (when guest goes out/returns)
- Total revenue per guest

### Hotel-Level Metrics
- Total reservations
- Total checked-out guests
- Total nights (all guests combined)
- Total revenue
- Total collected
- Outstanding balance
- Average nights per guest
- Average trips per guest

### Operational Metrics
- Busiest check-in times
- Busiest departure times
- Average parking time
- Most active valets
- Peak movement hours

---

## 🎓 Valet Workflow (Step by Step)

### Scenario: Sarah Johnson checks into Moxy Hotel for 3 nights

**Day 1 - Arrival:**
```
15:00 - Sarah arrives at hotel
📱 Valet: Scan plate "XYZ789"
🔍 System: "Reservation found! Sarah Johnson, Room 305, 3 nights"
✅ Valet: Park car at Ground Level, B-8
💬 System: "Welcome Sarah Johnson! Vehicle parked at Ground Level, B-8"
```

**Day 1 - Evening Out:**
```
19:00 - Sarah requests car for dinner
📱 Valet: Scan plate "XYZ789"
🔍 System: "Sarah Johnson going out"
✅ Valet: Retrieve from Ground Level, B-8
💬 System: "Vehicle delivered to Sarah Johnson, Room 305. Enjoy your evening!"
```

**Day 1 - Return:**
```
22:00 - Sarah returns from dinner
📱 Valet: Scan plate "XYZ789"
🔍 System: "👋 Welcome Back Sarah Johnson! Trip #2"
✅ Valet: Park at Ground Level, B-8
💬 System: "Welcome back! Parked at Ground Level, B-8. Trip #2"
```

**Day 2 - Morning:**
```
08:00 - Sarah leaves for meeting
📱 Valet: Scan plate "XYZ789"
🔍 System: "Sarah Johnson going out - Trip #3"
✅ Valet: Retrieve and deliver
```

**Day 2 - Afternoon:**
```
16:00 - Sarah returns
📱 Valet: Scan plate "XYZ789"
🔍 System: "👋 Welcome Back Sarah Johnson! Trip #4"
✅ Valet: Park car
```

... (pattern continues for entire stay)

**Day 3 - Checkout:**
```
11:00 - Sarah checks out of hotel
📱 Valet: Scan plate "XYZ789"
🔍 System: "Final checkout - Sarah Johnson"
💰 System calculates:
   - 3 nights @ $30/night = $90.00
   - Tax (9%) = $8.10
   - Total = $98.10
   - Total Trips: 8
✅ Valet: Deliver vehicle for final time
💬 System: "✅ Checkout Complete! Sarah Johnson, 3 nights, 8 trips, $98.10"
```

**Key Points:**
- **Only ONE reservation** for entire 3-day stay
- **8 trips** (4 outs, 4 returns)
- **License plate scan** recognized Sarah each time
- **No confusion** - system always knew her status
- **Final bill** based on 3 nights, not 8 tickets

---

## 🚀 Integration with Oobeo

### Oobeo Reservation Import
When Oobeo sends reservation:
```json
{
  "guest_name": "Sarah Johnson",
  "room_number": "305",
  "confirmation": "MOXY-67890",
  "license_plate": "XYZ789",
  "vehicle_make": "BMW",
  "vehicle_model": "X5",
  "vehicle_color": "White",
  "check_in_date": "2024-12-14",
  "check_out_date": "2024-12-20",
  "hotel": "moxy"
}
```

**System creates reservation:**
```javascript
await hotelInOutService.createHotelReservation({
  guest_name: "Sarah Johnson",
  room_number: "305",
  hotel_confirmation: "MOXY-67890",
  license_plate: "XYZ789",
  vehicle_make: "BMW",
  vehicle_model: "X5",
  vehicle_color: "White",
  check_in_date: "2024-12-14",
  check_out_date: "2024-12-20",
  number_of_nights: 6,
  hotel_id: "HOTEL_MOXY",
  hotel_name: "Moxy Hotel",
  nightly_rate: 30.00,
  billing_method: "room_bill"
}, valetId);
```

**Reservation is now active** - guest is "in the system"

---

## 💳 Payment Options

### Require Paid Up-To-Date (Optional)
```javascript
// If hotel wants to require guests pay daily
if (reservation.payment_status !== 'paid_up_to_date') {
  // Calculate nights so far
  const nightsSoFar = calculateNightsSoFar(reservation.check_in_date);
  const amountDue = nightsSoFar * reservation.nightly_rate;

  if (reservation.amount_paid < amountDue) {
    return {
      success: false,
      error: 'PAYMENT_REQUIRED',
      message: `Payment required for ${nightsSoFar} nights ($${amountDue.toFixed(2)}). Current balance: $${(amountDue - reservation.amount_paid).toFixed(2)}`
    };
  }
}
```

### Tally at End (Default)
```javascript
// Default behavior - bill at checkout
// System calculates total when guest checks out
const total = reservation.number_of_nights * reservation.nightly_rate;
const tax = total * 0.09;
const grandTotal = total + tax;
```

---

## 🏨 Hotel-Specific Configurations

### Renaissance Hotel
```javascript
{
  hotel_id: 'HOTEL_RENAISSANCE',
  hotel_name: 'Renaissance Hotel',
  nightly_rate: 30.00,
  billing_method: 'hotel_invoice',
  require_paid_up_to_date: false,
  invoice_frequency: 'weekly'
}
```

### Moxy Hotel
```javascript
{
  hotel_id: 'HOTEL_MOXY',
  hotel_name: 'Moxy Hotel',
  nightly_rate: 30.00,
  billing_method: 'room_bill',
  require_paid_up_to_date: false,
  invoice_frequency: 'monthly'
}
```

### Heldrich Hotel
```javascript
{
  hotel_id: 'HOTEL_HELDRICH',
  hotel_name: 'Heldrich Hotel',
  nightly_rate: 30.00,
  billing_method: 'hotel_invoice',
  require_paid_up_to_date: false,
  invoice_frequency: 'bi-weekly'
}
```

---

## 📱 UI/UX Considerations

### License Plate Scan Result
**First Check-In:**
```
✅ WELCOME!
Sarah Johnson
Room 305
Moxy Hotel
3 nights @ $30/night

[Park Vehicle] button
Location: _________
```

**Going Out:**
```
🚗 DELIVERING VEHICLE
Sarah Johnson
Room 305
Currently Parked: Ground Level, B-8

[Deliver Vehicle] button
```

**Returning:**
```
👋 WELCOME BACK!
Sarah Johnson
Room 305
Trip #4
Moxy Hotel

[Park Vehicle] button
Location: _________
```

**Final Checkout:**
```
✅ CHECKOUT COMPLETE
Sarah Johnson
Room 305

3 nights @ $30/night = $90.00
Tax (9%): $8.10
Total: $98.10

8 total trips

[Print Receipt] [Email Receipt]
```

---

## 🎯 Business Benefits

### For Valets
- ✅ **No confusion** - system knows if guest is new or returning
- ✅ **Welcoming experience** - "Welcome back!" not "Check in again"
- ✅ **No duplicate tickets** - one reservation per stay
- ✅ **Fast recognition** - scan plate → instant info

### For Guests
- ✅ **Seamless experience** - come and go freely
- ✅ **No repeated check-ins** - system remembers them
- ✅ **Clear billing** - know exactly what they'll pay
- ✅ **Can add to room bill** - one charge at hotel checkout

### For Hotel
- ✅ **One invoice** - not 100 separate bills
- ✅ **Clear accounting** - all guests in one report
- ✅ **Guest satisfaction** - smooth valet experience
- ✅ **Revenue tracking** - see valet revenue by period

### For Us (ODV)
- ✅ **Efficient operations** - less ticket management
- ✅ **Clear billing** - hotel invoices paid reliably
- ✅ **Better analytics** - understand guest patterns
- ✅ **Scalable** - handle hotels with 100+ rooms

---

## 🚦 Next Steps

### 1. Database Migration
```bash
# Apply hotel in/out schema
supabase db push --file migrations/20241215000001_hotel_in_out_system.sql
```

### 2. Test with Sample Data
```javascript
// Create test reservation
const result = await hotelInOutService.createHotelReservation({
  guest_name: "Test Guest",
  room_number: "101",
  license_plate: "TEST123",
  check_in_date: "2024-12-20",
  check_out_date: "2024-12-22",
  hotel_id: "HOTEL_RENAISSANCE",
  hotel_name: "Renaissance Hotel"
}, "valet_001");

// Test check-in
await hotelInOutService.initialCheckIn("TEST123", "valet_001", "L1-A1");

// Test going out
await hotelInOutService.guestRequestsVehicle("TEST123", "valet_001");

// Test returning
await hotelInOutService.guestReturns("TEST123", "valet_001", "L1-A1");

// Test checkout
await hotelInOutService.finalCheckout("TEST123", "valet_001");
```

### 3. Build UI Screens
- Hotel Guest Check-In Screen
- License Plate Scanner with Recognition
- Guest Movement Screen (going out/returning)
- Guest Checkout Screen
- Hotel Invoice Screen
- Active Guests Dashboard

### 4. Integrate with Oobeo
- Import reservations from Oobeo
- Sync room numbers
- Update guest info

### 5. Train Valets
- How to recognize returning guests
- When to use "Welcome back!" vs "Welcome!"
- How to handle checkouts
- How to explain billing to guests

---

## 📞 Support

### For Technical Questions
- Review this document
- Check `HotelInOutService.js` for implementation details
- Check database migration for schema

### For Business Questions
- Hotel billing questions → Hotel accounting team
- Guest disputes → Hotel front desk
- Rate changes → Management approval

---

**Status:** READY FOR IMPLEMENTATION
**Next:** Apply database migration, build UI screens, test with Renaissance/Moxy/Heldrich
