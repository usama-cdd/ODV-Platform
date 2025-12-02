# QB Data Discovery - October 31, 2025

## 🎯 FINDING: You DO Have QB Invoices Already!

You were correct to double-check. We found:

### ✅ **695 QB Invoices Already in System**

**Location:** `client_invoices` table (NOT qbo_invoices tables)
**Status:** Imported and partially matched to ODV clients
**Data Quality:** Full QB metadata preserved with complete line items

### 📊 Breakdown of 745 Total Client Invoices

```
Status:           Metadata:
  Paid: 501         With QB data: 695 (93%)
  Sent: 195         Without QB data: 50 (7%)
  Draft: 49

Amounts:
  With amounts (>$0): 733
  Empty/Templates: 12
```

---

## 📁 Data Structure (CRITICAL FOR RECONCILIATION)

### Where QB Data Lives
```
client_invoices table
  ↓
  metadata column (JSONB)
    ├─ qbo_id: "34877" (QB Invoice ID)
    ├─ qbo_doc_number: "3248" (QB Invoice #)
    ├─ qbo_customer_id: "935"
    ├─ qbo_customer_name: "SKYLARK DINER"
    ├─ match_confidence: 70 (matching score)
    ├─ imported_from_qbo: true
    ├─ line_items: [
    │   {
    │     Amount: 200,
    │     ServiceDate: "2025-02-22",
    │     ItemAccountRef: {
    │       name: "Valet:Restaurant Valet",
    │       value: "59"
    │     },
    │     SalesItemLineDetail: { ... }
    │   },
    │   { ... }
    │ ]
    └─ original_metadata: {
        qbo_raw: { ... full QB API response ... }
      }
```

### What Account Information Is Available

Each line item contains:
```json
"ItemAccountRef": {
  "name": "Valet:Restaurant Valet",  ← Account name from QB
  "value": "59"                        ← Account ID from QB
}
```

**This is where current account mappings are stored!**

---

## 🔑 Key Insights for Reconciliation

### 1. QB Data IS Already Imported
- ✅ 695 invoices with full QB metadata
- ✅ Imported Oct 9, 2025 (via script)
- ✅ Matched to ODV clients with 70% avg confidence
- ✅ All QB account data preserved in `ItemAccountRef`

### 2. Current Account Usage
Examining line items shows which QB accounts are being used:
- `"Valet:Restaurant Valet"` (value: 59)
- Multiple other accounts embedded in the data

### 3. Data Is JSON in Metadata Column
```sql
-- To access QB accounts from all invoices:
SELECT
  id,
  client_id,
  amount,
  metadata->>'qbo_doc_number' as invoice_number,
  metadata->'line_items' as line_items_array
FROM client_invoices
WHERE metadata->>'imported_from_qbo' = 'true'
LIMIT 10;

-- To extract account names:
SELECT
  jsonb_array_elements(metadata->'line_items')->
    'SalesItemLineDetail'->'ItemAccountRef'->>'name' as account_name
FROM client_invoices
WHERE metadata->>'imported_from_qbo' = 'true'
LIMIT 50;
```

---

## 🚀 Updated Reconciliation Plan

### We Need To:

1. **Export Current QB Accounts** (from the imported data)
   - Extract all unique accounts from metadata
   - Show which accounts are being used
   - Identify which are problematic (Bitcoin in bank, etc.)

2. **Compare to Correct Chart** (ODVChartOfAccounts.js)
   - Which current accounts are wrong?
   - Which should be consolidated/renamed?
   - What's the mapping plan?

3. **Update Accounts in Place**
   - Modify metadata to use correct account names/IDs
   - Or create new accounts in QB and re-link

4. **Verify**
   - All invoices still match to assignments
   - Account totals make sense
   - No orphaned data

---

## 📊 Actual QB Data Sample

Here's a real invoice from your data:

```json
{
  "id": "2630af74-1687-47e9-97d7-65578eb562bc",
  "client_id": "ab3e6d5c-d2da-402e-bfd7-05cfd220b5b7",
  "invoice_number": "3248",
  "status": "sent",
  "amount": 400,
  "due_date": "2025-03-12",
  "metadata": {
    "qbo_id": "34877",
    "qbo_doc_number": "3248",
    "qbo_customer_name": "SKYLARK DINER",
    "match_confidence": 70,
    "imported_from_qbo": true,
    "line_items": [
      {
        "Amount": 200,
        "ServiceDate": "2025-02-22",
        "ItemAccountRef": {
          "name": "Valet:Restaurant Valet",
          "value": "59"
        },
        "SalesItemLineDetail": {
          "Qty": 2,
          "ItemRef": {
            "name": "SKYLARK DINER VALET",
            "value": "1010000251"
          },
          "UnitPrice": 100
        }
      },
      {
        "Amount": 200,
        "ServiceDate": "2025-02-23",
        "ItemAccountRef": {
          "name": "Valet:Restaurant Valet",
          "value": "59"
        }
      }
    ]
  }
}
```

---

## 🛠️ Next Steps (Revised)

### NOW - Analyze Current QB Accounts
```bash
# Run script to extract all unique QB accounts from imported data
node scripts/extract-qb-accounts.js
```

This will show:
- All account names currently used
- Account distribution (frequency)
- Which might need consolidation
- What the mapping plan should be

### Then - Compare to Correct Structure
```javascript
// See if accounts in QB data match ODVChartOfAccounts.js
const imported = await extractCurrentAccounts(); // from client_invoices metadata
const correct = ODVChartOfAccounts.getCorrectCOA();
const mapping = buildMapping(imported, correct);
```

### Finally - Update Invoices
```sql
-- Update metadata with correct account mappings
UPDATE client_invoices
SET metadata = jsonb_set(
  metadata,
  '{correct_account_mapping}',
  'new_account_info'::jsonb
)
WHERE metadata->>'imported_from_qbo' = 'true';
```

---

## ✨ Summary

| Item | Status | Details |
|------|--------|---------|
| QB Invoices Imported | ✅ YES | 695 invoices with full QB data |
| Location | ✅ | client_invoices.metadata (JSONB) |
| Account Info Preserved | ✅ | In line_items[].ItemAccountRef |
| Current QB Tables | ❌ EMPTY | qbo_invoices, qbo_invoices_staging unused |
| Data Format | ✅ | JSON (full QB API response) |
| Ready for Analysis | ✅ | All data accessible via SQL/queries |

---

**Bottom Line:** You don't need to pull QB data again. You already have it! We just need to:
1. Extract what accounts are currently being used
2. Map them to the correct structure (ODVChartOfAccounts.js)
3. Update the invoices with corrected account mappings

The QB data reconciliation is about **organizing what you already have**, not importing new data.
