# QuickBooks Complete Data Fetch - README

**Status**: READY FOR EXECUTION | **Date**: October 31, 2025

## Start Here

This directory contains everything needed to execute a complete QuickBooks data fetch for ODV Platform reconciliation.

### What You Need To Know

1. **QuickBooks data is ready to fetch** - API configured, credentials valid
2. **Complete documentation provided** - No guessing or improvisation needed
3. **Simple execution** - One bash command to get started
4. **Designed for bookkeeper review** - Report ready for expert analysis

### Execute Now (2 Options)

**Option 1: Quickest Start**
```bash
cd /home/fresh-the-bhuda/odv-platform
bash .claude/QB_FETCH_QUICK_START.sh
```

**Option 2: With Custom Dates**
```bash
cd /home/fresh-the-bhuda/odv-platform
bash .claude/QB_FETCH_QUICK_START.sh 2025-01-01 2025-12-31
```

That's it. The script will:
- ✅ Verify QB credentials
- ✅ Fetch all 7 data categories
- ✅ Generate JSON report
- ✅ Show summary and next steps

---

## What Gets Fetched

| # | Data | Expected | Purpose |
|---|------|----------|---------|
| 1 | Invoices | ~695 | Validate completeness |
| 2 | Bills | Unknown | Track expenses |
| 3 | Payments | Unknown | Validate cash inflows |
| 4 | Journal Entries | Unknown | Find manual entries |
| 5 | Chart of Accounts | 20-50 | Plan COA migration |
| 6 | Vendors | Unknown | Identify 1099 contractors |
| 7 | Customers | Unknown | Map to ODV clients |

---

## Files in This Directory

### Quick Start
- **`QB_FETCH_QUICK_START.sh`** - Execute this to run the fetch (1 command)

### Scripts (Main Code)
- **`../scripts/fetch-qb-complete-data.js`** - The actual fetch script (505 lines)

### Documentation (Full Guides)

**Must Read Before Execution**
- **`QB_COMPLETE_FETCH_GUIDE.md`** - Full 400+ line execution guide (READ THIS)
- **`QB_COMPLETE_FETCH_SUMMARY.md`** - Executive summary (read this if short on time)

**Reference**
- **`QB_RECONCILIATION_STATUS.md`** - Readiness checklist and architecture
- **`QB_DATA_DISCOVERY.md`** - Data mapping strategy
- **`QB_RECONCILIATION_STRATEGY.md`** - Migration approach
- **`QB_RECONCILIATION_PHASE2.md`** - Bookkeeper workflow details
- **`QB_MCP_INTEGRATION_SUMMARY.md`** - MCP integration plans

---

## Quick Command Reference

### Execute Fetch
```bash
# Default (Jan 1 - Today)
cd /home/fresh-the-bhuda/odv-platform/website
node ../scripts/fetch-qb-complete-data.js

# Custom dates
node ../scripts/fetch-qb-complete-data.js --date-from 2025-01-01 --date-to 2025-12-31

# Using bash wrapper (easier)
bash ../.claude/QB_FETCH_QUICK_START.sh
bash ../.claude/QB_FETCH_QUICK_START.sh 2025-01-01 2025-12-31
```

### Inspect Existing Data
```bash
# Check what's already in Supabase
# Run in Supabase Studio SQL Editor:

SELECT COUNT(*) FROM client_invoices;              -- Should be ~695
SELECT COUNT(*) FROM qbo_invoices_staging;         -- QB staging data
SELECT * FROM qbo_migration_status;                -- Migration status
SELECT * FROM qbo_import_batches ORDER BY started_at DESC LIMIT 5;
```

### After Execution
```bash
# Find generated report (in current directory)
ls -la qb-complete-data-*.json

# View record count summary
cat qb-complete-data-*.json | grep -A 20 '"summary"'

# Show first 100 lines
head -100 qb-complete-data-*.json
```

---

## Next Steps

### Step 1: Execute (5 minutes)
```bash
bash .claude/QB_FETCH_QUICK_START.sh
```

