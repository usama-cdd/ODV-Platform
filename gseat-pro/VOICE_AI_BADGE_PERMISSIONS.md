# Voice AI Badge-Based Permission System
**Date**: October 8, 2025
**Status**: IMPLEMENTED - Single Opal Button with Dynamic Tier Access

---

## 🎯 **ARCHITECTURAL DECISION**

**Chosen Approach**: **Single Opal Button** with badge-based dynamic permission filtering

**Why Not 3 Buttons?**
- Cleaner UX - One unified AI interface
- Leverages existing badge infrastructure
- Scalable - Add permissions without UI changes
- Professional - Matches modern AI assistants
- Reduces cognitive load for users

---

## 🏆 **ACCESS TIERS**

### **Tier 1: BASIC** (All Active Valets)
**Badge Required**: Any active badge
**Access**: Essential valet operations

**Available Commands:**
- **Navigation** - `navigate_home`, `navigate_tickets`, `navigate_wallet`, `navigate_assignments`
- **Schedule** - `check_schedule`, `view_my_assignments`, `view_assignment_details`
- **Location** - `check_location`, `emergency_alert`, `call_support`
- **Personal** - `check_my_stats`, `view_my_xp`, `view_my_badges`

**Example Voice Commands:**
- "What's my schedule today?"
- "Show my assignments"
- "Navigate to wallet"
- "Emergency alert"

---

### **Tier 2: OPERATIONS** (Finance or Invoice Badge)
**Badge Required**: Finance badge OR Invoice badge
**Access**: Basic commands + Financial viewing & cashout

**Additional Commands:**
- **Financial Viewing** - `view_my_payouts`, `check_earnings`, `view_my_invoices`
- **Cashout** - `request_cashout`, `check_payout_status`
- **Service Tracking** - `view_service_weeks`, `track_my_hours`

**Example Voice Commands:**
- "Check my payouts"
- "Request instant cashout"
- "View my invoices"
- "How much have I earned this week?"

**Badge Permission Structure:**
```javascript
// Finance Badge
{
  finance: {
    can_view_financials: true,
    can_create_invoices: true,
    can_send_invoices: true,
    can_process_payouts: false, // Council only
    scope: 'client' or 'global'
  }
}

// Invoice Badge
{
  invoice: {
    can_create_invoices: true,
    can_send_invoices: true,
    can_view_financials: true,
    scope: 'client'
  }
}
```

---

### **Tier 3: COUNCIL** (Council Badge - Full Access)
**Badge Required**: Council badge
**Access**: All commands + Admin/management operations

**Additional Commands:**
- **Invoice Management** - `create_invoice`, `send_invoice`, `view_all_invoices`, `edit_invoice`
- **Payout Processing** - `process_payouts`, `approve_payout`, `view_all_payouts`
- **Contracts** - `view_contracts`, `edit_contract`, `financial_reports`, `view_client_financials`
- **Assignment Management** - `approve_assignment`, `edit_service_weeks`, `manage_rosters`
- **System Admin** - `view_system_stats`, `manage_users`

**Example Voice Commands:**
- "Create invoice for Renaissance Hotel"
- "Process payouts for this week"
- "View all contracts"
- "Approve this assignment"
- "Show financial reports"

**Badge Permission Structure:**
```javascript
// Council Badge (supersedes all other permissions)
{
  council: {
    is_council: true,
    can_override: true,
    global_access: true
  },
  finance: {
    can_view_financials: true,
    can_create_invoices: true,
    can_send_invoices: true,
    can_process_payouts: true,
    can_edit_service_weeks: true,
    scope: 'global'
  }
}
```

---

## 🔧 **HOW IT WORKS**

### **1. User Presses Opal Button**
```javascript
// VoiceAIAssistant.jsx - Line 24
const handlePressIn = async () => {
  const recordingStarted = await AudioService.startRecording('voice-ai', true);
}
```

### **2. User Speaks Command**
```
"Create an invoice for Renaissance Hotel"
```

### **3. Audio Processing**
```javascript
// VoiceAIAssistant.jsx - Line 62
const recordingData = await AudioService.stopRecording();
const transcription = recordingData.transcription; // OpenAI Whisper
```

### **4. Intelligence Service Processes**
```javascript
// ODVIntelligenceService.js - Line 33
const voiceResponse = await ODVIntelligenceService.processNaturalLanguage(
  transcription,
  { interface: 'voice' }
);
```

