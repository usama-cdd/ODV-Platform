# Voice / Opal / Logic Button System - Complete Guide
**Date**: October 8, 2025
**Status**: Implemented but needs navigation fix

---

## 🎯 **SYSTEM OVERVIEW**

The **Voice/Opal Button** is the centerpiece of GSEAT Pro's AI assistant system - a persistent footer navigation that's always accessible across all screens.

### **Key Components:**

1. **VoiceFooterTrayScreen** - Persistent bottom navigation dock
2. **Opal Button** (VoiceAIAssistant) - Center button with iridescent shimmer effect
3. **VoiceRadioExpandedScreen** - Full-screen radio interface (draggable panel)
4. **Real Rap Radio** - Dedicated voice communication screen

---

## 📱 **FOOTER NAVIGATION DOCK**

**File**: `/gseat-pro/screens/voice/VoiceFooterTrayScreen.jsx`

### **5 Navigation Buttons:**

```
[Home] [Phone] [🔮 OPAL] [GSeat] [Wallet]
```

1. **Home** (home-outline) - Navigate to HomeScreen
2. **Phone** (phone) - Navigate to GSeat Line (PhoneScreen)
3. **Opal** (microphone + shimmer) - Voice AI Assistant
4. **GSeat Runner** (runner.png) - Open location switcher → Ticket List
5. **Wallet** (wallet-outline) - Navigate to Wallet Home

### **Button Styling:**
- Standard buttons: 60x60 px
- **Opal button: 72x72 px** (slightly larger for emphasis)
- Vegas Gold color: `#AEA36D`
- Dark background: `#1A1A1A`

---

## 🔮 **THE OPAL BUTTON - Voice AI Assistant**

**File**: `/gseat-pro/components/voice/VoiceAIMicButton.jsx`

### **Visual Effect - Iridescent Shimmer:**

```javascript
const SHIMMER_COLORS = [
  'rgba(174, 163, 109, 0.85)', // Vegas Gold base
  'rgba(137, 207, 240, 0.3)',   // Pale Blue overlay
  'rgba(255, 182, 193, 0.25)',  // Pale Pink overlay
  'rgba(255, 255, 255, 0.2)',   // Soft White flashes
  'rgba(174, 163, 109, 0.9)',   // Vegas Gold base
];
```

### **Animations:**
- **Shimmer Effect**: 5-second cycle (idle) / 2.5-second cycle (active)
- **Breathing Pulse**: Slow, calm glow when idle / Faster pulse when listening
- **Easing**: Cubic in-out for smooth, natural feel
- **Never harsh**: Opacity range 0.4-0.8, size range 3-7px

### **Functionality:**
- **Press & Hold** → Start voice recording (AI mode)
- **Release** → Process voice command through ODVIntelligenceService
- **Commands**:
  - "What's my schedule?"
  - "Check my payout"
  - "Request 1099"
  - "Search policies"
  - Emergency alerts
  - Navigation commands

**Service**: `VoiceAIAssistant` → `AudioService` → `ODVIntelligenceService` → `AgentRoutingService`

---

## 📤 **DRAGGABLE PANEL - Voice Intelligence Center**

**File**: `/gseat-pro/screens/voice/VoiceFooterTrayScreen.jsx` (lines 188-218)

### **Swipe Up Gesture:**

```javascript
onPanResponderMove: (_, gestureState) => {
  const newPosition = Math.min(0, gestureState.dy);
  animValue.setValue(newPosition);
}
```

**Threshold**: Swipe up > 50px → Navigate to `VoiceRadioExpanded`

### **Panel Content:**
- **Title**: "Voice Intelligence Center"
- **Wisdom Mode Button** - Capture field wisdom
- **Team Radio Section** - PTT button for radio communication
- **Channel Status**: "Channel: Main"

### **Animation:**
- Spring animation with bounciness: 4
- Expand to: `SCREEN_HEIGHT - 20`
- Transform: `translateY` from 0 to `-EXPANDED_OFFSET`

---

## 📻 **VOICE RADIO EXPANDED SCREEN**

**File**: `/gseat-pro/screens/voice/VoiceRadioExpandedScreen.jsx`

