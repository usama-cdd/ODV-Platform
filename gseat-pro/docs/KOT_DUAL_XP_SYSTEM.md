# KOT Dual XP Tracking System

**Status:** ✅ Fully Implemented (Database + UI)
**Created:** October 21, 2025
**Database Migration:** `create_kot_xp_separate_tracking_system`

## Overview

Knights of the Table (KOTs) are account managers who earn XP through two separate channels:
1. **Valet XP** (`total_xp`) - Earned from doing valet parking work
2. **KOT XP** (`kot_xp`) - Earned from managing client accounts

**Both XP pools combine for overall level progression**, rewarding KOTs who work their own accounts.

---

## System Architecture

### Database Schema

#### Valets Table (Updated)
```sql
ALTER TABLE valets
ADD COLUMN kot_xp INTEGER DEFAULT 0;

-- Columns:
-- total_xp: Valet operations XP (everyone earns this)
-- kot_xp: KOT management bonus XP (KOTs only)
-- level: Cached level (updated periodically, not source of truth)
```

#### KOT Client Assignments Table (New)
```sql
CREATE TABLE kot_client_assignments (
  id UUID PRIMARY KEY,
  valet_id UUID REFERENCES valets(id),
  client_id UUID REFERENCES clients(id),

  assigned_at TIMESTAMPTZ,
  tenure_start TIMESTAMPTZ,
  tenure_end TIMESTAMPTZ, -- NULL = currently active
  is_active BOOLEAN,

  bubble_kot_id TEXT, -- Original Bubble ID
  migration_source TEXT,
  assignment_context JSONB,

  CONSTRAINT unique_active_kot_client UNIQUE (valet_id, client_id)
);

-- Supports many-to-many: Multiple KOTs can manage same client
```

#### KOT XP History Table (New)
```sql
CREATE TABLE kot_xp_history (
  id UUID PRIMARY KEY,
  valet_id UUID REFERENCES valets(id),

  kot_xp_amount INTEGER NOT NULL,
  source_type TEXT, -- 'assignment_completion', 'client_satisfaction'
  source_id UUID, -- assignment_id

  client_id UUID REFERENCES clients(id),
  description TEXT,
  metadata JSONB,

  awarded_at TIMESTAMPTZ
);
```

---

## XP Attribution Rules

### Scenario 1: KOT Completes Assignment at THEIR Managed Client
```
Example: Ryan Grover completes valet shift at Lambertville House (he manages this client)

Awards:
- +10 total_xp (Valet work)
- +10 kot_xp (Account management)
- Combined: +20 XP towards leveling

Rationale: Double credit for maintaining own accounts
```

### Scenario 2: KOT Completes Assignment at SOMEONE ELSE's Client
```
Example: Ryan Grover completes shift at Porsche Princeton (Rafael's client)

Awards:
- +10 total_xp (Valet work)
- +0 kot_xp (Not his account)
- Combined: +10 XP towards leveling

Rationale: Standard valet XP only
```

### Scenario 3: Regular Valet Completes Assignment
```
Example: Regular valet completes shift at any client

Awards:
- +10 total_xp (Valet work)
- +0 kot_xp (Not a KOT)
- Combined: +10 XP towards leveling

Rationale: Equal pay for equal work
```

---

## Level Calculation

**Formula:** `level = LevelingService.calculateLevel(total_xp + kot_xp)`

### ProfileHeader.jsx Implementation
```javascript
// Load from database
const totalXP = valetData?.total_xp || 0; // Valet work
const kotXP = valetData?.kot_xp || 0; // Management bonus
const combinedXP = totalXP + kotXP; // For leveling

// Calculate level from combined XP
const levelData = LevelingService.calculateLevel(combinedXP);

// Display
console.log(`Level ${levelData.level} ${levelData.title}`);
// Ryan: 61,430 valet XP + 0 kot XP = Level 64 "🐐 GOAT"
```

---

## Current KOT Assignments (Migrated from Bubble)

**Total:** 35 KOTs managing 152 clients

### Top 10 KOTs by Managed Clients:

1. **Scott Long** - 61 clients
   - Hospitals, country clubs, events
   - Email: scott@opendoorvalet.com
   - Valet XP: 35,241 | KOT XP: 0

2. **Doug (ODV Legend)** - 20 clients
   - Restaurants, Peddler's Village, arts venues
   - Email: doug@opendoorvalet.com
   - Valet XP: 55,563 | KOT XP: 0

3. **Stephen Chunko** - 16 clients
   - Country clubs, waterfront venues
   - Email: steve.chunko@opendoorvalet.com
   - Valet XP: 39,602 | KOT XP: 0

