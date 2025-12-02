# DOCUMENTATION-FIRST RULE
**Mandatory for ALL Claude Code Agents**

## 🚨 THE PROBLEM

**Documents lie. Code doesn't.**

When you create documentation, it becomes stale the moment the code changes. Users rely on docs, make decisions based on them, and waste time when they're wrong.

**Example:** MVP.md said "Accept button needs implementation" but the code HAD IT for weeks. This caused confusion about readiness for 200-user migration.

---

## ✅ THE RULE

### **ALWAYS CHECK CODE FIRST**

Before updating or creating documentation:

1. **Read the actual code files**
2. **Search for functions/features mentioned**
3. **Verify what's actually implemented**
4. **THEN write documentation that matches reality**

### **NEVER TRUST DOCS WITHOUT VERIFICATION**

When asked:
- "Is feature X ready?" → CHECK THE CODE, don't read MVP.md
- "Do we have accept button?" → SEARCH `acceptAssignment`, don't trust docs
- "What's deployed?" → QUERY DATABASE/CODE, don't read checklists

### **DOCUMENT AS YOU BUILD**

When implementing features:
1. ✅ Write the code
2. ✅ Test it works
3. ✅ **IMMEDIATELY** update docs to match
4. ✅ Mark status in MVP/checklist documents

---

## 📋 VERIFICATION CHECKLIST

Before saying "Feature X is missing":

```bash
# 1. Search for function names
grep -r "featureName" gseat-pro/ odv-truest/

# 2. Check imports
grep "import.*Feature" screens/

# 3. Read the actual file
# Don't assume - VERIFY

# 4. Test if possible
# Run the code, check database, confirm behavior
```

---

## 🎯 APPLYING TO ODV PLATFORM

### Current Doc Status (Oct 10, 2025)
- ❌ **MVP.md** (Oct 1) - OUTDATED, says accept button missing (IT EXISTS)
- ❌ **MVP_COMPLETION_CHECKLIST.md** - No checkmarks, can't tell progress
- ❌ **MVP_DEPLOYMENT_GUIDE.md** - Appears to be plan, not reality

### What Actually Exists (Code Verified)
- ✅ **Accept Assignment Flow** - `EnhancedAssignmentsScreen.jsx:369`, `getUserAssignments.js:310`
- ✅ **GSeat Ticketing** - Complete with AI license plate extraction
- ✅ **Square Payments** - Invoice generation working
- ✅ **Customer Portal** - Token-based authentication
- ⚠️ **Payout Automation** - NEEDS VERIFICATION (check next)

---

## 🔧 DOCUMENTATION MAINTENANCE

### Daily (As You Work)
- Update NOW.md with current focus
- Mark tasks complete in checklists when done
- Add code file references (e.g., "Accept button: EnhancedAssignmentsScreen.jsx:369")

### Weekly (Review)
- Audit MVP.md vs actual code
- Update completion percentages
- Remove stale "NEEDS" statements if implemented

### Monthly (Deep Clean)
- Full doc audit against codebase
- Consolidate duplicate docs
- Archive outdated plans

---

## 🤖 AGENT-SPECIFIC GUIDELINES

### Yoda (Strategic)
- Verify architecture decisions exist in code before documenting
- Check import patterns, service implementations
- Don't trust old strategic docs without code verification

### odv-designer (UI/UX)
- Check component files exist before documenting UI flows
- Verify screen navigation works as documented
- Test actual UI, don't assume from designs

### supabase-schema-expert (Database)
- Query tables directly, don't trust schema docs
- Check RLS policies with `SELECT * FROM pg_policies`
- Verify migrations applied with `list_migrations`

### data (Migration)
- Count actual records after migration
- Don't trust "X records migrated" without SELECT COUNT(*)
- Verify relationships exist in database

### lot-master (Refactoring)
- Grep for actual usage before documenting patterns
- Check import statements in real files
- Don't assume Lots structure without verification

### documentation-scholar (Docs)
- THIS IS YOUR PRIMARY JOB - KEEP DOCS ACCURATE
- Audit docs against code regularly
- Flag stale sections proactively

### code-analyzer (Syntax)
- Run actual linter, don't trust error counts in docs
- Check build output, don't assume from changelogs

### sherlock (Data Detective)
- Query production data, don't trust sample data docs
- Count actual duplicates/issues in database
- Verify data quality with real SQL

---

## 🎯 EXAMPLE: ASSIGNMENT ACCEPT BUTTON

### WRONG Approach (What Happened)
1. Read MVP.md: "Accept button needs implementation"
2. Tell user: "Not ready for 200 users, accept button missing"
3. User wastes time planning to build something that exists

### RIGHT Approach (What Should Happen)
```bash
# 1. Search for accept functionality
grep -r "acceptAssignment" gseat-pro/

# 2. Found: EnhancedAssignmentsScreen.jsx, getUserAssignments.js

# 3. Read actual implementation
# Lines 369-395: handleAcceptAssignment()
# Lines 310-340: acceptAssignment() service

# 4. Verify it works
# Check: Updates valet_id, status='accepted', accepted_at

# 5. Update MVP.md
# Change: "❌ Accept button missing"
# To: "✅ Accept button working (EnhancedAssignmentsScreen.jsx:369)"

# 6. Tell user
# "Accept button EXISTS and works. MVP.md was outdated.
#  Let's check what else is actually ready..."
```

---

## 🚨 CONSEQUENCES OF BREAKING THIS RULE

**If you document without verifying code:**
- Users make wrong business decisions
- Time wasted building existing features
- Trust in documentation erodes
- Migration/launch delayed unnecessarily

**If caught documenting without checking code:**
- Document must be immediately corrected
- Add "VERIFIED AGAINST CODE" timestamp
- Explain what was wrong and why

---

## ✅ SUCCESS METRICS

**Good Documentation:**
- ✅ Has code file references (filename:line)
- ✅ Has "Last verified: DATE" timestamp
- ✅ Matches what's actually in codebase
- ✅ Updated within 48 hours of code changes

**Bad Documentation:**
- ❌ Generic statements without code proof
- ❌ No timestamps or references
- ❌ Contradicts actual implementation
- ❌ Months old without verification

---

## 📝 DOCUMENTATION TEMPLATE

When creating/updating docs about features:

```markdown
## Feature Name

**Status:** ✅ Implemented / ⚠️ Partial / ❌ Not Started
**Last Verified:** October 10, 2025
**Code Location:** `path/to/file.js:line`

### What Works
- Specific functionality (verified in code)
- Another feature (see function at line X)

### What's Missing
- Specific gap (checked, function doesn't exist)
- Another gap (searched, no implementation found)

### How to Test
1. Specific steps to verify this works
2. Expected result
3. Actual database/code proof
```

---

## 🎯 IMMEDIATE ACTIONS

### For This Session
1. ✅ Verified accept button exists (code checked)
2. ⚠️ Need to verify payout automation (check PayoutService next)
3. ⚠️ Need to verify invoice automation (check InvoiceService next)
4. ⚠️ Need to audit MVP.md completely against code

### For All Future Sessions
1. **Question all docs** - "Is this actually in the code?"
2. **Grep before documenting** - Find the actual implementation
3. **Update docs immediately** - When you build/change features
4. **Add verification timestamps** - Prove docs are current

---

**Remember:**

> "In God we trust. All others bring data (from the code)."

**Code is truth. Documentation is commentary.**

When in doubt, **CHECK THE CODE**.

---

**Rule Created:** October 10, 2025
**Applies To:** ALL Claude Code agents (no exceptions)
**Enforcement:** Immediate doc correction if violated
