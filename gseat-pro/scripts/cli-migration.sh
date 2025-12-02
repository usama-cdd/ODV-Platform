#!/bin/bash

# Firestore to Supabase Migration using CLI Tools
# This script uses Firebase CLI and Supabase CLI for data migration
#
# MIGRATION NOTE: This script references Firebase CLI for migration purposes.
# The Firebase auth references are for Firebase Admin SDK used during data migration.
# After migration is complete, this script can be archived.

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
FIREBASE_PROJECT_ID="gseat-odv"
SUPABASE_PROJECT_ID="bmmfmmdpphbndezgugtx"
SERVICE_ACCOUNT_PATH="../archive/firebase-legacy/google-services.json"
EXPORT_DIR="./firestore-export"
MIGRATION_LOG="migration-$(date +%Y%m%d-%H%M%S).log"

# Collections to migrate (in order of dependencies)
COLLECTIONS=(
    "users"
    "valets" 
    "clients"
    "locations"
    "products"
    "assignments"
    "tickets"
    "ratings"
    "badges"
    "valet_badges"
    "assignment_messages"
    "assignment_notes"
    "payments"
    "payouts"
    "transactions"
    "notifications"
    "audit_logs"
    "voice_channels"
    "equipment"
    "equipment_requests"
    "leaderboards"
    "xp_transactions"
)

# Logging function
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1" | tee -a "$MIGRATION_LOG"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1" | tee -a "$MIGRATION_LOG"
}

warn() {
    echo -e "${YELLOW}[WARN]${NC} $1" | tee -a "$MIGRATION_LOG"
}

info() {
    echo -e "${BLUE}[INFO]${NC} $1" | tee -a "$MIGRATION_LOG"
}

# Check if required tools are installed
check_dependencies() {
    log "Checking dependencies..."
    
    if ! command -v firebase &> /dev/null; then
        error "Firebase CLI not found. Install with: npm install -g firebase-tools"
        exit 1
    fi
    
    if ! command -v supabase &> /dev/null; then
        error "Supabase CLI not found. Install with: npm install -g supabase"
        exit 1
    fi
    
    if ! command -v jq &> /dev/null; then
        error "jq not found. Install with: sudo apt-get install jq (Ubuntu) or brew install jq (Mac)"
        exit 1
    fi
    
    log "✅ All dependencies found"
}

# Setup Firebase authentication
setup_firebase_auth() {
    log "Setting up Firebase authentication..."
    
    if [ ! -f "$SERVICE_ACCOUNT_PATH" ]; then
        error "Service account file not found at: $SERVICE_ACCOUNT_PATH"
        error "Please ensure the Firebase service account JSON file exists"
        exit 1
    fi
    
    # Set environment variable for Firebase Admin SDK
    export GOOGLE_APPLICATION_CREDENTIALS="$SERVICE_ACCOUNT_PATH"
    
    # Login to Firebase CLI (if not already logged in)
    if ! firebase projects:list &> /dev/null; then
        warn "Firebase CLI not authenticated. Please run: firebase login"
        firebase login
    fi
    
    log "✅ Firebase authentication configured"
}

# Setup Supabase connection
setup_supabase_connection() {
    log "Setting up Supabase connection..."
    
    # Check if already logged in
    if ! supabase projects list &> /dev/null; then
        warn "Supabase CLI not authenticated. Please run: supabase login"
        supabase login
    fi
    
    # Link to project if not already linked
    if [ ! -f "./supabase/config.toml" ]; then
        info "Linking to Supabase project..."
        supabase link --project-ref "$SUPABASE_PROJECT_ID"
    fi
    
    log "✅ Supabase connection configured"
}

# Export Firestore data
export_firestore_data() {
    local collection=$1
    log "Exporting Firestore collection: $collection"
    
    # Create export directory
    mkdir -p "$EXPORT_DIR/$collection"
    
    # Export collection using Firebase CLI
    firebase firestore:export "$EXPORT_DIR/$collection" \
        --project "$FIREBASE_PROJECT_ID" \
        --collection-ids "$collection" \
        2>&1 | tee -a "$MIGRATION_LOG"
    
    if [ $? -eq 0 ]; then
        log "✅ Exported $collection successfully"
        return 0
    else
        error "❌ Failed to export $collection"
        return 1
    fi
}

