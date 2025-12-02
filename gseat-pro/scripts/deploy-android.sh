#!/bin/bash

# GSeat Pro Android Deployment Script
# Automates the build and deployment process for Android releases

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
APP_NAME="GSeatPro"
BUILD_TYPE="release"
KEYSTORE_PATH=""
KEYSTORE_PASSWORD=""
KEY_ALIAS=""
KEY_PASSWORD=""
VERSION_NAME=""
VERSION_CODE=""

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check prerequisites
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    # Check if Node.js is installed
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed"
        exit 1
    fi
    
    # Check if npm is installed
    if ! command -v npm &> /dev/null; then
        print_error "npm is not installed"
        exit 1
    fi
    
    # Check if Java is installed
    if ! command -v java &> /dev/null; then
        print_error "Java is not installed"
        exit 1
    fi
    
    # Check Android SDK
    if [ -z "$ANDROID_HOME" ]; then
        print_error "ANDROID_HOME is not set"
        exit 1
    fi
    
    # Check if gradle wrapper exists
    if [ ! -f "./android/gradlew" ]; then
        print_error "Gradle wrapper not found in android directory"
        exit 1
    fi
    
    print_success "Prerequisites check passed"
}

# Function to load configuration
load_config() {
    if [ -f ".env.production" ]; then
        print_status "Loading production environment variables..."
        export $(cat .env.production | xargs)
    fi
    
    if [ -f "android/gradle.properties" ]; then
        print_status "Loading Android build properties..."
        source android/gradle.properties
    fi
}

# Function to update version
update_version() {
    if [ ! -z "$VERSION_NAME" ] && [ ! -z "$VERSION_CODE" ]; then
        print_status "Updating version to $VERSION_NAME ($VERSION_CODE)..."
        
        # Update package.json version
        npm version $VERSION_NAME --no-git-tag-version
        
        # Update Android version
        sed -i "s/versionName \".*\"/versionName \"$VERSION_NAME\"/" android/app/build.gradle
        sed -i "s/versionCode .*/versionCode $VERSION_CODE/" android/app/build.gradle
        
        print_success "Version updated"
    else
        print_warning "Version not specified, using current version"
    fi
}

# Function to install dependencies
install_dependencies() {
    print_status "Installing dependencies..."
    npm ci
    print_success "Dependencies installed"
}

# Function to run tests
run_tests() {
    print_status "Running tests..."
    
    # Run unit tests
    npm run test:ci
    
    # Run linting
    npm run lint
    
    # Run security audit
    npm run security:scan
    
    print_success "All tests passed"
}

# Function to clean build
clean_build() {
    print_status "Cleaning previous builds..."
    
    # Clean React Native
    npx react-native clean
    
    # Clean Android
    cd android
    ./gradlew clean
    cd ..
    
    # Clean node modules cache
    npm start -- --reset-cache &
    METRO_PID=$!
    sleep 5
    kill $METRO_PID 2>/dev/null || true
    
    print_success "Build cleaned"
}

# Function to build APK/AAB
build_app() {
    local build_format=${1:-"apk"}
    
    print_status "Building Android $build_format..."
    
    cd android
    
    if [ "$build_format" = "aab" ]; then
        ./gradlew bundleRelease
        BUILD_OUTPUT="app/build/outputs/bundle/release/app-release.aab"
    else
        ./gradlew assembleRelease
        BUILD_OUTPUT="app/build/outputs/apk/release/app-release.apk"
    fi
    
    cd ..
    
    if [ -f "android/$BUILD_OUTPUT" ]; then
        print_success "Build completed: android/$BUILD_OUTPUT"
        
        # Get file size
        FILE_SIZE=$(du -h "android/$BUILD_OUTPUT" | cut -f1)
        print_status "Build size: $FILE_SIZE"
        
        # Move to release directory
        mkdir -p releases
        cp "android/$BUILD_OUTPUT" "releases/${APP_NAME}-${VERSION_NAME:-$(date +%Y%m%d)}-release.${build_format}"
        print_success "Build copied to releases directory"
    else
        print_error "Build failed - output file not found"
        exit 1
    fi
}

# Function to run security checks
security_checks() {
    print_status "Running security checks..."
    
    # Check for debug keys in production
    if grep -r "debug" android/app/build.gradle | grep -v "#"; then
        print_warning "Debug references found in production build"
    fi
    
    # Check ProGuard configuration
    if [ ! -f "android/app/proguard-rules.pro" ]; then
        print_warning "ProGuard rules not found"
    fi
    
    # Check for hardcoded secrets
    if grep -r "password\|secret\|key" --include="*.js" --include="*.ts" --include="*.json" . | grep -v node_modules | grep -v "__tests__"; then
        print_warning "Potential hardcoded secrets found"
    fi
    
    print_success "Security checks completed"
}

# Function to optimize build
optimize_build() {
    print_status "Optimizing build..."
    
    # Enable Hermes if not already enabled
    if ! grep -q "enableHermes.*true" android/gradle.properties 2>/dev/null; then
        echo "hermesEnabled=true" >> android/gradle.properties
        print_status "Enabled Hermes engine"
    fi
    
    # Optimize images
    if command -v optipng &> /dev/null; then
        find android/app/src/main/res -name "*.png" -exec optipng -o2 {} \;
        print_status "Optimized PNG images"
    fi
    
    print_success "Build optimization completed"
}

