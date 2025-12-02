#!/bin/bash

# ODV Platform - Android Development Setup Script
echo "🚀 Setting up Android environment for ODV Platform..."

# Set Android environment variables (adjust paths as needed)
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/emulator
export PATH=$PATH:$ANDROID_HOME/tools
export PATH=$PATH:$ANDROID_HOME/tools/bin
export PATH=$PATH:$ANDROID_HOME/platform-tools

# Set Java 17 (required for React Native)
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export PATH=$PATH:$JAVA_HOME/bin

echo "✅ Environment variables set:"
echo "ANDROID_HOME: $ANDROID_HOME"
echo "JAVA_HOME: $JAVA_HOME"

# Check if required tools are available
echo ""
echo "🔍 Checking Android tools..."

if command -v adb &> /dev/null; then
    echo "✅ ADB found: $(which adb)"
else
    echo "❌ ADB not found - check ANDROID_HOME path"
fi

if command -v emulator &> /dev/null; then
    echo "✅ Emulator found: $(which emulator)"
else
    echo "❌ Emulator not found - check ANDROID_HOME path"
fi

if command -v java &> /dev/null; then
    echo "✅ Java found: $(java -version 2>&1 | head -1)"
else
    echo "❌ Java not found - install OpenJDK 17"
fi

echo ""
echo "📱 Available Android Virtual Devices:"
emulator -list-avds 2>/dev/null || echo "No AVDs found - create one in Android Studio"

echo ""
echo "🚀 To test your app:"
echo "1. Start Android Studio"
echo "2. Launch an AVD (virtual device)"
echo "3. Run: npm run android"
echo ""
echo "📱 Or connect a physical Android device with USB debugging enabled"