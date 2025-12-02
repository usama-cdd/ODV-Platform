#!/bin/bash

# Test Firebase and Supabase connections before migration
# This script verifies that all authentication and connections are working

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

log() {
    echo -e "${GREEN}[TEST]${NC} $1"
}

warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

# Configuration
FIREBASE_PROJECT_ID="gseat-odv"
SUPABASE_PROJECT_ID="bmmfmmdpphbndezgugtx"
SERVICE_ACCOUNT_PATH="../archive/firebase-legacy/google-services.json"

test_dependencies() {
    log "Testing dependencies..."
    
    local missing=()
    
    if ! command -v firebase &> /dev/null; then
        missing+=("firebase-tools")
    fi
    
    if ! command -v supabase &> /dev/null; then
        missing+=("supabase")
    fi
    
    if ! command -v jq &> /dev/null; then
        missing+=("jq")
    fi
    
    if [ ${#missing[@]} -eq 0 ]; then
        log "✅ All dependencies found"
        return 0
    else
        error "❌ Missing dependencies: ${missing[*]}"
        error "Run ./setup-migration.sh to install them"
        return 1
    fi
}

test_firebase_connection() {
    log "Testing Firebase connection..."
    
    # Check service account file
    if [ ! -f "$SERVICE_ACCOUNT_PATH" ]; then
        error "❌ Service account file not found: $SERVICE_ACCOUNT_PATH"
        return 1
    fi
    
    # Set environment variable
    export GOOGLE_APPLICATION_CREDENTIALS="$SERVICE_ACCOUNT_PATH"
    
    # Test Firebase CLI authentication
    if firebase projects:list &> /dev/null; then
        log "✅ Firebase CLI authenticated"
    else
        error "❌ Firebase CLI not authenticated. Run: firebase login"
        return 1
    fi
    
    # Test specific project access
    if firebase projects:list | grep -q "$FIREBASE_PROJECT_ID"; then
        log "✅ Firebase project '$FIREBASE_PROJECT_ID' accessible"
    else
        error "❌ Firebase project '$FIREBASE_PROJECT_ID' not found or not accessible"
        return 1
    fi
    
    # Test Firestore access
    info "Testing Firestore access..."
    local collections=$(firebase firestore:collections:list --project "$FIREBASE_PROJECT_ID" 2>/dev/null | head -5)
    
    if [ -n "$collections" ]; then
        log "✅ Firestore accessible"
        info "Sample collections found:"
        echo "$collections" | while read -r collection; do
            info "  - $collection"
        done
    else
        warn "⚠️  No collections found or Firestore access limited"
    fi
    
    return 0
}

test_supabase_connection() {
    log "Testing Supabase connection..."
    
    # Test Supabase CLI authentication
    if supabase projects list &> /dev/null; then
        log "✅ Supabase CLI authenticated"
    else
        error "❌ Supabase CLI not authenticated. Run: supabase login"
        return 1
    fi
    
    # Test specific project access
    if supabase projects list | grep -q "$SUPABASE_PROJECT_ID"; then
        log "✅ Supabase project '$SUPABASE_PROJECT_ID' accessible"
    else
        error "❌ Supabase project '$SUPABASE_PROJECT_ID' not found or not accessible"
        return 1
    fi
    
    # Test database connection
    info "Testing database connection..."
    local table_count=$(supabase db query "SELECT COUNT(*) as table_count FROM information_schema.tables WHERE table_schema = 'public'" --project-ref "$SUPABASE_PROJECT_ID" --output json 2>/dev/null | jq -r '.[0].table_count' 2>/dev/null || echo "0")
    
    if [ "$table_count" -gt 0 ]; then
        log "✅ Supabase database accessible ($table_count tables found)"
    else
        warn "⚠️  Supabase database connection issue or no tables found"
    fi
    
    return 0
}

test_sample_migration() {
    log "Testing sample data migration (dry run)..."
    
    # Create a temporary test collection export
    local test_dir="./test-export"
    mkdir -p "$test_dir"
    
    # Try to export a small sample from Firestore
    info "Attempting to export sample data..."
    
    # Get list of collections
    local collections=$(firebase firestore:collections:list --project "$FIREBASE_PROJECT_ID" 2>/dev/null | head -3)
    
    if [ -n "$collections" ]; then
        local first_collection=$(echo "$collections" | head -1)
        info "Testing export of collection: $first_collection"
        
        # Try to export just metadata (no actual data)
        if firebase firestore:export "$test_dir" --project "$FIREBASE_PROJECT_ID" --collection-ids "$first_collection" --shallow &> /dev/null; then
            log "✅ Sample export successful"
            rm -rf "$test_dir"
        else
            warn "⚠️  Sample export failed - check permissions"
        fi
    else
        warn "⚠️  No collections found for testing"
    fi
}

print_migration_readiness() {
    log "Migration Readiness Summary"
    echo "=" * 50
    
    info "Firebase Project: $FIREBASE_PROJECT_ID"
    info "Supabase Project: $SUPABASE_PROJECT_ID"
    info "Service Account: $SERVICE_ACCOUNT_PATH"
    
    echo
    info "Ready to migrate! Run one of these commands:"
    info "  ./cli-migration.sh all              # Migrate all collections"
    info "  ./cli-migration.sh users            # Migrate specific collection"
    info "  python3 migrate_with_cli.py         # Python version"
    
    echo
    warn "Important notes:"
    warn "- Migration will use UPSERT operations (safe to re-run)"
    warn "- Large collections may take time to migrate"
    warn "- Monitor the migration logs for any errors"
    warn "- Validate data integrity after migration"
}

# Main execution
main() {
    log "🧪 Testing Migration Environment"
    log "==============================="
    
    local tests_passed=0
    local total_tests=4
    
    # Run tests
    if test_dependencies; then
        ((tests_passed++))
    fi
    
    if test_firebase_connection; then
        ((tests_passed++))
    fi
    
    if test_supabase_connection; then
        ((tests_passed++))
    fi
    
    if test_sample_migration; then
        ((tests_passed++))
    fi
    
    echo
    log "Test Results: $tests_passed/$total_tests passed"
    
    if [ $tests_passed -eq $total_tests ]; then
        log "🎉 All tests passed!"
        print_migration_readiness
        exit 0
    else
        error "❌ Some tests failed. Please fix the issues before migrating."
        exit 1
    fi
}

# Run main function
main "$@"
