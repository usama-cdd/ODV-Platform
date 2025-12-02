# Maestro Tests for GSeat-Pro

This directory contains Maestro test flows for the GSeat-Pro React Native app.

## Prerequisites

1. **Maestro installed**: Already installed via `curl -Ls "https://get.maestro.mobile.dev" | bash`
2. **Android emulator running**: Your emulator with GSeat-Pro installed
3. **App running**: GSeat-Pro should be built and installed on the emulator

## Test Files

### 01-login-flow.yaml
Tests the authentication flow:
- App launch
- Email/password input
- Successful login
- Dashboard navigation

### 02-assignment-lifecycle.yaml
Tests the complete assignment workflow:
- Navigate to assignments
- View open assignments
- Pick up an assignment
- Start shift (check-in)
- Complete shift (check-out)
- Verify completion status

### 03-permissions-test.yaml
Tests Android permission requests:
- Location permission
- Camera permission
- Microphone permission
- Push notification permission (Android 13+)

## Running Tests

### Run a single test:
```bash
cd /home/fresh-the-bhuda/odv-platform/gseat-pro
maestro test maestro/01-login-flow.yaml
```

### Run all tests:
```bash
cd /home/fresh-the-bhuda/odv-platform/gseat-pro
maestro test maestro/
```

### Run with recording (creates video):
```bash
maestro record maestro/02-assignment-lifecycle.yaml
```

### Interactive Studio Mode (for debugging):
```bash
maestro studio
```
Then open http://localhost:9999 in your browser

## Debugging Tips

1. **Element inspection**: Use `maestro studio` to inspect element IDs and text
2. **Screenshots**: Add `- takeScreenshot: my-screenshot` to capture state
3. **Delays**: Add `- waitForAnimationToEnd` or `- wait: 2000` for timing issues
4. **Optional elements**: Use `optional: true` for elements that may not appear

## Common Commands

```bash
# View device hierarchy
maestro hierarchy

# Test with specific device
maestro test --device [DEVICE_ID] maestro/01-login-flow.yaml

# Run with verbose output
maestro test --debug maestro/02-assignment-lifecycle.yaml
```

## Writing New Tests

Maestro uses YAML format with these common commands:
- `launchApp`: Start the app
- `tapOn`: Tap an element by text or ID
- `inputText`: Type text
- `assertVisible`: Verify element is visible
- `swipe`: Swipe gestures
- `takeScreenshot`: Capture screen
- `waitForAnimationToEnd`: Wait for animations

See [Maestro Documentation](https://maestro.mobile.dev/reference/commands) for full command reference.

## CI/CD Integration

Add to your GitHub Actions:
```yaml
- name: Run Maestro Tests
  uses: mobile-dev-inc/action-maestro-cloud@v1
  with:
    api-key: ${{ secrets.MAESTRO_CLOUD_API_KEY }}
    app-file: android/app/build/outputs/apk/release/app-release.apk
    flow-files: maestro/
```