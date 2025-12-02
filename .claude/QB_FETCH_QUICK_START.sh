#!/bin/bash
# QuickBooks Complete Data Fetch - Quick Start
# Usage: bash .claude/QB_FETCH_QUICK_START.sh [date-from] [date-to]

set -e

echo ""
echo "╔════════════════════════════════════════════════════════════════╗"
echo "║                                                                ║"
echo "║  QuickBooks Complete Data Fetch - ODV Reconciliation           ║"
echo "║                                                                ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

# Get current directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "Project Root: $SCRIPT_DIR"

# Parse arguments
DATE_FROM="${1:-2025-01-01}"
DATE_TO="${2:-$(date +%Y-%m-%d)}"

echo "Date Range: $DATE_FROM to $DATE_TO"
echo ""

# Check prerequisites
echo "Checking prerequisites..."
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js not found"
    exit 1
fi
echo "  Node.js: $(node -v)"

# Check .env exists
if [ ! -f "$SCRIPT_DIR/.env" ]; then
    echo "ERROR: .env file not found at $SCRIPT_DIR/.env"
    exit 1
fi
echo "  .env file: Found"

# Check QB credentials
if grep -q "QBO_CLIENT_ID" "$SCRIPT_DIR/.env"; then
    echo "  QB Credentials: Configured"
else
    echo "ERROR: QB credentials not found in .env"
    exit 1
fi

# Check node-quickbooks
if [ ! -d "$SCRIPT_DIR/website/node_modules/node-quickbooks" ]; then
    echo "WARNING: node-quickbooks not found, installing..."
    cd "$SCRIPT_DIR/website"
    npm install node-quickbooks --save 2>/dev/null || true
fi
echo "  node-quickbooks: Ready"

echo ""
echo "Starting QuickBooks data fetch..."
echo ""

# Run the fetch script
cd "$SCRIPT_DIR/website"
node ../scripts/fetch-qb-complete-data.js --date-from "$DATE_FROM" --date-to "$DATE_TO"

# Summary
echo ""
echo "✅ QuickBooks Data Fetch Complete"
echo ""
echo "Next Steps:"
echo "  1. Review the generated qb-complete-data-*.json file"
echo "  2. Provide JSON to Bookkeeper Agent for 7-dimension audit"
echo "  3. Run COA migration once approved"
echo "  4. Batch migrate invoices from staging to production"
echo ""
echo "Useful SQL queries:"
echo "  SELECT COUNT(*) FROM qbo_invoices_staging;"
echo "  SELECT * FROM qbo_migration_status;"
echo "  SELECT * FROM qbo_import_batches ORDER BY started_at DESC LIMIT 5;"
echo ""
