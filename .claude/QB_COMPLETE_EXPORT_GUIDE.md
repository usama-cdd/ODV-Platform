# Complete QuickBooks Data Export & Analysis Guide

**Purpose:** Execute Step 1 & Step 2 of QB reconciliation:
1. **Step 1:** Fetch EVERY transaction from QB (100K+ transactions, all transaction types)
2. **Step 2:** Analyze how QB data is currently mapped, coded, organized, and reconciled

**Date:** October 31, 2025
**Status:** Ready to Execute
**Created By:** Claude Code QB Reconciliation System

---

## 🎯 Quick Start

```bash
# Execute both export and analysis in one command
bash .claude/QB_COMPLETE_EXPORT_QUICK_START.sh 2020-01-01 2025-10-31

# Or use default dates (2020-01-01 to today)
bash .claude/QB_COMPLETE_EXPORT_QUICK_START.sh
```

---

## 📋 What This Does

### Phase 1: Complete QB Data Export
**Script:** `scripts/export-complete-qb-dataset.js`

**Exports:**
1. **All Transaction Types** (complete financial picture)
   - Invoices (revenue)
   - Bills (expenses)
   - Payments (cash flow)
   - Journal Entries (manual entries)
   - Deposits (bank deposits)
   - Checks (bank withdrawals)

2. **Reference Data** (accounting structure)
   - Chart of Accounts (all accounts with codes)
   - Vendors (supplier list)
   - Customers (client list in QB)

3. **Complete Time Coverage**
   - By default: 2020-01-01 to today
   - Customizable via date arguments
   - All transactions across multiple years

**Output Files:**
- `.claude/QB_DATA_EXPORT_*.json` (Complete exported data)
- `.claude/QB_EXPORT_SUMMARY_*.json` (Summary statistics)

**What You'll See:**
```
Transaction Summary:
  Invoice: 695
  Bill: [count]
  Payment: [count]
  JournalEntry: [count]
  Deposit: [count]
  Check: [count]

  TOTAL TRANSACTIONS: [count]

Reference Data:
  Chart of Accounts: [count]
  Vendors: [count]
  Customers: [count]
```

### Phase 2: QB Organization Analysis
**Script:** `scripts/analyze-qb-organization.js`

**Analyzes:**
1. **Chart of Accounts Structure**
   - How many accounts by type (Assets, Liabilities, Equity, Revenue, Expenses)
   - Account codes and names
   - Active vs inactive accounts

2. **Transaction Distribution**
   - How many transactions of each type
   - Total amounts by transaction type
   - Categorization quality (transactions with line items vs without)

3. **Reconciliation Status**
   - Which transactions are reconciled
   - How data is organized over time (by year/month)
   - Document tracking (invoice numbers, document codes)

4. **Data Quality Issues**
   - Orphaned account references
   - Uncategorized transactions
   - Missing line items

5. **Mapping Issues for ODV**
   - Account name variations
   - Customer mapping needs
   - Consolidation opportunities

**Output:** Analysis Report (printed to console)

---

## 🔑 Prerequisites

### 1. QB Credentials in `.env`

Required environment variables (must be in `.env`):
```bash
QBO_REALM_ID=your_realm_id          # QB Company ID (e.g., 1234567890)
QBO_CLIENT_ID=your_client_id        # OAuth Client ID
QBO_CLIENT_SECRET=your_secret       # OAuth Client Secret
QBO_REFRESH_TOKEN=your_token        # OAuth Refresh Token
QBO_ACCESS_TOKEN=your_access_token  # (Optional - will be auto-refreshed)
SUPABASE_URL=https://...            # Supabase project URL
SUPABASE_SERVICE_KEY=pk_...         # Service role key (for data storage)
```

### 2. Verify QB Connection

```bash
# Check if credentials are configured
grep "QBO_" .env | head -5

# Expected output:
# QBO_REALM_ID=...
# QBO_CLIENT_ID=...
# QBO_CLIENT_SECRET=...
# QBO_REFRESH_TOKEN=...
```

### 3. Node.js and Dependencies

```bash
# Already installed if you're running Claude Code, but verify:
node -v  # Should be v18+
npm -v   # Should be v8+

# Check installed packages
ls node_modules/@supabase  # Should have supabase-js
ls node_modules/axios      # Should have axios
```

---

## 🚀 Execution Steps

### Step 1: Export Complete QB Dataset

```bash
# Full export with custom date range
node scripts/export-complete-qb-dataset.js --date-from 2020-01-01 --date-to 2025-10-31

# Or use defaults (2020-01-01 to today)
node scripts/export-complete-qb-dataset.js
```

