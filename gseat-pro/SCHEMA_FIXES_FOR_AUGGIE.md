# Database Schema Discrepancies - For Auggie CLI

**Date:** October 14, 2025
**Context:** GSeat Pro running in emulator, experiencing database schema mismatches

## Critical Schema Issues

### 1. Missing Column: `valets.name`
**Error:**
```
column valets.name does not exist
```

**Impact:** User profile loading fails completely
**Frequency:** Every profile load attempt
**Priority:** 🔴 CRITICAL

**Action Needed:**
- Add `name` column to `valets` table
- OR update queries to use correct column name (maybe `full_name` or `first_name`/`last_name`)
- Check BadgeService, UnifiedBadgeService, or any service querying valet profiles

---

### 2. Missing Column: `phone_lines.status`
**Error:**
```
column phone_lines.status does not exist
```

**Impact:** Phone system completely broken
**Frequency:** Every phone data fetch
**Priority:** 🔴 CRITICAL

**Action Needed:**
- Add `status` column to `phone_lines` table
- Define valid statuses (likely: 'available', 'busy', 'offline', 'ringing')
- Update PhoneMonitoringService queries

---

### 3. Tickets Check Constraint Violation
**Error:**
```
new row for relation "tickets" violates check constraint "tickets_status_check"
```

**Impact:** Cannot update ticket status to certain values
**Frequency:** When marking tickets as "ready"
**Priority:** 🟡 HIGH

**Action Needed:**
- Review `tickets_status_check` constraint definition
- Verify allowed status values match application logic
- Possible status mismatch between code and DB constraint

---

### 4. Foreign Key Constraint Violation
**Error:**
```
insert or update on table "tickets" violates foreign key constraint "tickets_marked_ready_by_fkey"
Key (marked_ready_by)=(9cb18689-659a-4cdb-a897-b5abacf7538f) is not present in table "valets"
```

**Impact:** Cannot mark tickets as ready
**Priority:** 🟡 HIGH

**Action Needed:**
- Ensure valet ID exists before marking ticket as ready
- OR make `marked_ready_by` nullable
- OR add proper user/valet creation flow

---

## Recommended Approach

### Option 1: Quick Fix (Add Missing Columns)
```sql
-- Add name column to valets
ALTER TABLE valets ADD COLUMN IF NOT EXISTS name TEXT;

-- Populate from existing data
UPDATE valets SET name = COALESCE(first_name || ' ' || last_name, email) WHERE name IS NULL;

-- Add status column to phone_lines
ALTER TABLE phone_lines ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'available';
ALTER TABLE phone_lines ADD CONSTRAINT phone_lines_status_check
  CHECK (status IN ('available', 'busy', 'offline', 'ringing'));
```

### Option 2: Schema Audit (Recommended)
1. Run full schema comparison between:
   - Production Supabase schema
   - Application expectations (queries/models)
2. Generate migration to sync them
3. Update application code to match production schema

---

## Files to Check

### Services Querying Valets
- `services/BadgeService.js`
- `services/UnifiedBadgeService.js`
- `services/TemporaryBricksOSService.js`
- Any service with `.select('*, valets(name)')`

### Services Querying Phone Lines
- `services/PhoneMonitoringService.js`
- `services/PhoneService.js`
- `screens/phone/PhoneHomeScreen.jsx`
- `screens/phone/EnhancedPhoneHomeScreen.jsx`

### Tickets Status Logic
- `services/TicketRoleService.js`
- Check `supabase/migrations/*` for tickets_status_check definition

---

## Auggie Tasks

1. **Analyze Current Schema**
   ```bash
   # Get current production schema
   supabase db dump --schema public > current_schema.sql
   ```

2. **Identify All Mismatches**
   - Search codebase for SQL queries
   - Compare column references vs actual schema
   - Generate comprehensive mismatch report

3. **Create Migration**
   - Add missing columns
   - Update constraints
   - Ensure backward compatibility

4. **Verify Fixes**
   - Test all affected queries
   - Ensure no breaking changes
   - Update TypeScript types if needed

---

## Success Criteria
✅ User profiles load without errors
✅ Phone system displays status correctly
✅ Tickets can be marked as "ready"
✅ All foreign key relationships valid
✅ No schema-related errors in logcat

---

**Next Steps:**
Pass this to Auggie CLI with: `auggie fix-schema-discrepancies SCHEMA_FIXES_FOR_AUGGIE.md`
