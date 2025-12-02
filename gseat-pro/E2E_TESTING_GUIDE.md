# GSEAT Pro E2E Testing Guide
*Assignment Lifecycle Complete Flow Testing*

## 📋 Overview

This guide covers end-to-end testing for the GSEAT Pro assignment lifecycle, the most critical user flow in the platform. The tests verify the complete journey from assignment publication to valet payout.

## 🎯 What We're Testing

### Complete Assignment Lifecycle
```
1. Assignment Discovery → View published assignments in marketplace
2. Assignment Acceptance → Valet accepts available assignment
3. Check-In → Valet arrives and checks in (geofence validated)
4. Ticketing → Create tickets with AI license plate detection
5. Check-Out → Complete shift and submit for approval
6. Approval → Assignment approved, added to payout queue
7. Real Rap Radio → Voice communication during active assignments
8. Offline Sync → Queue operations when offline
```

## 🚀 Quick Start

### Prerequisites
```bash
# 1. Android SDK and Emulator
# Ensure you have Android Studio and the Pixel_3a_API_30_x86 AVD created

# 2. Environment Variables
cp .env.example .env
# Add your SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY

# 3. Install Dependencies
npm install
```

### Running Tests

```bash
# Run complete E2E test suite (headless)
./scripts/run-e2e-headless.sh

# Skip build if APK already exists
./scripts/run-e2e-headless.sh --skip-build

# Run specific test file
npm run test:e2e -- e2e/assignment-lifecycle.test.js

# Run with Detox directly
detox test --configuration android.emu.release
```

## 📁 Test Structure

```
gseat-pro/
├── e2e/
│   ├── assignment-lifecycle.test.js  # Main test suite (10 test groups)
│   ├── helpers/
│   │   ├── testHelpers.js            # Reusable test utilities
│   │   └── seedTestData.js           # Test data seeding
│   ├── jest.config.js                # Jest configuration
│   └── setup.js                      # Test setup
├── scripts/
│   └── run-e2e-headless.sh          # Automated test runner
└── .detoxrc.js                       # Detox configuration
```

## 🧪 Test Suites

### 1. Assignment Discovery & Acceptance
- Navigate to assignments screen
- View open assignments marketplace
- Display available published assignments
- Accept assignment and verify it moves to "My Shifts"

### 2. Check-In Flow
- Navigate to assignment workflow screen
- Display assignment details
- Validate geofence before check-in
- Start timer on successful check-in

### 3. Ticketing Flow
- Navigate to ticketing screen
- Capture vehicle photo with camera
- Process license plate with AI (OpenAI Vision)
- Extract make, model, color automatically
- Create ticket with customer details
- Verify ticket count updates

### 4. Check-Out Flow
- Complete shift with check-out
- Add shift notes
- Submit for approval
- Verify status updates

### 5. Real Rap Radio Integration
- Access PTT button during assignment
- Verify assignment context in voice interface
- Test voice communication features

### 6. Assignment History
- Display completed assignments
- Show earnings and ticket counts
- Verify payout queue entry

### 7. Geofencing & Location
- Prevent check-in outside geofence
- Allow check-in inside geofence
- Validate location accuracy

### 8. Offline Sync
- Queue actions when offline
- Auto-sync when connection restored
- Verify data integrity

### 9. Error Handling
- Handle assignment conflicts
- Validate required ticket fields
- Graceful error messages

### 10. Performance
- Measure status change latency
- Test large list rendering
- Verify real-time subscription performance

## 🛠 Test Data Management

### Seed Test Data
```bash
# Seed all test data (client, location, valet, assignments)
node e2e/helpers/seedTestData.js seed

# Output:
# ✅ Test client created: test-client-001
# ✅ Test location created: test-location-001
# ✅ Test valet created: test-valet-001
# ✅ Test assignments created (x3)
```

### Test Credentials
```
Email: testvalet@odv.com
Password: testpass123
```

### Cleanup Test Data
```bash
node e2e/helpers/seedTestData.js cleanup
```

## 📊 Test Coverage

### Core Flows Tested
- ✅ Assignment acceptance (marketplace → my shifts)
- ✅ Check-in with geofence validation
- ✅ AI-powered ticketing (license plate detection)
- ✅ Check-out and shift completion
- ✅ Assignment approval workflow
- ✅ Real Rap Radio integration
- ✅ Offline queue sync
- ✅ Error handling and validation
- ✅ Performance benchmarks

### Integration Points
- ✅ Supabase real-time subscriptions
- ✅ OpenAI Vision API (license plate OCR)
- ✅ Geolocation services
- ✅ Camera and media capture
- ✅ Network state management
- ✅ AsyncStorage offline queue

## 🐛 Debugging Tests

### View Test Artifacts
```bash
# Screenshots saved during tests
ls -la artifacts/screenshots/

# Test logs
ls -la artifacts/logs/
```

