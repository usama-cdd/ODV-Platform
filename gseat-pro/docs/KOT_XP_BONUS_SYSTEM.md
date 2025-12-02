# KOT (Knights of the Table) XP Bonus System

**Status:** Designed but not yet implemented
**Created:** October 20, 2025
**Badge System:** ✅ Complete (badge definitions, assignments, UI display)
**XP Calculation:** ⏳ Pending implementation

## Overview

Knights of the Table (KOT) are account managers who receive a +10 XP bonus for every assignment they complete at their managed client locations during their tenure as KOT.

## Badge System (Completed)

### Badge Definition
- **Badge Type:** `kot-manager`
- **Icon:** ♞ (knight chess piece - U+265E)
- **Name:** Knight of the Table
- **Category:** leadership
- **Rarity:** legendary
- **Base XP Value:** 500 (one-time award when badge is assigned)
- **Color:** #DAA520 (golden)

### Badge Metadata
```json
{
  "xp_bonus_per_assignment": 10,
  "display_priority": 1,
  "show_in_profile": true
}
```

### Database Schema
```sql
-- Badge definition created in badge_definitions table
SELECT * FROM badge_definitions WHERE badge_type = 'kot-manager';

-- Badge assignments (who has KOT badge)
SELECT * FROM badge_assignments
WHERE badge_type = 'kot-manager'
  AND is_active = true;
```

### Migration Applied
Migration: `create_kot_badge_with_definition_id`
- Created badge definition with all metadata
- Auto-assigned badges to all valets with `bubble_user_type = 'Kot'`
- Assignment context includes migration reason and original bubble role

### Current KOT Badge Holders
- Ryan Grover (Level 64 "🐐 GOAT", 61,430 XP)
- Rafael Cruz (Level 58 "🔬 Parkologist", 42,014 XP)
- Additional valets with `bubble_user_type = 'Kot'` in attributes

## XP Bonus Implementation (Pending)

### Requirements

The +10 XP bonus should be applied when:
1. Valet has an active `kot-manager` badge (`badge_assignments.is_active = true`)
2. Assignment is completed (`status = 'completed'` or `'approved'`)
3. Assignment is for a client the valet manages (needs KOT-client mapping)

### Implementation Locations

#### 1. Assignment Completion Logic
**File:** `/services/AssignmentService.js` (or wherever assignment XP is calculated)

**Current Flow (estimated):**
```javascript
// When assignment is marked as completed
const baseXP = calculateAssignmentXP(assignment);
await awardXP(valetId, baseXP);
```

**Updated Flow (to implement):**
```javascript
// When assignment is marked as completed
const baseXP = calculateAssignmentXP(assignment);

// Check for KOT bonus
const kotBonus = await calculateKOTBonus(valetId, assignment.client_id);

// Award total XP
const totalXP = baseXP + kotBonus;
await awardXP(valetId, totalXP, {
  base: baseXP,
  kotBonus: kotBonus,
  reason: kotBonus > 0 ? 'KOT bonus applied' : null
});
```

#### 2. KOT Bonus Calculation Service
**File:** Create `/services/KOTBonusService.js`