### **Full-Screen Radio Interface:**

**Header:**
- Vegas Gold background (#AEA36D)
- Back button (chevron-down) - swipe down or tap to close
- Title: "RealRap Radio"
- GSEATer button (top right)

**Channel/User Selectors:**
- **Channel Picker**: ODV Central, Operations, etc.
- **User Picker**: Select specific valet to talk to

**Tab Navigation:**
1. **Radio Tab** - RadioInterface component
   - Active users list
   - Voice transmissions history
   - Real-time updates
2. **Messages Tab** - Coming soon placeholder

**Fixed Footer:**
- Channel indicator (current channel name)
- **Large PTT Button** (140px height footer)
- Press and hold to transmit on selected channel

### **Integration with Real Rap Radio:**

**Navigation Routes:**
```javascript
// From footer tray drag:
VoiceFooterTrayScreen → VoiceRadioExpanded (modal)

// Direct navigation:
Home → VoiceRadio (full VoiceRadioScreen with tabs)
```

**Difference:**
- **VoiceRadioExpanded** = Modal overlay from footer drag (legacy Radio + Messages)
- **VoiceRadioScreen** = Full Zello-style interface with Talk/Messages/Users/Menu tabs

---

## 🔗 **HOW THEY WORK TOGETHER**

### **Current Flow:**

```
1. User is on ANY screen (Home, Tickets, Wallet, etc.)
   ↓
2. Footer dock is always visible at bottom
   ↓
3. User can:
   a) Tap Opal button → Voice AI command
   b) Swipe up tray → Voice Intelligence Center → VoiceRadioExpanded
   c) Tap Home → Navigate to VoiceRadio (from nav menu)
```

### **Voice Command Processing:**

```
User holds Opal button
  ↓
VoiceAIAssistant.handlePressIn()
  ↓
AudioService.startRecording('voice-ai', true)
  ↓
User speaks command
  ↓
VoiceAIAssistant.handleRelease()
  ↓
AudioService.stopRecording() → Get transcription
  ↓
ODVIntelligenceService.processNaturalLanguage(transcription)
  ↓
AgentRoutingService routes to appropriate handler
  ↓
Action executed (navigate, query data, send alert, etc.)
```

### **Radio Communication Flow:**

```
User swipes up footer tray
  ↓
Animation expands panel
  ↓
Navigates to VoiceRadioExpanded (modal)
  ↓
User selects channel
  ↓
Press PTT button → AudioService.startRecording('radio')
  ↓
Release PTT → AudioService.stopRecording()
  ↓
Upload to voice_transmissions table
  ↓
Real-time broadcast to all channel members
```

---

## 🐛 **KNOWN ISSUE - Drag Up Not Working**

### **Problem:**
When you swipe up the footer tray, it doesn't navigate to VoiceRadioExpanded.

### **Possible Causes:**

1. **Navigation Stack Issue**:
   ```javascript
   navigation.navigate('Main', {screen: 'VoiceRadioExpanded'});
   ```
   - Tries to navigate to 'Main' navigator with 'VoiceRadioExpanded' screen
   - But VoiceRadioExpanded might not be in nested 'Main' stack

2. **AppLayout Wrapper**:
   - VoiceFooterTrayScreen is wrapped in AppLayout
   - Might not have access to correct navigation context

3. **Modal Presentation**:
   - VoiceRadioExpanded has `presentation: 'modal'`
   - Might require different navigation method

### **Fix Needed:**

Check navigation structure:
- Is VoiceRadioExpanded in the correct stack?
- Should use `navigation.navigate('VoiceRadioExpanded')` directly?
- Does the footer tray have access to root navigation?

---

## 🔧 **INTEGRATION WITH REAL RAP RADIO**

### **Current State:**

**Two Separate Systems:**
1. **Real Rap Radio** (VoiceRadioScreen)
   - Full Zello-style interface
   - Talk/Messages/Users/Menu tabs
   - Real audio recording & playback
   - voice_transmissions table

2. **Voice Radio Expanded** (VoiceRadioExpandedScreen)
   - Legacy radio interface
   - Modal overlay from footer
   - Uses TransmissionService (BricksOS)

### **Recommended Integration:**

**Option A: Merge Screens**
- Replace VoiceRadioExpandedScreen with VoiceRadioScreen
- Footer drag-up navigates to full Zello-style interface
- Unified system, no duplication

**Option B: Keep Separate**
- Footer drag = Quick radio access (VoiceRadioExpanded)
- Navigation menu = Full radio (VoiceRadioScreen)
- Different use cases: quick vs detailed

---

## 📁 **FILE STRUCTURE**

```
/gseat-pro/
  /screens/voice/
    VoiceFooterTrayScreen.jsx    // Persistent footer dock
    VoiceRadioExpandedScreen.jsx // Modal radio (from drag)
    VoiceRadioScreen.jsx          // Full Zello-style radio

  /components/voice/
    VoiceAIMicButton.jsx          // Opal button visual
    VoiceAIAssistant.jsx          // AI logic handler
    ZelloPTTButton.jsx            // PTT for Real Rap
    PTTButton.jsx                 // PTT for expanded

  /services/voice/
    AudioService.js               // Recording engine
    OpalVoiceService.js          // Opal-specific logic
    VoiceFieldOperationsService.js

  /services/
    ODVIntelligenceService.js    // NLP processing
    AgentRoutingService.js       // Command routing
    AIAssistantService.js        // AI coordination
```

---

## 🎨 **STYLING REFERENCE**

### **Colors:**
```javascript
VEGAS_GOLD    = '#AEA36D'  // Primary brand
PALE_BLUE     = '#89CFF0'  // Shimmer accent
PALE_PINK     = '#FFB6C1'  // Shimmer accent
SOFT_WHITE    = '#FFFFFF'  // Shimmer flash
DARK_BG       = '#1A1A1A'  // Background
```

### **Dimensions:**
```javascript
TRAY_HEIGHT        = 70px   // Footer dock
EXPANDED_OFFSET    = SCREEN_HEIGHT - 20
OPAL_BUTTON        = 72x72  // Slightly larger
STANDARD_BUTTON    = 60x60
PTT_BUTTON_LARGE   = 180x180 (in VoiceRadioScreen)
```

---

## ✅ **TESTING CHECKLIST**

### **1. Opal Button (Voice AI)**
- [ ] Tap and hold Opal → Shimmer animates faster
- [ ] Release → Voice processes through ODVIntelligenceService
- [ ] Test commands: "What's my schedule?", "Check payout"
- [ ] Navigation commands work (e.g., "Open wallet")

### **2. Footer Drag-Up**
- [ ] Swipe up > 50px → Navigates to expanded view
- [ ] Animation smooth (spring, bounciness)
- [ ] Back button or swipe down closes modal
- [ ] Returns to previous screen

### **3. Navigation Dock**
- [ ] All 5 buttons navigate correctly
- [ ] Home → HomeScreen
- [ ] Phone → GSeat Line
- [ ] GSeat → Location Switcher → Tickets
- [ ] Wallet → Wallet Home

### **4. Radio Integration**
- [ ] VoiceRadioExpanded shows channels
- [ ] PTT button records audio
- [ ] Can select channel/user
- [ ] Full VoiceRadioScreen accessible from menu

---

## 🚀 **NEXT STEPS**

1. **Fix Navigation** - Debug why drag-up doesn't navigate
2. **Merge or Separate** - Decide on VoiceRadioExpanded vs VoiceRadioScreen
3. **Connect AudioService** - Wire PTT in expanded to Real Rap system
4. **Test on Emulator** - Verify all gestures and animations
5. **Document Commands** - Create list of supported Opal voice commands

---

## 📚 **RELATED DOCUMENTATION**

- `/gseat-pro/PRODUCTION_READY_CHECKLIST.md` - Voice Radio status
- `/gseat-pro/REAL_RAP_RADIO_INSTALL_GUIDE.md` - Radio setup
- `/docs/VOICE_OPAL_SYSTEM_GUIDE.md` - This file

**Key Insight**: The Opal button is like Siri/Alexa for GSEAT Pro - always accessible, always listening, ready to execute voice commands. The footer tray is the persistent home for all core navigation + the expandable Voice Intelligence Center.
