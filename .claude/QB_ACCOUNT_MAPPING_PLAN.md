# QuickBooks Account Mapping Plan
**ODV Platform | Chart of Accounts Migration**
**Date:** October 31, 2025

---

## MAPPING STRATEGY: 9 QB Accounts → 4 ODV COA Accounts

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      CURRENT QB STRUCTURE (Messy)                           │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  [59]  Valet:Restaurant Valet        (377 invoices)                        │
│  [119] Valet:Hotel Sales             (137 invoices)                        │
│  [25]  Valet:BCPH                     (10 invoices)                        │
│  [98]  Valet (generic)                 (3 invoices)                        │
│  ├─── All core valet services                                              │
│  │                                                                          │
│  [61]  Valet:Event Venue             (134 invoices)                        │
│  [58]  Valet:Private Events           (10 invoices)                        │
│  ├─── Event-specific valet                                                 │
│  │                                                                          │
│  [68]  Non-Valet:Parking Management    (9 invoices)                        │
│  ├─── Premium parking services                                             │
│  │                                                                          │
│  [249] Non-Valet:Shuttle:Tesla Model X (14 invoices)                       │
│  [96]  Non-Valet:Shuttle               (1 invoice)                         │
│  └─── Non-valet services                                                   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                    ↓ CONSOLIDATE
┌─────────────────────────────────────────────────────────────────────────────┐
│                   CORRECT ODV COA STRUCTURE (Clean)                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  [4100] Valet Services Revenue                                             │
│         ├─ Restaurant Valet (377 inv)                                      │
│         ├─ Hotel Sales (137 inv)                                           │
│         ├─ BCPH (10 inv)                                                   │
│         └─ Generic Valet (3 inv)                                           │
│         SUBTOTAL: 527 invoices (76% of revenue)                            │
│                                                                             │
│  [4120] Event Parking Revenue                                              │
│         ├─ Event Venue (134 inv)                                           │
│         └─ Private Events (10 inv)                                         │
│         SUBTOTAL: 144 invoices (21% of revenue)                            │
│                                                                             │
│  [4110] Premium Parking Revenue                                            │
│         └─ Parking Management (9 inv)                                      │
│         SUBTOTAL: 9 invoices (1% of revenue)                               │
│                                                                             │
│  [4200] Other Income                                                       │
│         ├─ Shuttle:Tesla Model X (14 inv)                                  │
│         └─ Shuttle (1 inv)                                                 │
│         SUBTOTAL: 15 invoices (2% of revenue)                              │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## DETAILED MAPPING TABLE

| # | QB Account ID | QB Account Name | Invoices | % | → | ODV Account | Confidence | Auto-Migrate? |
|---|---------------|-----------------|----------|---|---|-------------|------------|---------------|
| 1 | 59 | Valet:Restaurant Valet | 377 | 54.2% | → | 4100 Valet Services Revenue | 95% | ✅ YES |
| 2 | 119 | Valet:Hotel Sales | 137 | 19.7% | → | 4100 Valet Services Revenue | 95% | ✅ YES |
| 3 | 61 | Valet:Event Venue | 134 | 19.3% | → | 4120 Event Parking Revenue | 90% | ✅ YES |
| 4 | 249 | Non-Valet:Shuttle:Tesla Model X | 14 | 2.0% | → | 4200 Other Income | 85% | ⚠️ REVIEW |
| 5 | 25 | Valet:BCPH | 10 | 1.4% | → | 4100 Valet Services Revenue | 95% | ✅ YES |
| 6 | 58 | Valet:Private Events | 10 | 1.4% | → | 4120 Event Parking Revenue | 90% | ✅ YES |
| 7 | 68 | Non-Valet:Parking Management | 9 | 1.3% | → | 4110 Premium Parking Revenue | 80% | ⚠️ REVIEW |
| 8 | 98 | Valet | 3 | 0.4% | → | 4100 Valet Services Revenue | 95% | ✅ YES |
| 9 | 96 | Non-Valet:Shuttle | 1 | 0.1% | → | 4200 Other Income | 85% | ⚠️ REVIEW |

**Totals:**
- **Auto-Migrate (≥90% confidence):** 671 invoices (96.5%)
- **Needs Review (80-89% confidence):** 24 invoices (3.5%)
- **Total:** 695 invoices (100%)

---

## MAPPING RULES

### Rule 1: Core Valet Services → 4100
**Pattern:** Any account with "Valet" in name AND NOT "Event"
**Accounts:**
- Valet:Restaurant Valet (QB 59)
- Valet:Hotel Sales (QB 119)
- Valet:BCPH (QB 25)
- Valet (generic) (QB 98)

**Confidence:** 95% (exact pattern match)
**Auto-Migrate:** ✅ YES

**Reasoning:**
- All represent standard valet parking services
- Hotel, restaurant, BCPH are all recurring valet clients
- Maps perfectly to Schedule C Line 1 (Gross receipts - Services)

---

