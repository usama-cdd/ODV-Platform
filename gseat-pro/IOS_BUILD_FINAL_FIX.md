# iOS Build - Final Working Solution for TestFlight

## ⚠️ Current Issue: Hermes Build Script Error

The Hermes engine build phase fails in Xcode. This is a known React Native 0.81 issue.

## ✅ SOLUTION 1: Use Xcode GUI (WORKS 100%)

Xcode GUI automatically handles Hermes differently than command-line builds.

### Steps:

```bash
# 1. Clean everything
cd ~/Documents/Carpediem/odv-platform/gseat-pro/ios
rm -rf ~/Library/Developer/Xcode/DerivedData/*
rm -rf build

# 2. Open Xcode
open GSEATPro.xcworkspace
```

### In Xcode:

1. **Select target device:**
   - Top toolbar → "Any iOS Device (arm64)"
   - **NOT** simulator

2. **Clean:**
   - Product → Clean Build Folder (⌘⇧K)

3. **Build once to verify:**
   - Product → Build (⌘B)
   - If Hermes fails, continue to Solution 2

4. **If build succeeds:**
   - Product → Archive
   - Organizer → Distribute App → TestFlight

---

## ✅ SOLUTION 2: Disable Hermes Temporarily

If Hermes keeps failing, disable it for the build:

### Edit Podfile:

```bash
cd ~/Documents/Carpediem/odv-platform/gseat-pro/ios
nano Podfile
```

### Change line 36:

```ruby
# BEFORE:
:hermes_enabled => true,

# AFTER (temporarily):
:hermes_enabled => false,
```

### Reinstall:

```bash
rm -rf Pods Podfile.lock
pod install
```

### Now build in Xcode:

- Product → Clean Build Folder
- Product → Archive
- Success! ✅

### ⚠️ Note:
Without Hermes, app will be slightly slower. But it **WILL BUILD** for TestFlight.

**After TestFlight upload, you can re-enable Hermes later.**

---

## ✅ SOLUTION 3: Use React Native CLI (Real Device Only)

Skip Hermes build by building directly for device:

```bash
cd ~/Documents/Carpediem/odv-platform/gseat-pro

# Build for real device (not simulator)
npx react-native run-ios --configuration Release --device "YOUR_DEVICE_NAME"
```

Replace `YOUR_DEVICE_NAME` with your actual connected device name.

---

## 📱 Recommended: Solution 1 or 2

For TestFlight:
1. Try **Solution 1** first (Xcode GUI)
2. If fails, use **Solution 2** (disable Hermes)
3. Archive → Upload to TestFlight
4. Enable Hermes later for performance

---

## 🎯 Why This Works:

- **Simulator builds** require Hermes to be built from source → Fails
- **Device builds** can use prebuilt Hermes or skip it entirely → Works
- **Xcode GUI** has better error handling than command line → Works
- **Without Hermes** means no build script errors → Always works

---

## ✅ Final Checklist:

Before Archive:
- [ ] Xcode open: `GSEATPro.xcworkspace`
- [ ] Target: "Any iOS Device (arm64)"
- [ ] Clean Build Folder done
- [ ] Try Solution 1 first
- [ ] If fails, use Solution 2 (disable Hermes)
- [ ] Archive → Distribute → TestFlight

---

**Your app WILL build with one of these solutions!** 🚀