### **5. Intent Analysis**
```javascript
// ODVIntelligenceService.js - Line 123
const analysis = await this.analyzeInput(input);
// Result: { primaryIntent: 'createInvoice', confidence: 0.95 }
```

### **6. Permission Check** ✨ **NEW**
```javascript
// ODVIntelligenceService.js - Line 127
const commandIntent = this.mapIntentToCommand(analysis.primaryIntent);
// Maps 'createInvoice' → 'create_invoice'

const permissionCheck = await VoiceCommandPermissionService.canExecuteCommand(
  userId,
  'create_invoice',
  context
);

if (!permissionCheck.allowed) {
  return {
    success: false,
    message: permissionCheck.reason,
    voiceResponse: "This command requires council-level permissions. Only council members can create invoices.",
    permissionDenied: true,
    tier: 'operations' // User's current tier
  };
}
```

### **7. Execute or Deny**

**If Allowed (Council badge holder):**
```javascript
const response = await this.routeToHandler(analysis, context);
// Executes: handleCreateInvoice()
// Response: "Invoice created successfully for Renaissance Hotel. Invoice #12345."
```

**If Denied (Operations badge holder):**
```javascript
return {
  success: false,
  message: "This command requires council-level permissions.",
  voiceResponse: "Sorry, only council members can create invoices.",
  permissionDenied: true,
  tier: 'operations'
};
```

---

## 📁 **FILE STRUCTURE**

```
/gseat-pro/
  /services/voice/
    VoiceCommandPermissionService.js   ✅ NEW - Badge permission logic
    AudioService.js                    ✅ Recording & playback
    OpalVoiceService.js               ✅ Opal-specific logic

  /services/
    ODVIntelligenceService.js         ✅ UPDATED - Added permission checks
    BadgeAuthService.js               ✅ EXISTS - Badge permission validation
    UnifiedAIBrainService.js          ✅ Ollama/Mistral AI processing

  /components/voice/
    VoiceAIAssistant.jsx              ✅ Opal button logic
    VoiceAIMicButton.jsx              ✅ Iridescent shimmer effect

  /screens/voice/
    VoiceFooterTrayScreen.jsx         ✅ Persistent footer dock
    VoiceRadioExpandedScreen.jsx      ✅ Modal radio interface
    VoiceRadioScreen.jsx              ✅ Full Zello-style radio
```

---

## 🔒 **PERMISSION FLOW DIAGRAM**

```
User presses Opal button
         ↓
User speaks: "Create invoice for client X"
         ↓
AudioService records & transcribes
         ↓
ODVIntelligenceService analyzes intent
         ↓
Intent: createInvoice → Command: create_invoice
         ↓
VoiceCommandPermissionService.canExecuteCommand()
         ↓
├─ Get user's tier (basic/operations/council)
│  └─ Query BadgeAuthService for badges
│     ├─ Has council badge? → Tier: COUNCIL
│     ├─ Has finance/invoice badge? → Tier: OPERATIONS
│     └─ Any active badge? → Tier: BASIC
│
├─ Get allowed commands for tier
│  ├─ Council → 50+ commands
│  ├─ Operations → 25+ commands
│  └─ Basic → 12 commands
│
├─ Check if create_invoice in allowed list
│  ├─ Council tier: ✅ ALLOWED
│  ├─ Operations tier: ❌ DENIED
│  └─ Basic tier: ❌ DENIED
│
└─ For finance commands: BadgeAuthService.canPerformAction()
   ├─ Check specific action permissions
   ├─ Validate scope (global vs client)
   └─ Confirm client_id match if client-scoped

If ALLOWED:
  → Execute command handler
  → Return success response

If DENIED:
  → Return permission denied message
  → Log denial for audit
```

---

## 🧪 **TESTING SCENARIOS**

### **Scenario 1: Basic Tier Valet**
**Badge**: Standard valet badge (no finance permissions)
**Tier**: BASIC

**Allowed Commands:**
```
✅ "What's my schedule?" → check_schedule
✅ "Navigate to wallet" → navigate_wallet
✅ "Show my stats" → check_my_stats
✅ "Emergency alert" → emergency_alert
```

**Denied Commands:**
```
❌ "Check my payouts" → view_my_payouts
   Response: "This command requires finance or council permissions."

❌ "Create invoice" → create_invoice
   Response: "This command requires council-level permissions."
```

---

