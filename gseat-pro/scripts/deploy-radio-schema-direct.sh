#!/bin/bash

# Direct Radio Schema Deployment
# Deploys radio schema directly to Supabase using SQL

set -e

echo "🎙️ Direct Radio Schema Deployment"
echo "=================================="

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

print_status() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    print_error "Must be run from gseat-pro directory"
    exit 1
fi

# Check if migration file exists
MIGRATION_FILE="supabase/migrations/20250104145000_create_radio_tables.sql"
if [ ! -f "$MIGRATION_FILE" ]; then
    print_error "Migration file not found: $MIGRATION_FILE"
    exit 1
fi

print_status "Migration file found: $MIGRATION_FILE"

# Try to execute the SQL directly
echo ""
echo "🚀 Deploying radio schema directly to Supabase..."

# Use supabase db reset to apply all migrations including our new one
if supabase db reset; then
    print_status "✨ Radio schema deployed successfully!"
    echo ""
    echo "🎉 Real Rap Radio database is ready!"
    echo ""
    echo "📋 What was deployed:"
    echo "  ✅ radio_channels table"
    echo "  ✅ radio_messages table" 
    echo "  ✅ radio_conversations table"
    echo "  ✅ radio_conversation_participants table"
    echo "  ✅ Row Level Security policies"
    echo "  ✅ Storage bucket 'radio-audio'"
    echo "  ✅ Real-time subscriptions"
    echo "  ✅ Default channels (General, Emergency)"
    echo ""
    echo "🧪 Next steps:"
    echo "1. Test the radio functionality in the app"
    echo "2. Verify audio upload/download works"
    echo "3. Check real-time message synchronization"
    echo ""
else
    print_warning "Direct deployment failed. Using manual approach..."
    echo ""
    echo "📋 Manual Deployment Instructions:"
    echo "1. Go to https://supabase.com/dashboard/project/bmmfmmdpphbndezgugtx"
    echo "2. Navigate to SQL Editor"
    echo "3. Copy and paste the following SQL:"
    echo ""
    echo "-- Copy from here --"
    cat "$MIGRATION_FILE"
    echo "-- Copy to here --"
    echo ""
    echo "4. Click 'Run' to execute the SQL"
    echo ""
fi

print_status "🎙️ Radio schema deployment process complete!"