**Expected Output:**
```
╔════════════════════════════════════════════════════════════════╗
║  Complete QuickBooks Data Export - ODV Reconciliation         ║
╚════════════════════════════════════════════════════════════════╝

📅 Date Range: 2020-01-01 to 2025-10-31
🔑 QB Realm: [your_realm_id]

✅ Access token refreshed

📥 Fetching Invoices from QB...
   Found 695 Invoices

📥 Fetching Bills from QB...
   Found [N] Bills

... (all transaction types)

💾 Saving export to QB_DATA_EXPORT_[timestamp].json...
✅ Export saved to .claude/QB_DATA_EXPORT_[timestamp].json

QB DATA INVENTORY REPORT
═══════════════════════════════════════════════════════════════
```

**Time Required:** 2-10 minutes (depending on transaction volume)

**Output Files Created:**
- `.claude/QB_DATA_EXPORT_[timestamp].json` (1-100 MB, contains all data)
- `.claude/QB_EXPORT_SUMMARY_[timestamp].json` (small, contains statistics)

### Step 2: Analyze QB Organization

```bash
# Auto-finds most recent export file
node scripts/analyze-qb-organization.js

# Or specify exact file
node scripts/analyze-qb-organization.js .claude/QB_DATA_EXPORT_2025-10-31_14-30-45.json
```

**Expected Output:**
```
╔════════════════════════════════════════════════════════════════╗
║  QB Organization Analysis - How Is Data Currently Organized?  ║
╚════════════════════════════════════════════════════════════════╝

===== CHART OF ACCOUNTS STRUCTURE =====
Total Accounts: [count]

Accounts by Type:
  📊 Asset: [count] accounts
     ✅ [Account Name] [Code]
     ...
  📊 Liability: [count] accounts
     ...
  📊 Equity: [count] accounts
  📊 Revenue: [count] accounts
  📊 Expense: [count] accounts

===== TRANSACTION DISTRIBUTION & CATEGORIZATION =====

💰 Invoices:
   Count: 695
   Total Amount: $1,171,931.17
   Categorized: [N] line items

💰 Bills:
   Count: [N]
   Total Amount: $[amount]
   ...

===== RECONCILIATION & MATCHING STATUS =====

Transaction Date Ranges:
  2020: [count] transactions
  2021: [count] transactions
  2022: [count] transactions
  ... (through 2025)

✅ Data appears organized by:
  • Document numbers
  • Date tracking
  • Account mapping
  • Customer/Vendor references

===== DATA QUALITY & POTENTIAL ISSUES =====

🔍 Data Quality Checks:
  References to accounts: ✅ All valid
  References to vendors: ✅ All valid
  References to customers: ✅ All valid

📊 Categorization Status:
  Transactions with line items: [N]
  Transactions without line items: [N]

===== MAPPING ISSUES & CONSIDERATIONS FOR ODV SYSTEM =====

🎯 Key Mapping Challenges:

  Account Name Variations: [N]
  👥 Active Customers: [count]
  📋 QB Account Types to Map to ODV COA:
     • Asset: [count] accounts
     • Liability: [count] accounts
     ...

📝 Recommendations:
  1. Create QB → ODV account mapping table
  2. Set confidence thresholds (High ≥90%, Medium 70-89%, Low <70%)
  3. Validate customer → client mappings
  4. Identify accounts to consolidate in ODV system
  5. Plan for multi-year transaction historical data handling
  6. Define reconciliation workflow for misclassified transactions
```

**Time Required:** < 1 minute

---

## 📊 Understanding the Output

### QB_DATA_EXPORT_*.json Structure

```json
{
  "exportedAt": "2025-10-31T14:30:45.123Z",
  "dateRange": {
    "from": "2020-01-01",
    "to": "2025-10-31"
  },
  "realmId": "1234567890",

  "transactionSummary": {
    "Invoice": { "count": 695, "error": null },
    "Bill": { "count": 342, "error": null },
    "Payment": { "count": 487, "error": null },
    "JournalEntry": { "count": 156, "error": null },
    "Deposit": { "count": 89, "error": null },
    "Check": { "count": 203, "error": null }
  },

  "transactions": {
    "Invoice": [
      {
        "Id": "34877",
        "DocNumber": "3248",
        "TxnDate": "2025-02-22",
        "Line": [
          {
            "Amount": 200,
            "SalesItemLineDetail": {
              "ItemAccountRef": {
                "name": "Valet:Restaurant Valet",
                "value": "59"
              }
            }
          }
        ],
        "TotalAmt": 200,
        "CustomerRef": { "name": "SKYLARK DINER", "value": "935" }
      },
      // ... more invoices
    ],
    "Bill": [ /* ... */ ],
    "Payment": [ /* ... */ ],
    "JournalEntry": [ /* ... */ ],
    "Deposit": [ /* ... */ ],
    "Check": [ /* ... */ ]
  },

  "referenceData": {
    "accounts": [
      {
        "Name": "Checking Account",
        "AcctNum": "1000",
        "AccountType": "Bank",
        "Active": true,
        "Id": "1"
      },
      // ... more accounts
    ],
    "vendors": [
      {
        "DisplayName": "Vendor Name",
        "Active": true,
        "Id": "123"
      },
      // ... more vendors
    ],
    "customers": [
      {
        "DisplayName": "SKYLARK DINER",
        "Active": true,
        "Id": "935"
      },
      // ... more customers
    ]
  }
}
```

