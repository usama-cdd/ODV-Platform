# Complimentary Valet Guide

## 🎯 Overview

**Most locations offer complimentary valet** - guests don't pay, the location provides valet service as a courtesy.

This is the default behavior in GSeat Pro.

---

## 📱 User Interface

### Rate Cards Display

**Complimentary Rate (Most Common):**
```
┌─────────────────────────────────────────┐
│ Complimentary Valet             [✓]    │
│ STANDARD  [COMPLIMENTARY]               │
│                              FREE       │
└─────────────────────────────────────────┘
```

**Paid Rate (Less Common):**
```
┌─────────────────────────────────────────┐
│ Premium Valet                           │
│ VALET                                   │
│                            $25.00       │
└─────────────────────────────────────────┘
```

**VIP/Comp Rate:**
```
┌─────────────────────────────────────────┐
│ VIP Comp                                │
│ HOST PAY  [COMPLIMENTARY]               │
│                              FREE       │
└─────────────────────────────────────────┘
```

---

## ➕ Adding a Rate

### Complimentary Rate (Default)

**Form displays:**
```
Add New Rate
─────────────────────────────────────

Rate Name
[Complimentary Valet]

Complimentary (No Fee)              [✓ ON]
Guest does not pay - most locations

Rate Type
[STANDARD] [VALET] [HOST PAY]

[Cancel]  [Add Rate]
```

**When "Complimentary" is ON:**
- Amount field is hidden
- Amount automatically set to $0.00
- "FREE" displays on rate card

### Paid Rate

**Toggle "Complimentary" to OFF:**
```
Add New Rate
─────────────────────────────────────

Rate Name
[Premium Valet]

Complimentary (No Fee)              [✗ OFF]
Guest does not pay - most locations

Amount
[25.00]

Rate Type
[STANDARD] [✓ VALET] [HOST PAY]

[Cancel]  [Add Rate]
```

**When "Complimentary" is OFF:**
- Amount field appears
- Enter dollar amount
- "$XX.XX" displays on rate card

---

## 🏢 Common Scenarios

### Scenario 1: Casino/Restaurant (Standard)
```
Location: The Grille
Rate: Complimentary Valet
Amount: FREE
Type: STANDARD

Flow:
1. Guest arrives → Valet creates ticket
2. No payment required
3. Guest retrieves → No charge
4. Service tracked for location analytics
```

### Scenario 2: Special Event (Paid)
```
Location: The Grille (Event Night)
Rate: Event Parking
Amount: $10.00
Type: STANDARD

Flow:
1. Guest arrives → Valet creates ticket
2. $10.00 charged at drop-off or retrieval
3. Payment processed
4. Revenue tracked
```

### Scenario 3: VIP/Comp Guest (Host Pay)
```
Location: Casino VIP
Rate: VIP Comp
Amount: FREE
Type: HOST PAY

Flow:
1. VIP guest arrives → Valet creates ticket
2. No payment from guest
3. Location covers cost internally
4. Tracked separately for reporting
```

### Scenario 4: Multiple Destinations (Classifications)
```
Location: Shared Valet Stand
Classifications:
  - Firebirds (FREE, counting only)
  - La Grange (FREE, counting only)

Flow:
1. Guest arrives → "Which restaurant?"
2. Valet selects classification
3. No charge, but tracked separately
4. Reports show: Firebirds: 147 | La Grange: 89
```

---

## 🗄️ Database Structure

### Rates Table Fields

```sql
CREATE TABLE rates (
  -- Basic info
  name TEXT,                    -- "Complimentary Valet"
  amount DECIMAL(10,2),         -- 0.00 for complimentary

  -- Key attributes
  no_fee BOOLEAN DEFAULT true,  -- ✓ Most locations
  type TEXT,                    -- standard, valet, host_pay
  is_classification BOOLEAN,    -- For counting only

  -- Status
  is_active BOOLEAN
);
```

### Attribute Combinations

| Scenario | no_fee | amount | is_classification | Display |
|----------|--------|--------|-------------------|---------|
| Complimentary Valet | ✓ | $0.00 | ✗ | FREE + COMPLIMENTARY badge |
| Paid Valet | ✗ | $15.00 | ✗ | $15.00 |
| Host Pay Comp | ✓ | $0.00 | ✗ | FREE + COMPLIMENTARY badge |
| Classification | ✗ | $0.00 | ✓ | (Shows in Classifications tab only) |

