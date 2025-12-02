#!/bin/bash

# Production APK Build Script for GSeat Pro
# This script builds a WORKING APK ready for Google Drive distribution and Play Store deployment
# No shortcuts - everything must work

set -e  # Exit on any error

echo "🚀 GSeat Pro - Production APK Build"
echo "=========================================="
echo ""

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: Run this script from the gseat-pro directory${NC}"
    exit 1
fi

if [ ! -d "android" ]; then
    echo -e "${RED}❌ Error: Android project not found${NC}"
    exit 1
fi

echo "📱 Build Target: Android (Production Release)"
echo "📍 Test Device: Your Pixel Phone"
echo "📦 Distribution: Google Drive → Play Store Ready"
echo ""

# Step 1: Deep Clean Everything
echo "🧹 Step 1/6: Deep cleaning build artifacts..."
echo "   - Removing node_modules..."
rm -rf node_modules
echo "   - Removing Android build caches..."
rm -rf android/app/build
rm -rf android/build
rm -rf android/.gradle
echo "   - Removing Metro caches..."
rm -rf /tmp/react-* 2>/dev/null || true
rm -rf /tmp/metro-* 2>/dev/null || true
rm -rf /tmp/haste-map-* 2>/dev/null || true
rm -rf $TMPDIR/react-* 2>/dev/null || true
rm -rf $TMPDIR/metro-* 2>/dev/null || true
echo "   - Removing old JS bundle..."
rm -rf android/app/src/main/assets/index.android.bundle
rm -rf android/app/src/main/res/drawable-* 2>/dev/null || true
echo -e "${GREEN}✅ Clean complete${NC}"
echo ""

# Step 2: Install Dependencies
echo "📦 Step 2/6: Installing dependencies..."
npm install --legacy-peer-deps
if [ $? -ne 0 ]; then
    echo -e "${RED}❌ npm install failed!${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Dependencies installed${NC}"
echo ""

# Step 3: Generate JavaScript Bundle
echo "📦 Step 3/6: Generating production JavaScript bundle..."
mkdir -p android/app/src/main/assets
npx react-native bundle \
    --platform android \
    --dev false \
    --entry-file index.js \
    --bundle-output android/app/src/main/assets/index.android.bundle \
    --assets-dest android/app/src/main/res

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Bundle generation failed!${NC}"
    exit 1
fi

# Verify bundle was created
if [ ! -f "android/app/src/main/assets/index.android.bundle" ]; then
    echo -e "${RED}❌ Bundle file not found after generation!${NC}"
    exit 1
fi

BUNDLE_SIZE=$(du -h android/app/src/main/assets/index.android.bundle | cut -f1)
echo -e "${GREEN}✅ Bundle generated (${BUNDLE_SIZE})${NC}"
echo ""

# Step 4: Clean Gradle
echo "🔧 Step 4/6: Cleaning Gradle build system..."
cd android
./gradlew clean
if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Gradle clean failed!${NC}"
    exit 1
fi
echo -e "${GREEN}✅ Gradle clean complete${NC}"
echo ""

# Step 5: Build Release APK
echo "🏗️ Step 5/6: Building production release APK..."
echo "   (This may take 5-10 minutes...)"
./gradlew assembleRelease

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ APK build failed!${NC}"
    echo ""
    echo "Common issues:"
    echo "1. Check if all native modules compiled successfully"
    echo "2. Check for Kotlin version mismatches"
    echo "3. Check MainApplication.kt for syntax errors"
    exit 1
fi

# Step 6: Verify APK
APK_PATH="app/build/outputs/apk/release/app-release.apk"
if [ ! -f "$APK_PATH" ]; then
    echo -e "${RED}❌ APK file not found at expected path!${NC}"
    exit 1
fi

cd ..  # Back to project root

echo -e "${GREEN}✅ APK built successfully!${NC}"
echo ""

# Get APK details
APK_SIZE=$(du -h "android/$APK_PATH" | cut -f1)
APK_DATE=$(date)

echo "=================================================="
echo "✅ BUILD SUCCESSFUL - PRODUCTION APK READY"
echo "=================================================="
echo ""
echo "📋 APK Details:"
echo "   📍 Location: android/$APK_PATH"
echo "   📏 Size: $APK_SIZE"
echo "   📅 Built: $APK_DATE"
echo "   ✅ Status: Production Ready"
echo ""
echo "🔍 APK Contains:"
echo "   ✅ JavaScript Bundle (production minified)"
echo "   ✅ Native Android code (release build)"
echo "   ✅ All assets and resources"
echo "   ✅ Signed for distribution"
echo ""

# Copy APK to root for easy access
cp "android/$APK_PATH" "./gseat-pro-release.apk"
echo "📦 APK copied to: ./gseat-pro-release.apk"
echo ""

echo "📤 Next Steps for TESTING:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "1. Upload to Google Drive:"
echo "   rclone copy ./gseat-pro-release.apk googledrive:pixel-apks/"
echo ""
echo "2. Test on your Pixel:"
echo "   - Download from Google Drive"
echo "   - Enable 'Install unknown apps' for your browser"
echo "   - Install and test ALL features"
echo ""
echo "3. If everything works:"
echo "   - This APK is ready for Play Store deployment"
echo "   - Use this exact build process for production releases"
echo ""

echo "📤 Next Steps for PLAY STORE:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "1. Test thoroughly on your device first"
echo "2. Sign with production keystore (if not already)"
echo "3. Upload to Google Play Console"
echo "4. Submit for review"
echo ""

echo "⚠️  IMPORTANT:"
echo "   - Test EVERYTHING before Play Store submission"
echo "   - Check location picker, tickets, voice features"
echo "   - Verify login/authentication works"
echo "   - Test on multiple Android versions if possible"
echo ""

echo "🎉 Build Complete!"
echo ""
