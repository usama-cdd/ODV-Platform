#!/bin/bash
# Complete QuickBooks Data Export & Analysis - Quick Start
#
# Purpose: Export ALL QB data, analyze current organization, prepare for ODV system design
# Usage: bash .claude/QB_COMPLETE_EXPORT_QUICK_START.sh [date-from] [date-to]
#
# Example:
#   bash .claude/QB_COMPLETE_EXPORT_QUICK_START.sh 2020-01-01 2025-10-31
#   bash .claude/QB_COMPLETE_EXPORT_QUICK_START.sh  # Uses defaults: 2020-01-01 to today

set -e

echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║                                                                ║"
echo "║  Complete QB Data Export & Analysis - ODV Reconciliation      ║"
echo "║                                                                ║"
echo "║  Step 1: Fetch EVERY transaction from QB                      ║"
echo "║  Step 2: Analyze how QB is currently organized                ║"
echo "║  Step 3: Prepare for ODV 'bullet-proof' system design         ║"
echo "║                                                                ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

# Get current directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "Project Root: $SCRIPT_DIR"

# Parse arguments
DATE_FROM="${1:-2020-01-01}"
DATE_TO="${2:-$(date +%Y-%m-%d)}"

echo "📅 Date Range: $DATE_FROM to $DATE_TO"
echo ""

# Verify prerequisites
echo "Checking prerequisites..."

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ ERROR: Node.js not found"
    exit 1
fi
echo "  ✅ Node.js: $(node -v)"

# Check .env
if [ ! -f "$SCRIPT_DIR/.env" ]; then
    echo "❌ ERROR: .env file not found"
    exit 1
fi
echo "  ✅ .env file: Found"

# Check QB credentials
if ! grep -q "QBO_ACCESS_TOKEN\|QBO_REALM_ID" "$SCRIPT_DIR/.env"; then
    echo "❌ ERROR: QB credentials not fully configured in .env"
    echo "   Need: QBO_ACCESS_TOKEN, QBO_REALM_ID, QBO_REFRESH_TOKEN"
    exit 1
fi
echo "  ✅ QB Credentials: Configured"

# Check scripts exist
if [ ! -f "$SCRIPT_DIR/scripts/export-complete-qb-dataset.js" ]; then
    echo "❌ ERROR: export-complete-qb-dataset.js not found"
    exit 1
fi
echo "  ✅ Export script: Ready"

if [ ! -f "$SCRIPT_DIR/scripts/analyze-qb-organization.js" ]; then
    echo "❌ ERROR: analyze-qb-organization.js not found"
    exit 1
fi
echo "  ✅ Analysis script: Ready"

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "STEP 1: EXPORTING COMPLETE QB DATASET"
echo "═══════════════════════════════════════════════════════════════"
echo ""

cd "$SCRIPT_DIR"
node scripts/export-complete-qb-dataset.js --date-from "$DATE_FROM" --date-to "$DATE_TO"

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "STEP 2: ANALYZING QB ORGANIZATION"
echo "═══════════════════════════════════════════════════════════════"
echo ""

node scripts/analyze-qb-organization.js

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "✅ EXPORT & ANALYSIS COMPLETE"
echo "═══════════════════════════════════════════════════════════════"
echo ""

echo "📁 Generated Files:"
echo "  .claude/QB_DATA_EXPORT_*.json       (Complete QB transaction data)"
echo "  .claude/QB_EXPORT_SUMMARY_*.json    (Export summary statistics)"
echo ""

echo "🔍 NEXT STEPS:"
echo ""
echo "Step 3: Design ODV 'Bullet-Proof' System Approach"
echo "--------"
echo "  1. Review QB_DATA_EXPORT_*.json for complete transaction landscape"
echo "  2. Review analysis output above for current QB organization"
echo "  3. Run: node scripts/design-odv-coa-strategy.js"
echo "  4. Create QB → ODV account mapping (using analysis recommendations)"
echo "  5. Design customer → client matching strategy"
echo ""

echo "Step 4: Execute Migration"
echo "--------"
echo "  1. Run Bookkeeper audit: node scripts/run-bookkeeper-audit.js"
echo "  2. Review audit recommendations"
echo "  3. Execute COA Migration skill"
echo "  4. Verify results"
echo ""

echo "💡 Key Files:"
echo "  .claude/QB_DATA_DISCOVERY.md         (Previous findings)"
echo "  .claude/QB_RECONCILIATION_PHASE2.md  (Strategy)"
echo "  bricksOS/finance/logic/ODVChartOfAccounts.js (Correct COA)"
echo ""

echo "🚀 Ready for next phase!"
echo ""