---

## 📊 Reports & Analytics

### Complimentary vs Paid Tracking

**Even though complimentary valet is FREE, the system tracks:**
- Number of vehicles served
- Service times
- Peak hours
- Valet performance
- Location capacity

**Example Report:**
```
Location: The Grille
Period: October 2025

Rate: Complimentary Valet (FREE)
Vehicles Served: 2,347
Revenue: $0.00
Average Service Time: 4.2 minutes
Peak Hour: 7:00 PM - 8:00 PM

Rate: Event Parking ($10.00)
Vehicles Served: 89
Revenue: $890.00
Average Service Time: 6.5 minutes
Peak Hour: 6:00 PM - 7:00 PM

Total Vehicles: 2,436
Total Revenue: $890.00
```

---

## 🎛️ Configuration Tips

### Setting Up a New Location

**Default (Recommended for most):**
1. Tap location header → Configuration
2. Rates tab → Default "Complimentary Valet" already active ✓
3. No action needed!

**If Location Charges for Parking:**
1. Tap location header → Configuration
2. Rates tab → Add New Rate
3. Enter name (e.g., "Standard Parking")
4. Toggle "Complimentary" to OFF
5. Enter amount (e.g., 15.00)
6. Tap "Add Rate"
7. Select new rate as active ✓

### Multiple Rate Strategy

**Have both complimentary AND paid rates:**
```
Rates at Location:
├── Complimentary Valet (FREE) ✓ Active
├── Premium Valet ($25.00)
└── Event Parking ($10.00)

Usage:
- Normal operations → Use Complimentary (default)
- VIP guest → Switch to Premium
- Special event → Switch to Event Parking
```

---

## 💡 Best Practices

### For Valets

1. **Default is Complimentary** - Most tickets will be FREE
2. **Don't ask for payment** - Unless rate shows a dollar amount
3. **Focus on service** - Speed and hospitality matter more than payment
4. **Use classifications** - When multiple restaurants share valet stand

### For Managers

1. **Keep complimentary as default** - Matches guest expectations
2. **Add paid rates only when needed** - Special events, premium service
3. **Use host pay for comps** - VIP, casino players, special arrangements
4. **Review reports regularly** - Track service volume even when free

### For System Admins

1. **Default rate is FREE** - Migration creates "Complimentary Valet $0.00"
2. **RLS policies allow all authenticated users** - Valets can view/select rates
3. **Audit trail maintained** - All rate changes logged with timestamps
4. **Configurable per location** - Each location has independent rate setup

---

## 🔧 Technical Notes

### Default Migration Behavior

```sql
-- Creates "Complimentary Valet" for all existing locations
INSERT INTO rates (location_id, client_id, name, amount, no_fee)
VALUES (location.id, location.client_id, 'Complimentary Valet', 0.00, true);
```

### Rate Selection Logic

```javascript
// When creating a ticket:
if (rate.no_fee || rate.is_classification) {
  ticket.amount = 0.00;
  ticket.requires_payment = false;
} else {
  ticket.amount = rate.amount;
  ticket.requires_payment = true;
}
```

### Visual Indicators

```javascript
// Rate card styling:
{rate.no_fee && (
  <>
    <Badge>COMPLIMENTARY</Badge>
    <Amount style={green}>FREE</Amount>
  </>
)}

{!rate.no_fee && (
  <Amount style={gold}>${rate.amount}</Amount>
)}
```

---

## 🚀 Future Enhancements

### Planned Features

1. **Conditional Rates** - Based on time of day, day of week
2. **Member Discounts** - Casino players, frequent guests
3. **Surge Pricing** - Peak hours, special events
4. **Package Deals** - Dinner + parking bundles
5. **Mobile Payment Integration** - For paid valet locations

### Coming Soon

- **Rate schedules** - Automatically switch rates by time
- **Dynamic pricing** - Based on demand
- **Guest loyalty program** - Track frequent users
- **Multi-currency support** - International locations

---

*Remember: Complimentary valet is the norm. The system is designed around this reality - FREE is the default, paid is the exception.*