### Rule 2: Event-Based Valet → 4120
**Pattern:** Account contains "Event" OR "Private Event"
**Accounts:**
- Valet:Event Venue (QB 61)
- Valet:Private Events (QB 58)

**Confidence:** 90% (strong pattern match)
**Auto-Migrate:** ✅ YES

**Reasoning:**
- Special event parking is separate revenue stream
- Different billing patterns (one-time vs recurring)
- Allows analysis of event vs regular service revenue

---

### Rule 3: Premium/Parking Management → 4110
**Pattern:** Contains "Parking Management" OR "Premium"
**Accounts:**
- Non-Valet:Parking Management (QB 68)

**Confidence:** 80% (needs review due to "Non-Valet" prefix)
**Auto-Migrate:** ⚠️ REVIEW (low volume - only 9 invoices)

**Reasoning:**
- "Parking Management" suggests lot management/premium service
- Different from valet (no attendant driving cars)
- May include covered/premium spaces

**Review Question:** Is this truly "premium parking" or something else?

---

### Rule 4: Shuttle & Non-Valet Services → 4200
**Pattern:** Contains "Shuttle" OR other non-valet services
**Accounts:**
- Non-Valet:Shuttle:Tesla Model X (QB 249)
- Non-Valet:Shuttle (QB 96)

**Confidence:** 85% (clear non-valet, but review Tesla categorization)
**Auto-Migrate:** ⚠️ REVIEW (uncommon service)

**Reasoning:**
- Not valet parking (different service model)
- Tesla shuttle is unique - may need separate tracking
- "Other Income" is catch-all for non-core revenue

**Review Question:** Should Tesla shuttle be tracked separately for depreciation/cost tracking?

---

## MIGRATION IMPACT ANALYSIS

### Revenue Distribution After Migration

```
┌──────────────────────────────────────────────────────────────┐
│  4100 Valet Services Revenue                                 │
│  ██████████████████████████████████████████████░░░░  76.0%   │
│  527 invoices | Est. $890,268 (76% of $1.17M)               │
├──────────────────────────────────────────────────────────────┤
│  4120 Event Parking Revenue                                  │
│  ███████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  20.7%    │
│  144 invoices | Est. $242,610 (21% of $1.17M)               │
├──────────────────────────────────────────────────────────────┤
│  4110 Premium Parking Revenue                                │
│  █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░   1.3%     │
│  9 invoices   | Est. $15,235 (1% of $1.17M)                 │
├──────────────────────────────────────────────────────────────┤
│  4200 Other Income                                           │
│  ██░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░   2.2%     │
│  15 invoices  | Est. $25,780 (2% of $1.17M)                 │
└──────────────────────────────────────────────────────────────┘
```

**Note:** Dollar estimates are pro-rated by invoice count. Actual totals will come from invoice amounts.

### Before vs After Comparison

| Metric | Before (QB) | After (ODV COA) | Improvement |
|--------|-------------|-----------------|-------------|
| Revenue Accounts | 9 accounts | 4 accounts | 56% reduction |
| Naming Consistency | Mixed prefixes | Standard numbers | 100% standardized |
| Tax Reporting | Manual mapping | Auto Schedule C | Automated |
| P&L Clarity | Confusing | Clear categories | High clarity |
| IRS Audit Risk | Medium (unclear) | Low (standard COA) | Reduced risk |

---

## TAX IMPLICATIONS

### Schedule C Mapping (IRS Form 1040)

```
4100 Valet Services Revenue → Schedule C Line 1: Gross receipts
  (Primary business service revenue)

4120 Event Parking Revenue → Schedule C Line 1: Gross receipts
  (Same category, just different event type)

4110 Premium Parking Revenue → Schedule C Line 1: Gross receipts
  (Parking services - still core business)

4200 Other Income → Schedule C Line 6: Other income
  (Non-primary services like shuttle)
```

**Tax Benefit:** Clear separation between core service revenue (Lines 1) and other income (Line 6) simplifies tax filing.

---

## VALIDATION RULES

### Pre-Migration Checks
```sql
-- 1. Verify all QB accounts are mapped
SELECT qb_account_id, qb_account_name, COUNT(*) as invoice_count
FROM client_invoices
WHERE metadata->>'imported_from_qbo' = 'true'
  AND qb_account_id NOT IN (59, 119, 61, 249, 25, 58, 68, 98, 96)
GROUP BY qb_account_id, qb_account_name;
-- EXPECTED: Empty result (all accounts mapped)

-- 2. Verify total invoice count
SELECT COUNT(*) FROM client_invoices
WHERE metadata->>'imported_from_qbo' = 'true';
-- EXPECTED: 695

-- 3. Verify total amount
SELECT SUM(amount) FROM client_invoices
WHERE metadata->>'imported_from_qbo' = 'true';
-- EXPECTED: $1,171,931.17
```