### **Scenario 2: Operations Tier Valet**
**Badge**: Finance badge (client-scoped for Renaissance Hotel)
**Tier**: OPERATIONS

**Allowed Commands:**
```
✅ "What's my schedule?" → check_schedule (Basic)
✅ "Check my payouts" → view_my_payouts (Operations)
✅ "Request cashout" → request_cashout (Operations)
✅ "View my invoices" → view_my_invoices (Operations)
```

**Denied Commands:**
```
❌ "Create invoice" → create_invoice
   Response: "This command requires council-level permissions."

❌ "Process payouts" → process_payouts
   Response: "Only council members can process payouts."

❌ "View contracts" → view_contracts
   Response: "This command requires council-level permissions."
```

---

### **Scenario 3: Council Tier Member**
**Badge**: Council badge (global access)
**Tier**: COUNCIL

**Allowed Commands:**
```
✅ ALL COMMANDS - Full access to 50+ voice commands

Examples:
✅ "Create invoice for Renaissance Hotel" → create_invoice
✅ "Process payouts for this week" → process_payouts
✅ "View all contracts" → view_contracts
✅ "Approve assignment #12345" → approve_assignment
✅ "Show financial reports" → financial_reports
```

---

## 🔄 **ADDING NEW COMMANDS**

To add a new voice command with permissions:

### **Step 1: Define Command in Permission Service**
Edit `/gseat-pro/services/voice/VoiceCommandPermissionService.js`

```javascript
// Add to appropriate tier constant
const OPERATIONS_COMMANDS = [
  ...BASIC_COMMANDS,
  'view_tips_breakdown', // NEW COMMAND
];
```

### **Step 2: Add Intent Mapping**
Edit `/gseat-pro/services/ODVIntelligenceService.js`

```javascript
mapIntentToCommand(intent) {
  const intentCommandMap = {
    ...existing,
    'viewTipsBreakdown': 'view_tips_breakdown', // NEW
  };
}
```

### **Step 3: Create Handler**
Add handler in `ODVIntelligenceService.js`

```javascript
async handleViewTipsBreakdown(entities) {
  // Implementation
}
```

### **Step 4: Add to Router**
```javascript
async routeToHandler(analysis, context) {
  switch (primaryIntent) {
    case 'viewTipsBreakdown':
      return await this.handleViewTipsBreakdown(entities);
  }
}
```

---

## 📊 **PERMISSION AUDIT LOG**

All permission checks are logged:

```javascript
// Granted
logger.debug('✅ Permission granted:', {
  userId: 'valet-uuid',
  tier: 'council',
  command: 'create_invoice'
});

// Denied
logger.warn('🚫 Permission denied:', {
  userId: 'valet-uuid',
  tier: 'operations',
  command: 'process_payouts',
  reason: 'This command requires council-level permissions.'
});
```

---

## ✅ **PRODUCTION READY**

**Implementation Complete:**
- ✅ VoiceCommandPermissionService created
- ✅ 3-tier permission system (Basic/Operations/Council)
- ✅ Integrated into ODVIntelligenceService
- ✅ Permission checking before command execution
- ✅ Badge-based tier detection
- ✅ User-friendly denial messages
- ✅ Audit logging

**Testing Required:**
- ⏳ Test basic tier on emulator
- ⏳ Test operations tier with finance badge
- ⏳ Test council tier with council badge
- ⏳ Test permission denied responses
- ⏳ Verify badge scope validation (global vs client)

---

## 🚀 **BUSINESS VALUE**

**Single Opal Button Advantages:**
1. **Unified Experience** - One AI assistant, not 3 confusing buttons
2. **Invisible Complexity** - Permissions work seamlessly behind the scenes
3. **Badge-Driven** - Automatically adapts to user's role
4. **Scalable** - Add commands without UI changes
5. **Familiar Pattern** - Works like Siri/Alexa (everyone knows how to use it)

**Council Members Get:**
- Full financial control via voice
- Contract management hands-free
- Payout approval while driving
- Invoice creation on-the-go

**Operations Team Gets:**
- Payout tracking via voice
- Invoice viewing
- Cashout requests
- Service week tracking

**All Valets Get:**
- Schedule queries
- Assignment info
- Navigation commands
- Emergency alerts

---

**Key Insight**: Badge permissions are already the single source of truth for authorization. Voice AI now respects the same hierarchy - no special code, just natural language wrapped around existing security.
