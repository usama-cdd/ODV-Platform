#!/bin/bash

# Build APK for Ryan Grover's Pixel Testing
# Voice DM System Test

echo "🚀 Building GSeat Pro APK for Ryan Grover's Pixel Test"
echo "=================================================="

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: Run this script from the gseat-pro directory"
    exit 1
fi

# Check if Android SDK is available
if [ ! -d "android" ]; then
    echo "❌ Error: Android project not found"
    exit 1
fi

echo "📱 Target Device: Google Pixel (Ryan Grover)"
echo "🎙️ Feature: Real-Time Voice Transmission (Zello-Style)"
echo "📧 Test User: ryan.grover@opendoorvalet.com"
echo "📻 Access: Swipe up footer tray → RealRap Radio"
echo ""

# Clean previous builds
echo "🧹 Cleaning previous builds..."
npx react-native clean
rm -rf node_modules
echo "✅ Clean complete"

# Install dependencies
echo "📦 Installing dependencies..."
npm install
echo "✅ Dependencies installed"

# Navigate to android directory
cd android

# Clean gradle
echo "🔧 Cleaning Gradle..."
./gradlew clean
echo "✅ Gradle clean complete"

# Build release APK
echo "🏗️ Building release APK..."
./gradlew assembleRelease

# Check if build was successful
APK_PATH="app/build/outputs/apk/release/app-release.apk"
if [ -f "$APK_PATH" ]; then
    echo "✅ APK built successfully!"
    echo ""
    echo "📍 APK Location: android/$APK_PATH"
    
    # Get APK size
    APK_SIZE=$(du -h "$APK_PATH" | cut -f1)
    echo "📏 APK Size: $APK_SIZE"
    
    # Get APK info
    echo ""
    echo "📋 APK Information:"
    echo "   - File: app-release.apk"
    echo "   - Size: $APK_SIZE"
    echo "   - Target: Android (Google Pixel)"
    echo "   - User: Ryan Grover"
    echo "   - Purpose: Real-Time Voice Transmission Testing (Zello Replacement)"
    
    echo ""
    echo "📤 Next Steps:"
    echo "1. Upload android/$APK_PATH to Google Drive"
    echo "2. Set sharing to 'Anyone with link'"
    echo "3. Text Ryan at 2678978274 with the link"
    echo "4. Include installation instructions"
    
    echo ""
    echo "📱 Text Message for Ryan:"
    echo "=================================================="
    echo "Hey Ryan! 👋"
    echo ""
    echo "I need your help testing our new REAL-TIME voice system (Zello replacement)."
    echo ""
    echo "1. Download this APK on your Pixel: [GOOGLE_DRIVE_LINK]"
    echo "2. Install it (enable unknown sources if needed)"
    echo "3. Login with ryan.grover@opendoorvalet.com"
    echo "4. Swipe up on footer tray → RealRap Radio"
    echo "5. Wait for my LIVE transmission (like Zello)"
    echo "6. Press PTT and transmit back in real-time"
    echo ""
    echo "This is TRUE walkie-talkie - you'll hear me live! Thanks! 📻"
    echo ""
    echo "- Fresh"
    echo "=================================================="
    
    echo ""
    echo "🎯 Real-Time Voice Test Setup:"
    echo "   - Access: Swipe up footer tray → RealRap Radio"
    echo "   - Type: Zello-style real-time transmission"
    echo "   - Activation: 1-second delay (like Zello)"
    echo "   - Experience: Live walkie-talkie communication"
    echo ""
    echo "🎉 Ready to test! Upload APK and contact Ryan."
    
else
    echo "❌ APK build failed!"
    echo "Check the build output above for errors."
    exit 1
fi

# Go back to project root
cd ..

echo ""
echo "🚀 Build complete! APK ready for Ryan's Pixel test."
