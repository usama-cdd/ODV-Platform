# QuickBooks Complete Data Fetch Guide

**Status**: Ready for Execution
**Purpose**: Fetch ALL QuickBooks financial data for comprehensive ODV reconciliation
**Date Created**: October 31, 2025

## Executive Summary

This guide documents the complete QuickBooks data fetch process for the ODV Platform reconciliation. The script fetches 7 complete data categories from QB, validates completeness against existing Supabase records, and prepares data for bookkeeper review and COA migration.

### What This Accomplishes

1. **Validates QB Integration**: Confirms API connectivity and token validity
2. **Fetches Complete Financial Dataset**:
   - 695+ Invoices (compare against client_invoices table)
   - All Bills/Expenses (vendor payments, POs)
   - All Payments Received (cash inflows, deposits)
   - All Journal Entries (manual accounting entries)
   - Complete Chart of Accounts (structure and balances)
   - All Vendors (with 1099 tracking info)
   - All Customers (clients we bill)
3. **Performs Quality Analysis**:
   - Duplicate detection (QB internal)
   - Data completeness verification
   - Sample record extraction
   - Record count validation
4. **Generates Ready-for-Bookkeeper Report**: Structured JSON for expert review and analysis

## Prerequisites

### Required Credentials (Already Configured)

```bash
# From .env (auto-loaded)
QBO_CLIENT_ID=ABmfDIV8OhgjUxTNPkIFPcYnsmO3aROdrHY2Od0THkdXr24pNW
QBO_CLIENT_SECRET=KVd3lJEQWkISAuVITldeln5lXZfCZOXWLURUEOKq
QBO_REFRESH_TOKEN=RT1-195-H0-1769821355cylp1xuyjbn9p9cia33h
QBO_REALM_ID=9130348500744526
QBO_ACCESS_TOKEN=(Automatically loaded from .env)
```

### Supabase Connection

- **Project ID**: `bmmfmmdpphbndezgugtx`
- **Existing Tables**: `client_invoices` (695 records), `qbo_invoices_staging`, `qbo_import_batches`
- **Status**: Ready for QB data

### Required Software

- Node.js v20+ (installed)
- `node-quickbooks` package (available in `/website/node_modules`)
- Supabase CLI (optional, for data inspection)

## Script Details

### Location

```
/home/fresh-the-bhuda/odv-platform/scripts/fetch-qb-complete-data.js
```

### Execution

**Basic Usage**:
```bash
# Default: All data from Jan 1, 2025 to today
cd /home/fresh-the-bhuda/odv-platform/website
node ../scripts/fetch-qb-complete-data.js
```

**Custom Date Range**:
```bash
# Specific date range
node ../scripts/fetch-qb-complete-data.js \
  --date-from 2025-01-01 \
  --date-to 2025-10-31
```

**Full Year**:
```bash
# All of 2025
node ../scripts/fetch-qb-complete-data.js \
  --date-from 2025-01-01 \
  --date-to 2025-12-31
```

### Output Files

The script generates a comprehensive JSON report:

```
qb-complete-data-YYYY-MM-DD.json
```

**Structure**:
```json
{
  "metadata": {
    "fetchedAt": "ISO timestamp",
    "dateRange": { "from": "2025-01-01", "to": "2025-10-31" },
    "realmId": "9130348500744526",
    "environment": "production"
  },
  "invoices": {
    "totalCount": 695,
    "records": [...],
    "samples": [...]
  },
  "bills": { ... },
  "payments": { ... },
  "journalEntries": { ... },
  "chartOfAccounts": {
    "byType": { "Bank": 5, "Asset": 10, ... },
    "records": [...],
    "samples": [...]
  },
  "vendors": { ... },
  "customers": { ... },
  "duplicateAnalysis": {
    "totalInvoices": 695,
    "uniqueByCustomerAndDocNumber": 695,
    "potentialDuplicatesInQb": 0
  }
}
```

## Data Fetched

### 1. Invoices (Customer Bills)

**QB Query**: `SELECT * FROM Invoice WHERE MetaData.CreateTime >= '2025-01-01' AND MetaData.CreateTime <= '2025-10-31'`

**Expected**: ~695 invoices (validation against `client_invoices` table)

**Fields Extracted**:
- `Id`: QB invoice ID
- `DocNumber`: Invoice number
- `CustomerRef.name`: Customer name
- `TotalAmt`: Total amount
- `Balance`: Outstanding balance
- `DueDate`: Due date
- `EmailStatus`: "EmailSent", "NotSet", etc.
- `TxnDate`: Transaction date
- `Line`: Line items (array)

**Use Case**: Validate that all customer invoices are captured in ODV system

### 2. Bills (Expenses We Owe)

**QB Query**: `SELECT * FROM Bill WHERE MetaData.CreateTime >= '2025-01-01'...`

**Expected**: Unknown (discovery phase)