### Post-Migration Validation
```sql
-- 1. Verify all invoices re-categorized
SELECT COUNT(*) FROM client_invoices
WHERE metadata->>'imported_from_qbo' = 'true'
  AND metadata->>'odv_account_number' IS NOT NULL;
-- EXPECTED: 695

-- 2. Verify totals match
SELECT
  metadata->>'odv_account_number' as account,
  COUNT(*) as invoice_count,
  SUM(amount) as total_amount
FROM client_invoices
WHERE metadata->>'imported_from_qbo' = 'true'
GROUP BY metadata->>'odv_account_number'
ORDER BY invoice_count DESC;
-- EXPECTED: 4 rows (4100, 4120, 4110, 4200)

-- 3. Verify no orphaned invoices
SELECT COUNT(*) FROM client_invoices
WHERE metadata->>'imported_from_qbo' = 'true'
  AND metadata->>'odv_account_number' IS NULL;
-- EXPECTED: 0
```

---

## MIGRATION EXECUTION PLAN

### Step 1: Pre-Migration (30 min)
- [ ] Review and approve this mapping plan
- [ ] Run pre-migration validation queries
- [ ] Backup client_invoices table
- [ ] Notify stakeholders of upcoming migration

### Step 2: Execute Mapping (1 hour)
```javascript
// For each invoice, map QB account → ODV account
UPDATE client_invoices
SET metadata = jsonb_set(
  metadata,
  '{odv_account_number}',
  '"4100"'::jsonb
)
WHERE metadata->>'imported_from_qbo' = 'true'
  AND metadata->'line_items'->0->'SalesItemLineDetail'->'ItemAccountRef'->>'value' IN ('59', '119', '25', '98');

// Repeat for 4120, 4110, 4200
```

### Step 3: Manual Review (30 min)
- [ ] Review 24 low-confidence invoices (80-89%)
- [ ] Verify Parking Management → Premium Parking (9 invoices)
- [ ] Verify Shuttle categorization (15 invoices)
- [ ] Approve or override mappings

### Step 4: Validation (30 min)
- [ ] Run post-migration validation queries
- [ ] Verify invoice count (695)
- [ ] Verify total amount ($1,171,931.17)
- [ ] Generate P&L report with new structure

### Step 5: Documentation (15 min)
- [ ] Document any manual overrides
- [ ] Update client invoice templates
- [ ] Train team on new account structure
- [ ] Archive old QB account IDs for reference

**Total Time:** 2.5 hours

---

## ROLLBACK PLAN

If migration fails or produces incorrect results:

```sql
-- Remove ODV account mappings
UPDATE client_invoices
SET metadata = metadata - 'odv_account_number'
WHERE metadata->>'imported_from_qbo' = 'true';

-- Restore from backup if needed
-- (pg_restore from pre-migration backup)
```

**No data loss risk** - Original QB account data remains in `metadata->'line_items'`

---

## APPROVALS REQUIRED

| Stakeholder | Role | Approval Item | Status |
|-------------|------|---------------|--------|
| Fresh (Owner) | Business Owner | Overall mapping strategy | ⏳ Pending |
| Accountant/CPA | Tax Advisor | Schedule C alignment | ⏳ Pending |
| Dev Team | Technical | Migration execution plan | ⏳ Pending |

---

## RISK ASSESSMENT

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Data loss during migration | LOW | HIGH | Full backup before migration |
| Incorrect account mapping | MEDIUM | MEDIUM | Manual review of low-confidence items |
| Revenue totals don't match | LOW | HIGH | Pre/post validation queries |
| Tax reporting errors | LOW | MEDIUM | CPA approval required |
| Client confusion | LOW | LOW | No client-facing impact |

**Overall Risk:** 🟢 LOW (with proper validation)

---

## SUCCESS CRITERIA

✅ Migration is successful if:
1. All 695 invoices have `odv_account_number` populated
2. Total revenue matches exactly: $1,171,931.17
3. Invoice count by account matches expected distribution:
   - 4100: ~527 invoices (76%)
   - 4120: ~144 invoices (21%)
   - 4110: ~9 invoices (1%)
   - 4200: ~15 invoices (2%)
4. No orphaned invoices (100% mapped)
5. All high-confidence mappings (≥90%) validated
6. All low-confidence mappings (80-89%) manually reviewed
7. Stakeholder approval obtained

---

## NEXT ACTIONS

### Immediate (Today)
1. **Review this mapping plan** with stakeholders
2. **Approve mapping strategy** or request changes
3. **Schedule migration window** (est. 2.5 hours)

### Pre-Migration (Before Execution)
4. **Run remediation queries** to fix 6 flagged issues
5. **Backup database** (full dump of client_invoices)
6. **Test migration on sample** (10 invoices)

### Migration Day
7. **Execute migration** following plan above
8. **Validate results** using validation queries
9. **Generate new P&L report** with clean COA structure

### Post-Migration
10. **Monitor for issues** (first 48 hours)
11. **Train team** on new account structure
12. **Update documentation** and processes

---

**Document Status:** DRAFT - Awaiting Approval
**Last Updated:** October 31, 2025
**Owner:** BOOKKEEPER Agent