4. **Sean McHugh** - 12 clients
   - Wineries, breweries, restaurants
   - Email: sean@opendoorvalet.com
   - Valet XP: 42,882 | KOT XP: 0

5. **Antonio Rogers** - 10 clients
   - Bucks County Playhouse, distilleries, hotels
   - Email: antonio.rogers@opendoorvalet.com
   - Valet XP: 78,347 | KOT XP: 0

6. **Christopher Hrabar** - 10 clients
   - Bistros, theatres, steakhouses
   - Email: chris@opendoorvalet.com
   - Valet XP: 3,721 | KOT XP: 0

7. **Feliks Golikov** - 4 clients
   - Logan Inn, Mansion Inn, Nurture Spa
   - Email: feliks@opendoorvalet.com
   - Valet XP: 28,837 | KOT XP: 0

8. **Ryan Grover** - 4 clients
   - Lambertville area restaurants
   - Email: ryan.grover@opendoorvalet.com
   - Valet XP: 61,430 | KOT XP: 0

9. **Rafael Cruz** - 1 client
   - Porsche Princeton
   - Email: rafael@opendoorvalet.com
   - Valet XP: 42,014 | KOT XP: 0

10. **Emanuel Gerald** - 2 clients
    - Gasper's Landscaping, Terrain Cafe
    - Email: mannyg@opendoorvalet.com
    - Valet XP: 65,470 | KOT XP: 0

---

## Implementation Guide

### When Assignment is Completed

**Step 1: Award Base Valet XP (Always)**
```javascript
const baseValetXP = 10; // Standard XP for completing assignment

await supabase
  .from('valets')
  .update({ total_xp: valetData.total_xp + baseValetXP })
  .eq('id', valetId);

// Record in xp_history
await supabase.from('xp_history').insert({
  valet_id: valetId,
  source_type: 'assignment_completion',
  source_id: assignmentId,
  xp_amount: baseValetXP,
  description: 'Assignment completed'
});
```

**Step 2: Check for KOT Bonus**
```javascript
// Check if valet is KOT for this client
const { data: kotAssignment } = await supabase
  .from('kot_client_assignments')
  .select('id')
  .eq('valet_id', valetId)
  .eq('client_id', assignment.client_id)
  .eq('is_active', true)
  .maybeSingle();

if (kotAssignment) {
  // Award KOT bonus
  const kotBonusXP = 10;

  await supabase
    .from('valets')
    .update({ kot_xp: valetData.kot_xp + kotBonusXP })
    .eq('id', valetId);

  // Record in kot_xp_history
  await supabase.from('kot_xp_history').insert({
    valet_id: valetId,
    kot_xp_amount: kotBonusXP,
    source_type: 'assignment_completion',
    source_id: assignmentId,
    client_id: assignment.client_id,
    description: `KOT bonus for managing ${clientName}`,
    metadata: { assignment_id: assignmentId }
  });

  console.log(`✨ KOT Bonus: +${kotBonusXP} KOT XP for ${valetName}`);
}
```

**Step 3: Calculate New Level**
```javascript
// Reload valet data
const { data: updatedValet } = await supabase
  .from('valets')
  .select('total_xp, kot_xp, level')
  .eq('id', valetId)
  .single();

const combinedXP = updatedValet.total_xp + updatedValet.kot_xp;
const newLevelData = LevelingService.calculateLevel(combinedXP);

// Update cached level if changed
if (newLevelData.level !== updatedValet.level) {
  await supabase
    .from('valets')
    .update({ level: newLevelData.level })
    .eq('id', valetId);

  console.log(`🎉 Level Up! ${valetName} is now Level ${newLevelData.level} ${newLevelData.title}`);
}
```

---

## UI Display Patterns

### Profile Card (ProfileHeader.jsx)
```javascript
// Load combined XP
const totalXP = valetData?.total_xp || 0;
const kotXP = valetData?.kot_xp || 0;
const combinedXP = totalXP + kotXP;

// Calculate level
const levelData = LevelingService.calculateLevel(combinedXP);

// Display
<Text>Level {levelData.level}</Text>
<Text>{levelData.title}</Text>
<Text>{Math.floor(combinedXP / 1000)}K XP</Text>

// Optional: Show breakdown
<Text style={styles.xpBreakdown}>
  Valet: {totalXP} | KOT: {kotXP}
</Text>
```