### Run with Debug Mode
```bash
# Enable verbose logging
detox test --configuration android.emu.release --loglevel trace

# Run specific test
detox test --configuration android.emu.release -f "should accept an open assignment"
```

### Common Issues

#### Emulator Not Booting
```bash
# List available AVDs
emulator -list-avds

# Create Pixel_3a_API_30_x86 if missing
# Open Android Studio → AVD Manager → Create Virtual Device
```

#### Detox Build Failures
```bash
# Clean and rebuild
cd android && ./gradlew clean
detox build --configuration android.emu.release
```

#### Test Data Not Seeding
```bash
# Verify environment variables
echo $SUPABASE_URL
echo $SUPABASE_SERVICE_ROLE_KEY

# Test Supabase connection
node -e "const {createClient} = require('@supabase/supabase-js'); const s = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY); s.from('clients').select('count').then(r => console.log(r));"
```

## 📈 Performance Benchmarks

### Expected Performance
- Assignment status changes: < 2000ms
- Large list rendering: < 3000ms
- AI license plate detection: < 10000ms
- Check-in/check-out: < 2000ms
- Real-time subscription updates: < 1000ms

### Monitoring
```javascript
// Performance tracking in tests
const startTime = Date.now();
await element(by.id('check-in-button')).tap();
const duration = Date.now() - startTime;
expect(duration).toBeLessThan(2000);
```

## 🔧 Customization

### Add New Test Scenarios
```javascript
// In e2e/assignment-lifecycle.test.js
describe('11. Your New Feature', () => {
  it('should test new behavior', async () => {
    // Your test logic
  });
});
```

### Extend Test Helpers
```javascript
// In e2e/helpers/testHelpers.js
export const testHelpers = {
  // Add custom helper
  async yourCustomHelper(param) {
    // Implementation
  }
};
```

## 📝 Test Reports

### Generate Coverage Report
```bash
npm run test:coverage
```

### CI/CD Integration
```yaml
# GitHub Actions example
- name: Run E2E Tests
  run: |
    ./scripts/run-e2e-headless.sh --skip-seed
  env:
    SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
    SUPABASE_SERVICE_ROLE_KEY: ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}
```

## 🎨 Best Practices

### 1. Use testID Consistently
```jsx
<TouchableOpacity testID="accept-assignment-button">
  <Text>Accept</Text>
</TouchableOpacity>
```

### 2. Wait for Elements
```javascript
await waitFor(element(by.id('assignment-status')))
  .toHaveText('ACCEPTED')
  .withTimeout(5000);
```

### 3. Isolate Tests
```javascript
beforeEach(async () => {
  // Reset to known state
  await device.reloadReactNative();
});
```

### 4. Clean Up After Tests
```javascript
afterAll(async () => {
  await testHelpers.cleanupTestData();
});
```

## 🚨 Critical Issues Found & Fixed

### 1. Missing testIDs in AssignmentWorkflowScreen
**Fixed**: Added testIDs to all interactive elements:
- `assignment-client-name`
- `assignment-location`
- `assignment-status`
- `assignment-timer`
- `create-ticket-button`
- `notes-preview`

### 2. Ticket Creation Flow Incomplete
**Issue**: No direct way to create tickets from assignment screen
**Fixed**: Added "Create Ticket" button in tools section

### 3. Notes Display Missing
**Issue**: Notes weren't visible after saving
**Fixed**: Added notes preview section with testID

## 📚 Resources

- [Detox Documentation](https://wix.github.io/Detox/)
- [Jest Matchers](https://jestjs.io/docs/expect)
- [React Native Testing Library](https://callstack.github.io/react-native-testing-library/)
- [Assignment Lifecycle Spec](/docs/MVP.md)

## 🎯 Next Steps

### Recommended Improvements

1. **Add Visual Regression Testing**
   - Capture screenshots at key points
   - Compare against baseline images

2. **Load Testing**
   - Test with 100+ assignments
   - Measure scroll performance

3. **Network Condition Testing**
   - Simulate slow 3G
   - Test flaky connections

4. **Accessibility Testing**
   - Screen reader compatibility
   - Touch target sizes

5. **Cross-Platform Testing**
   - Run tests on iOS simulator
   - Test on physical devices

### Test Expansion

- Add tests for assignment messaging
- Test batch assignment operations
- Verify XP and gamification updates
- Test multi-location scenarios
- Validate invoice generation
- Test payout processing

## 📞 Support

For issues or questions:
1. Check test logs in `artifacts/logs/`
2. Review screenshots in `artifacts/screenshots/`
3. Verify test data with: `node e2e/helpers/seedTestData.js seed`
4. Check component testIDs are correct

---

**Happy Testing!** 🚀

*Last Updated: October 2025*