### Key Data to Look For

**In transactions:**
- `DocNumber`: Invoice/Bill/Check number (for matching)
- `TxnDate`: Transaction date
- `TotalAmt`: Total transaction amount
- `Line[].SalesItemLineDetail.ItemAccountRef`: Account categorization
- `CustomerRef` or `VendorRef`: Who the transaction is with
- `Line[].Amount`: Amount per line item

**In reference data:**
- `accounts`: All expense/revenue/asset accounts (check AcctNum for codes)
- `customers`: All QB customers (need to map to ODV clients)
- `vendors`: All QB vendors (payment history)

---

## 🔍 Next Steps After Export & Analysis

### Step 3: Design ODV "Bullet-Proof" System Approach

Based on the export and analysis output:

1. **Review QB_DATA_EXPORT_*.json**
   - Total transaction count and amounts
   - Account distribution
   - Customer distribution
   - Date ranges

2. **Apply Analysis Recommendations**
   - Consolidate duplicate accounts
   - Create QB → ODV account mapping
   - Determine customer → client matching strategy

3. **Create Mapping Strategy Document**
   ```bash
   node scripts/design-odv-coa-strategy.js  # (to be created)
   ```

### Step 4: Execute COA Migration

Once mapping is defined:

```bash
# Run Bookkeeper audit on the data
node scripts/run-bookkeeper-audit.js  # (to be created)

# Execute COA Migration skill (Phase 2 deployment)
# This will use the Bookkeeper agent for expert review
```

---

## 🛠️ Troubleshooting

### Error: "Access token expired"
**Solution:** The script auto-refreshes tokens. Ensure `QBO_REFRESH_TOKEN` is valid in `.env`

### Error: "QB Query failed"
**Solution:** QB API may be rate-limiting. Wait a few minutes and retry.

### Error: "Unauthorized - Invalid credentials"
**Solution:** Check QB credentials in `.env`. May need to re-authenticate via QB OAuth flow.

### Script takes too long
**Solution:** 100K+ transactions may take 5-10 minutes. This is normal.
- Monitor with: `tail -f scripts/export-complete-qb-dataset.js` (if running in background)

### Missing transaction types
**Solution:** Some transaction types may have 0 records. This is normal.
- Check QB_EXPORT_SUMMARY_*.json for actual counts

---

## 📈 Success Criteria

✅ **Export Complete When:**
- All 6 transaction types fetched (even if count = 0)
- Reference data (accounts, vendors, customers) exported
- `.claude/QB_DATA_EXPORT_*.json` file created (size: 1+ MB)
- Export summary shows transaction counts

✅ **Analysis Complete When:**
- Chart of Accounts structure displayed
- Transaction distribution shown
- Reconciliation status analyzed
- Data quality issues identified
- Mapping recommendations provided

---

## 📚 Related Documentation

- **QB Data Discovery:** `.claude/QB_DATA_DISCOVERY.md` (Previous findings)
- **QB Reconciliation Phase 2:** `.claude/QB_RECONCILIATION_PHASE2.md` (Strategy)
- **QB Audit Reports:** `.claude/QB_AUDIT_EXECUTIVE_SUMMARY.md` (Bookkeeper findings)
- **ODV Chart of Accounts:** `bricksOS/finance/logic/ODVChartOfAccounts.js` (Correct COA)
- **QB Migration Mapper:** `bricksOS/finance/logic/QBMigrationMapper.js` (Mapping logic)

---

## 🚀 Running on PM2

Since user mentioned Claude running on PM2, can deploy these scripts as:

```bash
# Deploy QB export as PM2 service
pm2 start scripts/export-complete-qb-dataset.js --name "qb-export" --restart-delay 5000

# Check status
pm2 list

# View logs
pm2 logs qb-export

# Or run ad-hoc
pm2 start bash -- -c "cd /path/to/odv-platform && node scripts/export-complete-qb-dataset.js"
```

---

## ✨ Summary

This guide provides:
1. ✅ Complete QB data export (Step 1)
2. ✅ QB organization analysis (Step 2)
3. ✅ Understanding output data
4. ✅ Troubleshooting
5. ✅ Next steps for ODV system design

**Current Status:** Ready to execute
**Estimated Time:** 10-15 minutes for both steps
**Risk Level:** LOW (read-only operations)

---

*Created: October 31, 2025*
*For: Complete QB Reconciliation Project*
*Updated By: Claude Code QB System*
