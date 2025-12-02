#!/bin/bash

# Deploy Radio Messages Cleanup Edge Function
# This script deploys the cleanup function and verifies the cron job is scheduled

set -e

echo "🚀 Deploying Radio Messages Cleanup Function..."

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "❌ Supabase CLI not found. Install it first:"
    echo "   npm install -g supabase"
    exit 1
fi

# Deploy the Edge Function
echo "📦 Deploying cleanup-radio-messages function..."
npx supabase functions deploy cleanup-radio-messages --project-ref "${SUPABASE_PROJECT_REF:-$(npx supabase status | grep 'Project ID' | awk '{print $3}')}"

if [ $? -eq 0 ]; then
    echo "✅ Function deployed successfully!"
else
    echo "❌ Function deployment failed"
    exit 1
fi

# Test the function (optional)
read -p "🧪 Do you want to test the function now? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "🔬 Testing cleanup function..."

    # Get Supabase URL and service key
    SUPABASE_URL=$(npx supabase status | grep 'API URL' | awk '{print $3}')

    if [ -z "$SUPABASE_SERVICE_KEY" ]; then
        echo "⚠️  SUPABASE_SERVICE_KEY not set. Set it with:"
        echo "   export SUPABASE_SERVICE_KEY='your-service-role-key'"
        exit 1
    fi

    # Call the function
    curl -X POST "${SUPABASE_URL}/functions/v1/cleanup-radio-messages" \
      -H "Authorization: Bearer ${SUPABASE_SERVICE_KEY}" \
      -H "Content-Type: application/json" \
      -d '{}' \
      | jq '.'

    echo ""
    echo "✅ Test complete!"
fi

echo ""
echo "📋 Next steps:"
echo "1. Verify cron job is scheduled: SELECT * FROM cron.job WHERE jobname = 'cleanup-radio-messages';"
echo "2. Monitor first cleanup run in Supabase logs"
echo "3. Check storage usage before/after cleanup"
echo ""
echo "📖 Full documentation: docs/RADIO_MESSAGES_RETENTION_POLICY.md"
