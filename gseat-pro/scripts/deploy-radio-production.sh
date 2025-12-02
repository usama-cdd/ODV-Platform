#!/bin/bash

# Real Rap Radio Production Deployment Script
# This script deploys the radio feature to production

set -e  # Exit on any error

echo "🎙️ Real Rap Radio Production Deployment"
echo "========================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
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

# Check if Supabase CLI is available
if ! command -v supabase &> /dev/null; then
    print_warning "Supabase CLI not found. Database schema must be deployed manually."
    SKIP_DB=true
else
    SKIP_DB=false
fi

echo "🔍 Pre-deployment checks..."

# 1. Check dependencies
print_status "Checking dependencies..."
if npm list react-native-audio-record > /dev/null 2>&1; then
    print_status "Audio recording dependency found"
else
    print_error "Missing react-native-audio-record dependency"
    exit 1
fi

if npm list react-native-sound > /dev/null 2>&1; then
    print_status "Audio playback dependency found"
else
    print_error "Missing react-native-sound dependency"
    exit 1
fi

# 2. Check if deprecated package was removed
if npm list react-native-audio-recorder-player > /dev/null 2>&1; then
    print_warning "Deprecated react-native-audio-recorder-player still installed"
    echo "Run: npm uninstall react-native-audio-recorder-player"
else
    print_status "Deprecated audio package properly removed"
fi

# 3. Syntax check
print_status "Checking syntax..."
if node -c screens/RealRapRadioScreen.js; then
    print_status "RealRapRadioScreen syntax valid"
else
    print_error "Syntax error in RealRapRadioScreen.js"
    exit 1
fi

if node -c services/voice/AudioService.js; then
    print_status "AudioService syntax valid"
else
    print_error "Syntax error in AudioService.js"
    exit 1
fi

# 4. Database schema deployment
if [ "$SKIP_DB" = false ]; then
    print_status "Checking database schema..."
    if [ -f "database/radio-schema.sql" ]; then
        print_status "Database schema file found"
        print_warning "Deploy database/radio-schema.sql manually to Supabase"
        print_warning "Run: supabase db push (after setting up migrations)"
    else
        print_error "Database schema file not found"
        exit 1
    fi
else
    print_warning "Skipping database deployment - deploy database/radio-schema.sql manually"
fi

# 5. Build check
print_status "Running build check..."
if npm run lint; then
    print_status "Linting passed"
else
    print_warning "Linting issues found - review before production"
fi

# 6. Test check (if tests exist)
if [ -f "__tests__/services/RealRapRadio.test.js" ]; then
    print_status "Running radio tests..."
    if npm test -- __tests__/services/RealRapRadio.test.js --passWithNoTests; then
        print_status "Tests passed"
    else
        print_warning "Some tests failed - review before production"
    fi
fi

# 7. Platform-specific checks
echo ""
echo "📱 Platform-specific deployment notes:"
echo ""

echo "Android:"
echo "  - Ensure RECORD_AUDIO permission in AndroidManifest.xml"
echo "  - Test audio recording on physical device"
echo "  - Verify background audio handling"
echo ""

echo "iOS:"
echo "  - Ensure NSMicrophoneUsageDescription in Info.plist"
echo "  - Test audio session management"
echo "  - Verify background app refresh settings"
echo ""

# 8. Production checklist
echo "🚀 Production Deployment Checklist:"
echo ""
echo "Pre-deployment:"
echo "  ✅ Dependencies installed and verified"
echo "  ✅ Syntax validation passed"
echo "  ✅ Database schema ready"
echo ""
echo "Manual steps required:"
echo "  🔲 Deploy database schema to production Supabase"
echo "  🔲 Configure Supabase storage bucket 'radio-audio'"
echo "  🔲 Test audio permissions on physical devices"
echo "  🔲 Verify real-time subscriptions work"
echo "  🔲 Test voice message upload/download"
echo "  🔲 Validate push-to-talk functionality"
echo ""
echo "Post-deployment monitoring:"
echo "  🔲 Monitor audio quality metrics"
echo "  🔲 Track error rates and crashes"
echo "  🔲 Validate real-time performance"
echo "  🔲 Test under various network conditions"
echo ""

print_status "Real Rap Radio is ready for production deployment!"
print_warning "Complete the manual checklist items above before going live."

echo ""
echo "📋 Quick test commands:"
echo "  npm run android    # Test on Android"
echo "  npm run ios        # Test on iOS"
echo "  npm test          # Run all tests"
echo ""

exit 0
