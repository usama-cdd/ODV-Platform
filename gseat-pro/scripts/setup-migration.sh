#!/bin/bash

# Setup script for Firestore to Supabase migration
# This script installs dependencies and configures the migration environment
#
# MIGRATION NOTE: This script sets up Firebase CLI for migration purposes.
# The Firebase references are for migration tooling only.
# After migration is complete, this script can be archived.

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

log() {
    echo -e "${GREEN}[SETUP]${NC} $1"
}

warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if running on supported OS
check_os() {
    log "Checking operating system..."
    
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        OS="linux"
        PACKAGE_MANAGER="apt"
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        OS="macos"
        PACKAGE_MANAGER="brew"
    else
        error "Unsupported operating system: $OSTYPE"
        exit 1
    fi
    
    log "✅ Detected $OS"
}

# Install Node.js and npm if not present
install_nodejs() {
    log "Checking Node.js installation..."
    
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        log "✅ Node.js already installed: $NODE_VERSION"
        return 0
    fi
    
    log "Installing Node.js..."
    
    if [[ "$OS" == "linux" ]]; then
        # Install Node.js via NodeSource repository
        curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
        sudo apt-get install -y nodejs
    elif [[ "$OS" == "macos" ]]; then
        if command -v brew &> /dev/null; then
            brew install node
        else
            error "Homebrew not found. Please install Node.js manually from https://nodejs.org/"
            exit 1
        fi
    fi
    
    log "✅ Node.js installed"
}

# Install Firebase CLI
install_firebase_cli() {
    log "Checking Firebase CLI..."
    
    if command -v firebase &> /dev/null; then
        FIREBASE_VERSION=$(firebase --version)
        log "✅ Firebase CLI already installed: $FIREBASE_VERSION"
        return 0
    fi
    
    log "Installing Firebase CLI..."
    npm install -g firebase-tools
    
    log "✅ Firebase CLI installed"
}

# Install Supabase CLI
install_supabase_cli() {
    log "Checking Supabase CLI..."
    
    if command -v supabase &> /dev/null; then
        SUPABASE_VERSION=$(supabase --version)
        log "✅ Supabase CLI already installed: $SUPABASE_VERSION"
        return 0
    fi
    
    log "Installing Supabase CLI..."
    npm install -g supabase
    
    log "✅ Supabase CLI installed"
}

# Install jq for JSON processing
install_jq() {
    log "Checking jq..."
    
    if command -v jq &> /dev/null; then
        JQ_VERSION=$(jq --version)
        log "✅ jq already installed: $JQ_VERSION"
        return 0
    fi
    
    log "Installing jq..."
    
    if [[ "$OS" == "linux" ]]; then
        sudo apt-get update
        sudo apt-get install -y jq
    elif [[ "$OS" == "macos" ]]; then
        brew install jq
    fi
    
    log "✅ jq installed"
}

# Install Python dependencies
install_python_deps() {
    log "Checking Python..."
    
    if ! command -v python3 &> /dev/null; then
        error "Python 3 not found. Please install Python 3.8 or later"
        exit 1
    fi
    
    PYTHON_VERSION=$(python3 --version)
    log "✅ Python found: $PYTHON_VERSION"
    
    # No additional Python packages needed for the CLI-based approach
}

# Setup Firebase authentication
setup_firebase_auth() {
    log "Setting up Firebase authentication..."
    
    # Check if service account file exists
    SERVICE_ACCOUNT="../archive/firebase-legacy/google-services.json"
    
    if [[ ! -f "$SERVICE_ACCOUNT" ]]; then
        warn "Service account file not found at: $SERVICE_ACCOUNT"
        warn "Please ensure you have the Firebase service account JSON file"
        warn "You can download it from:"
        warn "  1. Go to Firebase Console"
        warn "  2. Project Settings > Service Accounts"
        warn "  3. Generate new private key"
        warn "  4. Save as google-services.json in gseat-pro/archive/firebase-legacy/"
        return 1
    fi
    
    log "✅ Service account file found"
    
    # Set environment variable
    export GOOGLE_APPLICATION_CREDENTIALS="$SERVICE_ACCOUNT"
    
    # Check if Firebase CLI is authenticated
    if firebase projects:list &> /dev/null; then
        log "✅ Firebase CLI already authenticated"
    else
        warn "Firebase CLI not authenticated"
        warn "Please run: firebase login"
        warn "Then update FIREBASE_PROJECT_ID in the migration scripts"
    fi
}

# Setup Supabase authentication
setup_supabase_auth() {
    log "Setting up Supabase authentication..."
    
    if supabase projects list &> /dev/null; then
        log "✅ Supabase CLI already authenticated"
    else
        warn "Supabase CLI not authenticated"
        warn "Please run: supabase login"
    fi
}

# Create configuration file
create_config() {
    log "Creating configuration file..."
    
    CONFIG_FILE="migration-config.json"
    
    cat > "$CONFIG_FILE" << EOF
{
  "firebase": {
    "projectId": "your-firebase-project-id",
    "serviceAccountPath": "../archive/firebase-legacy/google-services.json"
  },
  "supabase": {
    "projectId": "bmmfmmdpphbndezgugtx",
    "url": "https://bmmfmmdpphbndezgugtx.supabase.co"
  },
  "collections": [
    "users",
    "valets",
    "clients",
    "assignments",
    "tickets",
    "ratings",
    "badges",
    "valet_badges",
    "assignment_messages",
    "payments",
    "notifications"
  ]
}
EOF
    
    log "✅ Configuration file created: $CONFIG_FILE"
    warn "Please update the Firebase project ID in $CONFIG_FILE"
}

# Make scripts executable
make_executable() {
    log "Making scripts executable..."
    
    chmod +x cli-migration.sh
    chmod +x migrate_with_cli.py
    chmod +x setup-migration.sh
    
    log "✅ Scripts are now executable"
}

# Print usage instructions
print_usage() {
    log "🎉 Setup completed successfully!"
    echo
    echo "Next steps:"
    echo "1. Update Firebase project ID in migration-config.json"
    echo "2. Authenticate with Firebase: firebase login"
    echo "3. Authenticate with Supabase: supabase login"
    echo "4. Run migration:"
    echo "   ./cli-migration.sh all              # Migrate all collections"
    echo "   ./cli-migration.sh valets           # Migrate specific collection"
    echo "   python3 migrate_with_cli.py         # Python version"
    echo "   python3 migrate_with_cli.py valets  # Python version (specific collection)"
    echo
    echo "Files created:"
    echo "- migration-config.json (update Firebase project ID)"
    echo "- Migration logs will be created during execution"
    echo
}

# Main execution
main() {
    log "🚀 Setting up Firestore to Supabase migration environment"
    log "========================================================"
    
    check_os
    install_nodejs
    install_firebase_cli
    install_supabase_cli
    install_jq
    install_python_deps
    setup_firebase_auth
    setup_supabase_auth
    create_config
    make_executable
    print_usage
}

# Run main function
main "$@"