### Leaderboards
```javascript
// Option 1: Combined XP Leaderboard (Overall)
SELECT
  name,
  (total_xp + kot_xp) as combined_xp,
  total_xp,
  kot_xp
FROM valets
ORDER BY combined_xp DESC
LIMIT 50;

// Option 2: Separate Leaderboards
-- Valet Operations Leaderboard
SELECT name, total_xp FROM valets ORDER BY total_xp DESC;

-- KOT Management Leaderboard
SELECT name, kot_xp FROM valets WHERE kot_xp > 0 ORDER BY kot_xp DESC;
```

---

## Benefits of Dual XP System

### 1. **Fair Tracking**
- Separates parking skills from management skills
- Both contribute to overall progression

### 2. **Incentivizes KOTs to Work Own Accounts**
- Double XP when working managed clients
- Maintains client relationships through hands-on work

### 3. **Analytics & Recognition**
```
Who are the best valets? → Sort by total_xp
Who are the best account managers? → Sort by kot_xp
Who are the top performers overall? → Sort by (total_xp + kot_xp)
```

### 4. **Scalable Bonus Structure**
Future enhancements can add more KOT bonuses:
- Client retention bonus (+5 kot_xp per month)
- Client satisfaction bonus (+20 kot_xp for 5-star rating)
- Revenue milestone bonus (+50 kot_xp per $10k in billing)

---

## Migration Summary

**Date:** October 21, 2025
**Migration:** `create_kot_xp_separate_tracking_system`

**Created:**
- `kot_xp` column in valets table
- `kot_client_assignments` table (152 assignments)
- `kot_xp_history` table (for future bonus tracking)

**Migrated:**
- 152 KOT-client relationships from `clients.attributes->kot_email`
- Supports many-to-many (multiple KOTs per client)
- All assignments marked as currently active

**Updated:**
- ProfileHeader.jsx to load and display combined XP
- Level calculation uses (total_xp + kot_xp)

---

## Future Enhancements

### 1. KOT Dashboard
```javascript
// Show KOT-specific metrics
<View style={styles.kotDashboard}>
  <Text>Managed Clients: {managedClientCount}</Text>
  <Text>KOT XP Earned: {kot_xp}</Text>
  <Text>Average Client Satisfaction: {avgRating}</Text>
  <Text>Total Client Revenue: ${totalRevenue}</Text>
</View>
```

### 2. Team Management Bonus
```javascript
// Award KOT small bonus when other valets work their accounts
if (assignmentValet !== kot && clientKOT) {
  await awardKOTXP(clientKOT.valet_id, 2, 'team_management');
}
```

### 3. Client Satisfaction Bonuses
```javascript
// After client gives 5-star rating
if (rating >= 5) {
  const { data: kot } = await getClientKOT(clientId);
  if (kot) {
    await awardKOTXP(kot.valet_id, 20, 'client_satisfaction');
  }
}
```

### 4. Progressive KOT Leveling
```
KOT Level 1 (0-500 kot_xp): "♞ Knight Squire"
KOT Level 2 (500-1500 kot_xp): "♞ Knight"
KOT Level 3 (1500-5000 kot_xp): "♞ Knight Commander"
KOT Level 4 (5000+ kot_xp): "♞ Grand Master"
```

---

## Testing Checklist

- [x] Database migration applied successfully
- [x] kot_xp column added to valets table
- [x] kot_client_assignments table created with 152 records
- [x] ProfileHeader loads kot_xp from database
- [x] ProfileHeader calculates combined XP correctly
- [x] Level displayed based on combined XP
- [ ] Award kot_xp when KOT completes assignment at managed client
- [ ] Verify kot_xp_history records are created
- [ ] Test leaderboard queries (combined, valet, kot)
- [ ] Verify no kot_xp awarded when KOT works non-managed client
- [ ] Verify no kot_xp awarded to non-KOTs

---

## References

- KOT Badge System: `/docs/KOT_XP_BONUS_SYSTEM.md`
- Badge Permissions: `/services/BadgePermissionService.js`
- Leveling Service: `/services/LevelingService.js`
- Profile Header: `/components/common/ProfileHeader.jsx`
- Database Migration: `supabase/migrations/create_kot_xp_separate_tracking_system.sql`

---

**Summary:**
- ✅ Database schema complete
- ✅ 152 KOT-client assignments migrated
- ✅ ProfileHeader updated for combined XP leveling
- ⏳ Assignment completion logic pending (awards kot_xp bonuses)
- ⏳ UI enhancements pending (show XP breakdown, KOT dashboard)

**Next Steps:** Implement kot_xp bonus logic in assignment completion flow