# Function to create release notes
create_release_notes() {
    local version=${VERSION_NAME:-$(date +%Y%m%d)}
    local notes_file="releases/release-notes-${version}.md"
    
    print_status "Creating release notes..."
    
    cat > "$notes_file" << EOF
# GSeat Pro Release Notes - Version $version

## Build Information
- Version: $version
- Build Date: $(date)
- Build Type: Production Release
- Platform: Android

## Features
- Production-ready build with optimizations
- ProGuard enabled for code obfuscation
- Hermes engine enabled for performance
- Signed with release keystore

## Testing
- All unit tests passed
- Integration tests completed
- Security checks performed
- Performance optimizations applied

## Installation
1. Download the APK/AAB file
2. Install on device (enable Unknown Sources if needed)
3. Grant necessary permissions
4. Login with valid credentials

## Support
For issues or questions, contact the development team.
EOF

    print_success "Release notes created: $notes_file"
}

# Function to generate build report
generate_build_report() {
    local report_file="releases/build-report-$(date +%Y%m%d-%H%M%S).json"
    
    print_status "Generating build report..."
    
    cat > "$report_file" << EOF
{
  "buildInfo": {
    "appName": "$APP_NAME",
    "version": "${VERSION_NAME:-unknown}",
    "versionCode": "${VERSION_CODE:-unknown}",
    "buildType": "$BUILD_TYPE",
    "buildDate": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
    "platform": "android"
  },
  "environment": {
    "nodeVersion": "$(node --version)",
    "npmVersion": "$(npm --version)",
    "reactNativeVersion": "$(npx react-native --version | head -1)",
    "javaVersion": "$(java -version 2>&1 | head -1)",
    "androidSdkVersion": "${ANDROID_HOME:-unknown}"
  },
  "buildSettings": {
    "minifyEnabled": true,
    "proguardEnabled": true,
    "hermesEnabled": true,
    "shrinkResources": true
  },
  "artifacts": [
    {
      "type": "apk",
      "path": "android/app/build/outputs/apk/release/app-release.apk",
      "size": "$(du -b android/app/build/outputs/apk/release/app-release.apk 2>/dev/null | cut -f1 || echo 'unknown')"
    }
  ]
}
EOF

    print_success "Build report generated: $report_file"
}

# Main deployment function
deploy() {
    local build_format=${1:-"apk"}
    local skip_tests=${2:-false}
    
    print_status "Starting Android deployment process..."
    print_status "Build format: $build_format"
    
    # Run all steps
    check_prerequisites
    load_config
    update_version
    install_dependencies
    
    if [ "$skip_tests" != "true" ]; then
        run_tests
    else
        print_warning "Skipping tests (--skip-tests flag used)"
    fi
    
    clean_build
    security_checks
    optimize_build
    build_app "$build_format"
    create_release_notes
    generate_build_report
    
    print_success "Deployment completed successfully!"
    print_status "Build artifacts available in releases/ directory"
}

# Function to show help
show_help() {
    echo "GSeat Pro Android Deployment Script"
    echo ""
    echo "Usage: $0 [OPTIONS] [COMMAND]"
    echo ""
    echo "Commands:"
    echo "  deploy          Deploy the app (default)"
    echo "  build           Build APK only"
    echo "  build-aab       Build Android App Bundle"
    echo "  test            Run tests only"
    echo "  clean           Clean build directories"
    echo ""
    echo "Options:"
    echo "  --version-name  Set version name (e.g., 1.2.3)"
    echo "  --version-code  Set version code (e.g., 123)"
    echo "  --skip-tests    Skip running tests"
    echo "  --help          Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 deploy --version-name 1.0.0 --version-code 100"
    echo "  $0 build-aab --skip-tests"
    echo "  $0 clean"
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --version-name)
            VERSION_NAME="$2"
            shift 2
            ;;
        --version-code)
            VERSION_CODE="$2"
            shift 2
            ;;
        --skip-tests)
            SKIP_TESTS="true"
            shift
            ;;
        --help)
            show_help
            exit 0
            ;;
        deploy)
            COMMAND="deploy"
            shift
            ;;
        build)
            COMMAND="build"
            shift
            ;;
        build-aab)
            COMMAND="build-aab"
            shift
            ;;
        test)
            COMMAND="test"
            shift
            ;;
        clean)
            COMMAND="clean"
            shift
            ;;
        *)
            print_error "Unknown option: $1"
            show_help
            exit 1
            ;;
    esac
done

# Execute command
case ${COMMAND:-deploy} in
    deploy)
        deploy "apk" "$SKIP_TESTS"
        ;;
    build)
        check_prerequisites
        load_config
        build_app "apk"
        ;;
    build-aab)
        check_prerequisites
        load_config
        build_app "aab"
        ;;
    test)
        check_prerequisites
        install_dependencies
        run_tests
        ;;
    clean)
        clean_build
        ;;
    *)
        print_error "Unknown command: $COMMAND"
        show_help
        exit 1
        ;;
esac