```javascript
/**
 * KOT (Knights of the Table) Bonus Service
 * Calculates +10 XP bonus for account managers completing assignments
 */
import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

class KOTBonusService {
  /**
   * Check if valet gets KOT bonus for this assignment
   * @param {string} valetId - Valet ID
   * @param {string} clientId - Client ID from assignment
   * @returns {Promise<number>} XP bonus (0 or 10)
   */
  static async calculateKOTBonus(valetId, clientId) {
    try {
      // Check if valet has active KOT badge
      const { data: badge, error: badgeError } = await supabase
        .from('badge_assignments')
        .select('badge_definition_id, badge_type')
        .eq('valet_id', valetId)
        .eq('badge_type', 'kot-manager')
        .eq('is_active', true)
        .maybeSingle();

      if (badgeError || !badge) {
        logger.debug(`No active KOT badge for valet ${valetId}`);
        return 0;
      }

      // Check if valet manages this client
      // TODO: Implement client management mapping
      // This may require a new table: kot_client_assignments
      // or could use existing rosters table with a kot_manager flag

      const isClientManager = await this.isKOTForClient(valetId, clientId);

      if (isClientManager) {
        logger.info(`✨ KOT bonus: +10 XP for valet ${valetId} at client ${clientId}`);
        return 10;
      }

      return 0;
    } catch (error) {
      logger.error('Error calculating KOT bonus:', error);
      return 0; // Fail gracefully, don't block XP award
    }
  }

  /**
   * Check if valet is KOT (account manager) for a specific client
   * @param {string} valetId - Valet ID
   * @param {string} clientId - Client ID
   * @returns {Promise<boolean>}
   */
  static async isKOTForClient(valetId, clientId) {
    try {
      // OPTION A: Use rosters table with added kot_manager column
      const { data, error } = await supabase
        .from('rosters')
        .select('id, kot_manager')
        .eq('valet_id', valetId)
        .eq('client_id', clientId)
        .eq('is_active', true)
        .maybeSingle();

      if (error) throw error;
      return data?.kot_manager === true;

      // OPTION B: Create new kot_client_assignments table
      // const { data, error } = await supabase
      //   .from('kot_client_assignments')
      //   .select('id')
      //   .eq('valet_id', valetId)
      //   .eq('client_id', clientId)
      //   .eq('is_active', true)
      //   .gte('tenure_start', new Date().toISOString()) // Active tenure
      //   .or(`tenure_end.is.null,tenure_end.gte.${new Date().toISOString()}`)
      //   .maybeSingle();
      //
      // if (error) throw error;
      // return !!data;

    } catch (error) {
      logger.error('Error checking KOT client relationship:', error);
      return false;
    }
  }

  /**
   * Get KOT bonus history for a valet
   * @param {string} valetId - Valet ID
   * @param {number} limit - Number of records to return
   * @returns {Promise<Array>} Array of bonus awards
   */
  static async getKOTBonusHistory(valetId, limit = 50) {
    try {
      // Query XP history where kot_bonus > 0
      // This assumes XP history tracks bonus breakdown
      const { data, error } = await supabase
        .from('xp_history')
        .select('*')
        .eq('valet_id', valetId)
        .gt('kot_bonus', 0)
        .order('awarded_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      logger.error('Error fetching KOT bonus history:', error);
      return [];
    }
  }
}

export default KOTBonusService;
```

#### 3. Database Schema Changes Needed

**Option A: Add column to existing rosters table**
```sql
-- Add kot_manager flag to rosters table
ALTER TABLE rosters
ADD COLUMN kot_manager BOOLEAN DEFAULT false;

-- Create index for performance
CREATE INDEX idx_rosters_kot_manager
ON rosters(valet_id, client_id, kot_manager)
WHERE is_active = true;

-- Migrate existing KOT relationships
UPDATE rosters r
SET kot_manager = true
FROM valets v
WHERE r.valet_id = v.id
  AND v.attributes->>'bubble_user_type' = 'Kot'
  AND r.is_active = true;
```

**Option B: Create dedicated KOT assignments table**
```sql
-- Create KOT client assignments table
CREATE TABLE kot_client_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  valet_id UUID NOT NULL REFERENCES valets(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  tenure_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tenure_end TIMESTAMPTZ, -- NULL = currently active
  is_active BOOLEAN DEFAULT true,
  assignment_context JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT unique_active_kot_client UNIQUE (valet_id, client_id, is_active)
);

-- Indexes
CREATE INDEX idx_kot_assignments_valet ON kot_client_assignments(valet_id);
CREATE INDEX idx_kot_assignments_client ON kot_client_assignments(client_id);
CREATE INDEX idx_kot_assignments_active ON kot_client_assignments(valet_id, client_id)
  WHERE is_active = true;

-- RLS policies
ALTER TABLE kot_client_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view KOT assignments"
ON kot_client_assignments FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Only admins can modify KOT assignments"
ON kot_client_assignments FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM badge_assignments
    WHERE valet_id = auth.uid()
      AND badge_type IN ('admin-access', 'council-member')
      AND is_active = true
  )
);
```