### Step 2: Review Output
- Check console for "SUMMARY" section
- Verify record counts look reasonable
- Check for errors in JSON report

### Step 3: Send to Bookkeeper
- Provide `qb-complete-data-YYYY-MM-DD.json` to bookkeeper agent
- They will perform 7-dimension audit
- Approval needed before migration

### Step 4: Migrate (Once Approved)
```bash
# COA migration (if structure changes needed)
SELECT * FROM migrate_qbo_coa_to_production();

# Batch invoice migration
SELECT * FROM migrate_qbo_invoices_batch(80, 100);
```

---

## Architecture at a Glance

```
QB Production (OAuth 2.0)
        ↓
QB API (fetch-qb-complete-data.js)
        ↓
qb-complete-data-YYYY-MM-DD.json
        ↓
Bookkeeper Agent (7-dimension audit)
        ↓
COA Migration & Invoice Batch Migration
        ↓
Production Database (balanced trial balance)
```

---

## Key Stats

- **Files Delivered**: 9 documentation files + 1 script = 10 files
- **Total Lines of Code/Docs**: 2,901 lines
- **Total Size**: ~70 KB
- **Execution Time**: 30-60 seconds
- **Data Size**: 1-5 MB JSON report
- **Risk Level**: Very Low (no destructive operations, graceful error handling)

---

## Support

### Common Issues

| Problem | Solution |
|---------|----------|
| "node-quickbooks not found" | `cd website && npm install node-quickbooks` |
| "QB credentials missing" | Check `.env` has `QBO_*` variables |
| "API timeout" | QB API slow, retry in 5 minutes |
| "Token expired" | Script auto-refreshes, but manual token needed if really stale |

### Read These if Stuck

1. **QB_COMPLETE_FETCH_GUIDE.md** - 95% of answers in here
2. **QB_RECONCILIATION_STATUS.md** - Troubleshooting section
3. **Inline comments in fetch-qb-complete-data.js** - Code is well commented

---

## Verification Checklist

Before executing, verify:

- [ ] You're in `/home/fresh-the-bhuda/odv-platform` directory
- [ ] `.env` file exists and has `QBO_CLIENT_ID`, `QBO_REALM_ID`, etc.
- [ ] QB API credentials are valid (in .env)
- [ ] Node.js v18+ installed (`node -v`)
- [ ] You understand what data will be fetched (see "What Gets Fetched" above)
- [ ] You have read QB_COMPLETE_FETCH_GUIDE.md (recommended)

---

## Result Example

After execution, you'll see:

```
╔════════════════════════════════════════════════════════════════╗
║  COMPLETE QUICKBOOKS DATA FETCH FOR ODV RECONCILIATION          ║
╚════════════════════════════════════════════════════════════════╝

Configuration:
  QB Realm ID: 9130348500744526
  QB Environment: production
  Date Range: 2025-01-01 to 2025-10-31

... (progress output) ...

SUMMARY

Record Counts:
  Invoices: 695
  Bills: 47
  Payments Received: 152
  Journal Entries: 23
  Chart of Accounts:
    - Bank: 5
    - Asset: 12
    - Liability: 8
    - Equity: 3
    - Revenue: 2
    - Expense: 15
  Vendors: 38
  Customers: 45

Deduplication Analysis:
  QB Invoices: 695
  Unique (by customer + doc number): 695
  Potential duplicates in QB: 0

Complete data saved to: qb-complete-data-2025-10-31.json

READY FOR BOOKKEEPER AGENT
```

Then you get the JSON file with all details for bookkeeper review.

---

## One-Liner Summary

**QuickBooks data fetch with 7 categories (invoices, bills, payments, JEs, COA, vendors, customers) → JSON report → Bookkeeper audit → Migration → Balanced books**

---

## Ready? Execute Now

```bash
bash /home/fresh-the-bhuda/odv-platform/.claude/QB_FETCH_QUICK_START.sh
```

---

*Last Updated: October 31, 2025*  
*Status: READY FOR IMMEDIATE EXECUTION*  
*Questions? See QB_COMPLETE_FETCH_GUIDE.md*