# Convert Firestore export to JSON
convert_to_json() {
    local collection=$1
    log "Converting $collection export to JSON..."
    
    # Find the export file (Firebase creates timestamped directories)
    local export_file=$(find "$EXPORT_DIR/$collection" -name "*.overall_export_metadata" | head -1)
    
    if [ -z "$export_file" ]; then
        error "No export metadata found for $collection"
        return 1
    fi
    
    local export_dir=$(dirname "$export_file")
    local json_file="$EXPORT_DIR/$collection.json"
    
    # Use Firebase CLI to convert to JSON format
    firebase firestore:export-json "$json_file" \
        --project "$FIREBASE_PROJECT_ID" \
        --collection-ids "$collection" \
        2>&1 | tee -a "$MIGRATION_LOG"
    
    if [ -f "$json_file" ]; then
        log "✅ Converted $collection to JSON"
        return 0
    else
        error "❌ Failed to convert $collection to JSON"
        return 1
    fi
}

# Transform JSON data for Supabase
transform_json_data() {
    local collection=$1
    local input_file="$EXPORT_DIR/$collection.json"
    local output_file="$EXPORT_DIR/${collection}_transformed.json"
    
    log "Transforming $collection data for Supabase..."
    
    if [ ! -f "$input_file" ]; then
        error "Input file not found: $input_file"
        return 1
    fi
    
    # Transform the JSON using jq
    jq '
    def transform_timestamps:
        if type == "object" and has("_seconds") then
            (.["_seconds"] | tonumber | strftime("%Y-%m-%dT%H:%M:%S.000Z"))
        else
            .
        end;
    
    def transform_geopoint:
        if type == "object" and has("_latitude") and has("_longitude") then
            "POINT(\(.["_longitude"]) \(.["_latitude"]))"
        else
            .
        end;
    
    def transform_reference:
        if type == "string" and startswith("projects/") then
            split("/") | last
        else
            .
        end;
    
    def camel_to_snake:
        gsub("(?<=[a-z])(?=[A-Z])"; "_") | ascii_downcase;
    
    def transform_object:
        if type == "object" then
            with_entries(
                .key |= camel_to_snake |
                .value |= (transform_timestamps | transform_geopoint | transform_reference | transform_object)
            )
        elif type == "array" then
            map(transform_object)
        else
            .
        end;
    
    map(
        . + {
            created_at: (.createdAt // .created_at // now | strftime("%Y-%m-%dT%H:%M:%S.000Z")),
            updated_at: (.updatedAt // .updated_at // now | strftime("%Y-%m-%dT%H:%M:%S.000Z"))
        } | transform_object
    )
    ' "$input_file" > "$output_file"
    
    if [ $? -eq 0 ]; then
        log "✅ Transformed $collection data"
        return 0
    else
        error "❌ Failed to transform $collection data"
        return 1
    fi
}

# Import data to Supabase
import_to_supabase() {
    local collection=$1
    local table_name=$1  # Assuming collection name matches table name
    local data_file="$EXPORT_DIR/${collection}_transformed.json"
    
    log "Importing $collection to Supabase table: $table_name"
    
    if [ ! -f "$data_file" ]; then
        error "Transformed data file not found: $data_file"
        return 1
    fi
    
    # Check if data file is empty or invalid
    local record_count=$(jq length "$data_file" 2>/dev/null || echo "0")
    
    if [ "$record_count" -eq 0 ]; then
        warn "No records found in $collection, skipping..."
        return 0
    fi
    
    log "Found $record_count records to import"
    
    # Import using Supabase CLI
    supabase db seed --db-url "postgresql://postgres:[YOUR-PASSWORD]@db.bmmfmmdpphbndezgugtx.supabase.co:5432/postgres" \
        --file "$data_file" \
        --table "$table_name" \
        2>&1 | tee -a "$MIGRATION_LOG"
    
    if [ $? -eq 0 ]; then
        log "✅ Imported $collection ($record_count records)"
        return 0
    else
        error "❌ Failed to import $collection"
        return 1
    fi
}

# Validate migration
validate_migration() {
    local collection=$1
    local table_name=$1
    
    log "Validating migration for $collection..."
    
    # Count records in Supabase
    local supabase_count=$(supabase db query "SELECT COUNT(*) FROM $table_name" --output json | jq -r '.[0].count')
    
    # Count records in original JSON
    local json_count=$(jq length "$EXPORT_DIR/${collection}_transformed.json" 2>/dev/null || echo "0")
    
    if [ "$supabase_count" -eq "$json_count" ]; then
        log "✅ Validation passed: $collection ($supabase_count/$json_count records)"
        return 0
    else
        warn "⚠️  Validation warning: $collection ($supabase_count/$json_count records)"
        return 1
    fi
}

# Migrate single collection
migrate_collection() {
    local collection=$1
    
    log "Starting migration for collection: $collection"
    
    # Step 1: Export from Firestore
    if ! export_firestore_data "$collection"; then
        error "Failed to export $collection"
        return 1
    fi
    
    # Step 2: Convert to JSON
    if ! convert_to_json "$collection"; then
        error "Failed to convert $collection"
        return 1
    fi
    
    # Step 3: Transform data
    if ! transform_json_data "$collection"; then
        error "Failed to transform $collection"
        return 1
    fi
    
    # Step 4: Import to Supabase
    if ! import_to_supabase "$collection"; then
        error "Failed to import $collection"
        return 1
    fi
    
    # Step 5: Validate
    validate_migration "$collection"
    
    log "✅ Completed migration for $collection"
}

# Main migration function
migrate_all() {
    log "🚀 Starting Firestore to Supabase migration..."
    
    local success_count=0
    local total_count=${#COLLECTIONS[@]}
    
    for collection in "${COLLECTIONS[@]}"; do
        info "Processing collection $((success_count + 1))/$total_count: $collection"
        
        if migrate_collection "$collection"; then
            ((success_count++))
        else
            error "Migration failed for $collection"
        fi
        
        # Small delay between collections
        sleep 2
    done
    
    log "🎉 Migration completed: $success_count/$total_count collections migrated successfully"
    
    # Generate summary report
    generate_summary_report
}

# Generate summary report
generate_summary_report() {
    local report_file="migration-summary-$(date +%Y%m%d-%H%M%S).md"
    
    cat > "$report_file" << EOF
# Firestore to Supabase Migration Report

**Date:** $(date)
**Total Collections:** ${#COLLECTIONS[@]}

## Migration Results

| Collection | Status | Records | Notes |
|------------|--------|---------|-------|
EOF

    for collection in "${COLLECTIONS[@]}"; do
        local status="❌ Failed"
        local records="0"
        
        if [ -f "$EXPORT_DIR/${collection}_transformed.json" ]; then
            records=$(jq length "$EXPORT_DIR/${collection}_transformed.json" 2>/dev/null || echo "0")
            if [ "$records" -gt 0 ]; then
                status="✅ Success"
            fi
        fi
        
        echo "| $collection | $status | $records | |" >> "$report_file"
    done
    
    cat >> "$report_file" << EOF

## Files Generated

- Migration Log: \`$MIGRATION_LOG\`
- Export Directory: \`$EXPORT_DIR/\`
- Summary Report: \`$report_file\`

## Next Steps

1. Review the migration log for any errors
2. Validate data integrity in Supabase
3. Update application configuration
4. Test application functionality
5. Clean up export files when satisfied

EOF

    log "📊 Summary report generated: $report_file"
}

# Main execution
main() {
    log "🔥 Firestore to Supabase CLI Migration Tool"
    log "=========================================="
    
    # Parse command line arguments
    case "${1:-all}" in
        "check")
            check_dependencies
            ;;
        "setup")
            check_dependencies
            setup_firebase_auth
            setup_supabase_connection
            ;;
        "all")
            check_dependencies
            setup_firebase_auth
            setup_supabase_connection
            migrate_all
            ;;
        *)
            # Migrate specific collection
            check_dependencies
            setup_firebase_auth
            setup_supabase_connection
            migrate_collection "$1"
            ;;
    esac
}

# Run main function with all arguments
main "$@"