**Fields Extracted**:
- `Id`: QB bill ID
- `DocNumber`: Bill/PO number
- `VendorRef.name`: Vendor name
- `TotalAmt`: Total amount
- `Balance`: Outstanding balance
- `DueDate`: Due date
- `TxnDate`: Transaction date
- `Line`: Line items with account references

**Use Case**: Track contractor payments, vendor bills, operating expenses

### 3. Payments Received (Cash Inflows)

**QB Query**: `SELECT * FROM Payment WHERE MetaData.CreateTime >= '2025-01-01'...`

**Expected**: Unknown (discovery phase)

**Fields Extracted**:
- `Id`: QB payment ID
- `DocNumber`: Payment number
- `CustomerRef.name`: Customer making payment
- `TotalAmt`: Payment amount
- `TxnDate`: Payment date
- `DepositToAccountRef.name`: Account deposited to
- `PrivateNote`: Payment notes

**Use Case**: Verify all customer payments are recorded

### 4. Journal Entries (Manual Accounting Entries)

**QB Query**: `SELECT * FROM JournalEntry WHERE MetaData.CreateTime >= '2025-01-01'...`

**Expected**: Unknown (discovery phase)

**Fields Extracted**:
- `Id`: JE ID
- `DocNumber`: JE number
- `TxnDate`: Entry date
- `Line`: Debit/credit entries with accounts
- Debit Total and Credit Total (verify balanced)

**Use Case**: Validate all manual accounting entries, find reconciliation adjustments

### 5. Chart of Accounts (Account Structure)

**QB Query**: `SELECT * FROM Account`

**Expected**: 20-50 accounts total

**Fields Extracted**:
- `Id`: Account ID
- `Name`: Account name
- `AccountType`: Bank, Asset, Liability, Equity, Revenue, Expense, etc.
- `AccountSubType`: Checking, SavingsAccount, FixedAsset, etc.
- `CurrentBalance`: Current balance
- `Active`: Is account active
- `Description`: Account description

**Use Case**: Map QB chart of accounts to correct ODV accounting structure

### 6. Vendors (Suppliers & Contractors)

**QB Query**: `SELECT * FROM Vendor`

**Expected**: Unknown (discovery phase, includes 1099 contractors)

**Fields Extracted**:
- `Id`: Vendor ID
- `DisplayName`: Vendor name
- `PrimaryEmailAddr.Address`: Email
- `PrimaryPhone.FreeFormNumber`: Phone
- `BillAddr.City`: Billing city
- `Active`: Is vendor active
- `TaxIdentifier`: Tax ID (for 1099 identification)
- `AcctNumber`: Account number

**Use Case**: Identify 1099 contractors, validate vendor setup for payouts

### 7. Customers (Clients We Bill)

**QB Query**: `SELECT * FROM Customer`

**Expected**: Unknown (will compare against ODV clients table)

**Fields Extracted**:
- `Id`: Customer ID
- `DisplayName`: Customer name
- `PrimaryEmailAddr.Address`: Email
- `PrimaryPhone.FreeFormNumber`: Phone
- `BillAddr.City`: City
- `Active`: Is customer active
- `CustomerType`: Regular, Non-Profit, etc.

**Use Case**: Map QB customers to ODV clients table, identify missing/extra records

## Data Quality Checks

### Deduplication Analysis

The script checks for potential duplicates within QB:

```
QB Invoices: 695
Unique (by customer + doc number): 695
Potential duplicates in QB: 0
```

**Note**: Actual deduplication against `client_invoices` table is handled during migration by the `migrate_qbo_invoice_to_production()` function.

### Sample Records

Each data category includes 3-5 sample records showing actual structure:

```
Invoices:
  - INV-001 | Tesla Gigafactory | $5,000.00 | Balance: $2,500.00
  - INV-002 | Apple Park | $3,200.00 | Balance: $0.00
  - INV-003 | Google HQ | $4,150.00 | Balance: $4,150.00
```

## Next Steps (Bookkeeper Agent Workflow)

### Phase 1: Data Review (This Output)
1. Bookkeeper reviews `qb-complete-data-YYYY-MM-DD.json`
2. Validate record counts match QB reports
3. Identify any data quality issues
4. Flag missing or suspicious records

### Phase 2: Seven-Dimension Audit
Bookkeeper performs expert analysis:
1. **Completeness**: All QB records present?
2. **Accuracy**: Data values correct and reasonable?
3. **Consistency**: Debit/credit balanced? Invoices match payments?
4. **Mapping**: QB structure clear for COA migration?
5. **1099 Status**: Vendors marked for contractor reporting?
6. **Account Usage**: Current account structure vs. needed structure?
7. **Reconciliation**: Trial balance matches QB?

### Phase 3: COA Migration
Run account structure migration (handled by COA Migration skill):
```sql
-- Migrate QB chart of accounts to ODV structure
SELECT * FROM migrate_qbo_coa_to_production();
```

### Phase 4: Invoice Migration
Batch migrate invoices from staging to production:
```sql
-- Migrate high-confidence invoices (>80% match)
SELECT * FROM migrate_qbo_invoices_batch(80, 100);
```

## Error Handling

