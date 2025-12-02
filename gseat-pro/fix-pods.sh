#!/bin/bash

echo "🔧 Fixing CocoaPods encoding issue..."

# Set UTF-8 encoding
export LANG=en_US.UTF-8
export LC_ALL=en_US.UTF-8

# Navigate to iOS directory
cd ios

echo "🧹 Cleaning everything..."
rm -rf Pods
rm -rf Podfile.lock
rm -rf ~/Library/Developer/Xcode/DerivedData/*

echo "📦 Installing pods with proper encoding..."
pod install --verbose

echo "✅ Done! Try building in Xcode now."
