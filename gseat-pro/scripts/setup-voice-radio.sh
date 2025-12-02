#!/bin/bash

echo "🎙️ Setting up RealRap Radio Voice Communication System"
echo "================================================"

# Check if we're in the gseat-pro directory
if [ ! -f "package.json" ] || [ ! -d "ios" ] || [ ! -d "android" ]; then
    echo "❌ Error: Please run this script from the gseat-pro directory"
    exit 1
fi

echo "📦 Installing audio dependencies..."
npm install

echo "🔗 Linking native dependencies..."
cd ios && pod install && cd ..

echo "✅ Voice Radio System Setup Complete!"
echo ""
echo "Next Steps:"
echo "1. Build and run on iOS:"
echo "   npx react-native run-ios"
echo ""
echo "2. Build and run on Android:"
echo "   npx react-native run-android"
echo ""
echo "3. Test the voice radio system:"
echo "   - Swipe up from the bottom tray to access RealRap Radio"
echo "   - Press and hold the PTT button to transmit"
echo "   - Tap the Opal button for AI assistant"
echo "   - Switch between channels (General, Operations, Voice AI)"
echo ""
echo "4. For production deployment:"
echo "   - iOS: Archive in Xcode and upload to TestFlight"
echo "   - Android: ./gradlew assembleRelease in android directory"
echo ""
echo "🎉 The voice radio system is ready to replace Zello!"