#### 4. XP History Tracking

Update XP history table to track bonus breakdown:

```sql
-- Add columns to xp_history (or create new columns)
ALTER TABLE xp_history
ADD COLUMN base_xp INTEGER,
ADD COLUMN kot_bonus INTEGER DEFAULT 0,
ADD COLUMN other_bonuses JSONB;

-- Track KOT bonuses in assignment completion
INSERT INTO xp_history (
  valet_id,
  source_type,
  source_id,
  xp_amount,
  base_xp,
  kot_bonus,
  description
) VALUES (
  $valetId,
  'assignment_completion',
  $assignmentId,
  $totalXP,
  $baseXP,
  $kotBonus,
  'Assignment completed' || (CASE WHEN $kotBonus > 0 THEN ' (+10 KOT bonus)' ELSE '' END)
);
```

## UI/UX Considerations

### Badge Display (Completed)
- ✅ ProfileHeader.jsx shows ♞ badge in user profile
- ✅ Badge appears in badges row with other achievements
- ✅ Badge map correctly configured with knight symbol

### Future Enhancements
1. **XP Award Notification:** Show "+10 KOT BONUS" when assignment is completed
2. **KOT Dashboard:** Track total bonus XP earned as account manager
3. **Client Assignment UI:** Allow admins to assign/remove KOT status for clients
4. **Analytics:** "KOT Performance" showing assignments completed, bonus XP earned, client satisfaction

## Testing Checklist

When implementing the XP bonus system:

- [ ] Create test assignment for Ryan Grover at one of his managed clients
- [ ] Complete assignment and verify +10 bonus is awarded
- [ ] Check XP history shows base XP + kot_bonus separately
- [ ] Verify bonus NOT awarded for non-managed clients
- [ ] Verify bonus NOT awarded if KOT badge is inactive
- [ ] Test tenure_end logic (bonus stops when KOT tenure ends)
- [ ] Verify Rafael Cruz also receives bonuses correctly
- [ ] Check that total_xp in valets table updates correctly
- [ ] Verify level progression reflects bonus XP
- [ ] Test notification/toast shows "+10 KOT BONUS" message

## Migration Path

1. **Phase 1: Database Schema** (Pick Option A or B above)
   - Add kot_manager column to rosters, OR
   - Create kot_client_assignments table
   - Migrate existing KOT relationships from bubble data

2. **Phase 2: Service Layer**
   - Create KOTBonusService.js
   - Update assignment completion logic to call calculateKOTBonus()
   - Update XP history tracking to store bonus breakdown

3. **Phase 3: UI Updates**
   - Show "+10 KOT BONUS" in assignment completion notification
   - Add KOT dashboard/stats (optional)
   - Add admin UI for managing KOT-client assignments (optional)

4. **Phase 4: Testing & Deployment**
   - Test with Ryan and Rafael's accounts
   - Verify XP calculations are correct
   - Deploy to production
   - Monitor for any issues

## Current Status Summary

**✅ Completed:**
- Badge definition created in database
- Badges assigned to all KOT users (Ryan, Rafael, others)
- Badge displayed in ProfileHeader with ♞ symbol
- BadgePermissionService recognizes KOT badges
- Metadata documents +10 XP bonus specification

**⏳ Pending:**
- Client management mapping (rosters or new table)
- XP bonus calculation in assignment completion
- XP history tracking with bonus breakdown
- UI notifications for bonus awards
- Admin tools for managing KOT assignments

## References

- Badge migration: `supabase/migrations/[timestamp]_create_kot_badge_with_definition_id.sql`
- Badge service: `/services/BadgePermissionService.js`
- Profile display: `/components/common/ProfileHeader.jsx`
- Badge system docs: See `/docs/BADGE_SYSTEM.md` (if exists)

---

**Notes:**
- The +10 bonus is per assignment, not per hour
- Bonus is only for assignments at clients the valet manages
- KOT tenure is tracked via badge active status + client assignments
- Bonus should be clearly visible to incentivize account management excellence