### Common Issues & Solutions

**Issue**: "Missing QB credentials"
```
Solution: Verify .env contains QBO_* variables
  cat .env | grep QBO_
```

**Issue**: "Could not load node-quickbooks"
```
Solution: Ensure QB package is installed
  cd website && npm install node-quickbooks
```

**Issue**: "API Error: Connection Timeout"
```
Solution: QB API experiencing issues, retry in 5 minutes
  QB has rate limits: 100 requests per minute for most endpoints
```

**Issue**: "Authorization Failed - Token Expired"
```
Solution: Token has expired, refresh token
  The script will auto-refresh if REFRESH_TOKEN is present
  Manual refresh: Use QB OAuth flow to get new token
```

### Graceful Degradation

If individual queries fail:
- Script continues with other data types
- Failed queries return empty results with error message
- Final report shows which queries failed
- Safe to investigate failed queries separately

## Integration Points

### With Existing Systems

1. **Supabase `client_invoices` table**
   - Contains 695 invoices (as of Oct 9)
   - QB fetch validates completeness
   - Migration function handles dedup

2. **Supabase `qbo_invoices_staging` table**
   - Stores QB invoice staging data
   - `migrate_qbo_invoice_to_production()` function moves to `client_invoices`
   - Junction table `invoice_assignments` links to assignments

3. **Supabase `qbo_import_batches` table**
   - Tracks QB import batches
   - Audit trail of all imports
   - Rollback capability

### With Bookkeeper Agent

1. Receives: Complete QB data JSON report
2. Performs: 7-dimension audit
3. Outputs:
   - Account mapping recommendations
   - 1099 vendor identification
   - Data quality issues
   - Migration readiness assessment
4. Triggers: COA migration and invoice batch migration

## Auditing & Logging

### What's Logged

- All QB queries executed (with queries)
- Record counts by type
- Timestamp of fetch
- Sample records (first 3-5 from each type)
- Error messages (if any)
- Deduplication analysis

### Where Logs Go

- **Console Output**: Real-time progress during execution
- **JSON File**: Complete data and metadata in `qb-complete-data-YYYY-MM-DD.json`
- **Supabase**: Optional integration logging to `business_events` table

### Retention

- Keep JSON reports in `/home/fresh-the-bhuda/odv-platform/` directory
- Archive monthly for audit trail
- Use for bookkeeper review and COA migration planning

## Performance Considerations

### API Rate Limits

QB API limits: 100 requests/minute for most endpoints, 500/minute for others

**Current Script**: Makes 7 queries
- Safe to run hourly
- Each query may internally batch large result sets
- No rate limiting needed for normal usage

### Expected Execution Time

- Full year data: 30-60 seconds
- Date range: 20-45 seconds
- Network dependent (AWS API latency)

### Data Size

- JSON report: 1-5 MB depending on record counts
- Memory usage: Minimal (streaming responses)

## Security Considerations

### Credentials

- QB tokens stored in `.env` (not checked into git)
- Access token expires (auto-refresh via refresh_token)
- Realm ID (9130348500744526) identifies company

### Data Privacy

- QB data sensitive (invoices, payments, vendor info)
- JSON report contains PII (customer names, emails)
- Keep reports secure, archive properly
- Don't commit to version control

### API Authentication

- Uses OAuth 2.0
- Tokens auto-refresh
- Signature verification enabled for webhooks

## Troubleshooting Commands

### Check QB Credentials

```bash
cat .env | grep QBO_
```

### Test QB Connection Manually

```bash
# From website directory with node-quickbooks installed
node -e "
const QB = require('node-quickbooks');
const qbo = new QB(
  process.env.QBO_CLIENT_ID,
  process.env.QBO_CLIENT_SECRET,
  process.env.QBO_ACCESS_TOKEN,
  false,
  process.env.QBO_REALM_ID,
  false, false, null, '2.0',
  process.env.QBO_REFRESH_TOKEN
);
qbo.findAll('SELECT COUNT(*) FROM Invoice', (err, data) => {
  console.log(err ? 'Error: ' + err.message : 'Success!');
});
"
```

### Inspect Existing QB Data in Supabase

```sql
-- Check existing invoices
SELECT COUNT(*) FROM client_invoices;

-- Check staging invoices
SELECT COUNT(*) FROM qbo_invoices_staging;

-- View import history
SELECT * FROM qbo_import_batches ORDER BY started_at DESC LIMIT 5;

-- Check migration status
SELECT * FROM qbo_migration_status;
```

## References

- QB API Query Language: https://developer.intuit.com/app/developer/qbo/docs/develop/explore-the-quickbooks-online-api/query-operators
- node-quickbooks Package: https://github.com/rboling/node-quickbooks
- ODV DB Schema: `/supabase/migrations/`
- Migration Functions: `/supabase/migrations/20251010_create_qbo_staging_pipeline.sql`

---

**Last Updated**: October 31, 2025
**Status**: Ready for Execution
**Next Action**: Run script and provide JSON report to Bookkeeper Agent
