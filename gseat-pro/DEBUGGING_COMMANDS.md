# GSeat-Pro Debugging Commands

## React Native Logs

### Android Logs
```bash
# Basic Android logs
cd gseat-pro && npx react-native log-android

# Filter for errors only
cd gseat-pro && npx react-native log-android | grep -E "(ERROR|WARN)"

# Filter for specific component
cd gseat-pro && npx react-native log-android | grep "ReactNativeJS"
```

### iOS Logs  
```bash
# Basic iOS logs
cd gseat-pro && npx react-native log-ios

# Filter for errors only
cd gseat-pro && npx react-native log-ios | grep -E "(ERROR|WARN)"
```

## Metro Bundler
```bash
# Start Metro with verbose logging
cd gseat-pro && npx react-native start --verbose

# Reset Metro cache
cd gseat-pro && npx react-native start --reset-cache
```

## Build & Run Commands
```bash
# Clean and rebuild Android
cd gseat-pro && npx react-native run-android --reset-cache

# Clean and rebuild iOS
cd gseat-pro && npx react-native run-ios --reset-cache

# Clean everything
cd gseat-pro && rm -rf node_modules && npm install
cd gseat-pro && npx react-native clean
```

## Debugging Specific Issues

### Performance Issues
```bash
# Enable performance monitoring
cd gseat-pro && npx react-native log-android | grep -E "(Performance|Memory|CPU)"
```

### Navigation Issues
```bash
# Monitor navigation warnings
cd gseat-pro && npx react-native log-android | grep -E "(Navigation|Screen|component)"
```

### Database/Supabase Issues
```bash
# Monitor database errors
cd gseat-pro && npx react-native log-android | grep -E "(Supabase|Database|SQL|PGRST)"
```

### Firebase Issues
```bash
# Monitor Firebase warnings
cd gseat-pro && npx react-native log-android | grep -E "(Firebase|messaging|deprecated)"
```

## Testing Commands
```bash
# Run tests
cd gseat-pro && npm test

# Run tests with coverage
cd gseat-pro && npm run test:coverage

# Run E2E tests
cd gseat-pro && npm run test:e2e
```

## Useful Filters
```bash
# Only show your app logs (filter out system noise)
cd gseat-pro && npx react-native log-android | grep "gseatpro\|ReactNativeJS"

# Show only errors and warnings
cd gseat-pro && npx react-native log-android | grep -E "\[ERROR\]|\[WARN\]"

# Monitor specific features
cd gseat-pro && npx react-native log-android | grep -E "Assignment|Badge|Profile"
```
