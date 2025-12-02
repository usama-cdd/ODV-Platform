#!/bin/bash

echo "🔧 Fixing iOS build issues..."

# Navigate to iOS directory
cd ios

echo "📱 Cleaning everything..."
# Clean Xcode build folder
rm -rf ~/Library/Developer/Xcode/DerivedData/*

# Clean pods
rm -rf Pods
rm -rf Podfile.lock

# Clean React Native
cd ..
npx react-native clean

echo "📦 Reinstalling dependencies..."
# Reinstall node modules
rm -rf node_modules
npm install

echo "🍎 Installing pods with clean cache..."
cd ios
pod cache clean --all
pod install --repo-update

echo "✅ Build fix complete! Try building now."
echo "Run: cd ios && xcodebuild -workspace GSEATPro.xcworkspace -scheme GSEATPro -configuration Debug -sdk iphonesimulator"
