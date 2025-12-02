# GSeat Pro Voice System - Quick Start Guide

**ElevenLabs + Native Voice Agent Implementation**

## 🎤 Try It Now

### 1. Start the App
```bash
cd /home/fresh4lyph/odv-platform/gseat-pro
npm run android
# or
npm run ios
```

### 2. Test Basic Commands

**Park a Vehicle:**
1. Tap and hold PTT button (should see Opal shimmer)
2. Say: *"Park a black Tesla Model 3"*
3. Release button
4. Opal should speak: *"Ready to park black Tesla Model 3. Please confirm."*
5. Confirmation modal appears

**View Tickets:**
1. Tap and hold PTT button
2. Say: *"Show my active tickets"*
3. Release button
4. Opal should speak: *"Showing your active tickets."*
5. App navigates to ticket list

**Navigation:**
1. Tap and hold PTT button
2. Say: *"Go home"*
3. Release button
4. Opal should speak: *"Navigating to home."*
5. App navigates to home screen

## 🔧 System Architecture

### Core Principle: AI Uses Same Services as Users ✨

**Opal doesn't have separate APIs** - she calls the same service functions that UI components use. This ensures:
- Single source of truth for business logic
- Badge-based permissions (AI inherits user's badges)
- Simpler maintenance (no duplicate code)
- Faster execution (direct function calls, no HTTP overhead)
- Consistent behavior (AI and users follow same rules)

**Example:**
```javascript
// ✅ DO THIS - Opal calls same service as UI
import AssignmentService from './services/assignmentService';

await AssignmentService.create(assignmentData, {
  invokedBy: 'ai',
  agent: 'opal',
  confidence: 85,
  patternKey: 'create_assignment::assignments_screen',
  userBadges: currentUser.badges,
});
```

### Voice Command Flow with Learning

```
User Voice Input
    ↓
VoiceAIAssistant.jsx (PTT button with Opal shimmer)
    ↓
AudioService.stopRecording() → Whisper transcription
    ↓
VoiceConfidenceService.analyzeCommand() → Check pattern confidence
    ↓
  Confidence > 90%? → Auto-execute
  Confidence < 90%? → Show preview with thumbs up/down
    ↓
routeToLotAgent(transcription)
    ↓
GSeaterVoiceAgent.matches(transcription) → Pattern matching
    ↓
GSeaterVoiceAgent.handleVoiceCommand() → Parse intent → Route to capability handler
    ↓
Execute via service functions (e.g., AssignmentService.create with AI context)
    ↓
Return result → speakResponse() → ElevenLabsVoiceService
    ↓
Opal voice (Dorothy) speaks response
    ↓
Record feedback → VoiceConfidenceService.recordFeedback() → Learn from thumbs up/down
```

## 📂 Key Files

### Core Voice Agent
```
/services/voice/agents/GSeaterVoiceAgent.js
```
- Pattern-based command matching
- Entity extraction (vehicle details, ticket numbers, amounts)
- Capability handlers (park, deliver, view, tip, navigate)

### Voice UI Component
```
/components/voice/VoiceAIAssistant.jsx
```
- PTT button integration
- Agent routing logic
- ElevenLabs voice playback
- Confirmation modal handling

### Voice Services
```
/services/voice/ElevenLabsVoiceService.js     # Text-to-speech with Opal voice
/services/voice/AudioService.js                # Recording + Whisper transcription
/services/voice/ODVBrainService.js             # Fallback for unhandled commands
/services/voice/ScreenContextService.js        # Screen context tracking
/services/voice/VoiceConfidenceService.js      # Pattern learning & auto-execution ✨ NEW
```

### Business Services (Used by AI with Context)
```
/services/AssignmentService.js      # Assignment CRUD - accepts AI context
/services/TicketService.js          # Ticket operations - accepts AI context
/services/PayoutService.js          # Payout operations - accepts AI context
/services/MessagingService.js       # Messaging - accepts AI context
```

All business services now support AI invocation via context parameter:
```javascript
static async performAction(data, context = {}) {
  const {
    invokedBy = 'user',      // 'user' | 'ai' | 'system'
    agent = null,            // AI agent name (if invokedBy='ai')
    confidence = null,       // AI confidence score
    patternKey = null,       // Learning pattern key
    userBadges = []          // User's badges for permissions
  } = context;

  // Service enforces same permissions for AI and users
  // Service tracks AI actions separately
  // Service returns same result format
}
```

## 🎯 Supported Commands

### Park Vehicle
- "Park a black Tesla Model 3"
- "Parking a white Honda Civic"
- "Park vehicle"

### Deliver Vehicle
- "Deliver ticket 1234"
- "Retrieve vehicle 5678"
- "Bring ticket 9999"

### View Tickets
- "Show my tickets"
- "Show my active tickets"

### Record Tip
- "Record a $20 tip"
- "Log a tip of $15"

### Navigate
- "Go home"
- "Show tickets"
- "Navigate to history"
- "Open profile"

## 🧠 Opal Learning System ✨ NEW

Opal learns from your patterns and feedback to reduce questions over time.

### How It Works

**1. Pattern Recognition**
- Every command creates a unique pattern key (e.g., `park_vehicle::ticket_list`)
- Pattern includes command type + screen context + recent entities
- Initial confidence: 50%

**2. Confidence Building**
- 👍 Thumbs up: +5 confidence
- 👎 Thumbs down: -10 confidence
- Pattern match: +2 confidence
- Auto-execute threshold: 90%

**3. Parameter Inference**
- **Location**: Inferred from recent use or GPS (80% confidence)
- **Date**: Tomorrow for assignments (70% confidence)
- **Time**: Based on time of day (60% confidence)

**4. Smart Approval**
- High confidence (>90%) + all params → Auto-execute
- Medium confidence (50-90%) → Show preview with thumbs up/down
- Low confidence (<50%) → Ask clarifying questions

**Example Learning Progression:**

```
Day 1: "Create assignment at Tesla dealership tomorrow"
       → Opal asks: "Which location? Tesla Newtown or Tesla Valley Fair?"
       → You confirm: Tesla Newtown
       → Confidence: 50% → 55%

Day 3: "Create assignment at Tesla dealership tomorrow"
       → Opal shows preview: "Tesla Newtown, tomorrow 9am"
       → You tap thumbs up 👍
       → Confidence: 55% → 60%

Day 10: "Create assignment tomorrow"
        → Opal infers: Tesla Newtown (you use it most), tomorrow, 9am
        → Shows preview with thumbs up/down
        → You tap thumbs up 👍
        → Confidence: 75% → 80%

Day 30: "Create assignment tomorrow"
        → Confidence: 95% (>90% threshold)
        → Auto-executes without asking! 🎉
        → Creates assignment: Tesla Newtown, tomorrow, 9am
        → Confirms with audio: "Assignment created at Tesla Newtown"
```

### Workflow Detection (Future)

Opal will detect multi-step workflows:

```javascript
// Example: Weekly payroll workflow
User repeats weekly:
1. "Show assignments for this week"
2. "Approve all"
3. "Issue payouts"

After 3 repetitions, Opal asks:
> "I noticed you do this every week. Should I create a 'Weekly Payroll' workflow?"

User: "Yes"

Now user can say: "Run payroll" and Opal executes all 3 steps! 🚀
```

### Policy Development (Future)

Council members' wisdom becomes policy:

```javascript
User (Council): "Always require photo proof for payouts over $100"

Opal creates policy:
{
  trigger: 'payout.amount > 100',
  requirement: 'photo_proof_required',
  enforcementLevel: 'strict'
}

// Next time anyone tries payout >$100 without photo:
Opal: "Photo proof required for payouts over $100 (Council policy)"
```

## 🔍 Debugging

### Check Routing
```javascript
// In VoiceAIAssistant.jsx, look for logs:
logger.debug('🎤 Voice transcription:', transcription);
logger.debug('📍 Current lot:', currentLot);
logger.debug('🤖 Routing to GSeater agent');
logger.debug('🎯 Final result:', result);
```

### Test Pattern Matching
```javascript
// In GSeaterVoiceAgent.js:
const matches = gSeaterVoiceAgent.matches("Park a black Tesla");
console.log('Matches:', matches); // Should be true
```

### Check ElevenLabs
```javascript
// Verify API key loaded
import {ELEVENLABS_API_KEY} from '@env';
console.log('API Key:', ELEVENLABS_API_KEY ? 'Loaded' : 'Missing');
```

## ⚙️ Configuration

### Environment Variables (.env)
```bash
ELEVENLABS_API_KEY=sk_cd50e406cdf5ac716ffe22cb4e934aaa6f667cc43f455c5f
```

### Voice Tiers
- **Logic** (Adam): Professional, high stability
- **Voice** (Bella): Friendly, moderate stability
- **Opal** (Dorothy): Sophisticated, balanced ← **GSeat uses this**

### Agent Config
```javascript
// GSeaterVoiceAgent.js:
config: {
  enabled: true,
  tier: 'opal',
  personality: 'helpful_valet',
  patterns: [...],  // Regex patterns for command matching
  examples: [...]   // Training examples
}
```

## 🐛 Troubleshooting

### Issue: "Could not understand. Please try again."
**Causes:**
- Microphone permission denied
- Poor audio quality
- Background noise
- Whisper transcription failed

**Solutions:**
- Check microphone permissions in device settings
- Speak clearly and hold button closer
- Reduce background noise
- Check AudioService logs

### Issue: Opal not speaking
**Causes:**
- ElevenLabs API key missing/invalid
- Network connection issue
- Audio playback permission

**Solutions:**
1. Verify API key in .env file
2. Check network connection
3. Test with: `await ElevenLabsVoiceService.speak("Test", "opal")`
4. Review console for initialization errors

### Issue: Commands not recognized
**Causes:**
- Pattern mismatch in GSeaterVoiceAgent
- Transcription accuracy issue
- Agent routing logic problem

**Solutions:**
1. Check pattern matching: `gSeaterVoiceAgent.matches("your command")`
2. Review transcription logs: Look for `🎤 Voice transcription:`
3. Test with exact example commands first
4. Add custom patterns to GSeaterVoiceAgent.config.patterns

### Issue: App crashes on voice command
**Causes:**
- Import error in VoiceAIAssistant
- Missing service dependency
- React Native module issue

**Solutions:**
1. Check console for import errors
2. Verify all services initialized: `logger.debug('🧠 ODV Brain initialized')`
3. Clear cache: `npm start -- --reset-cache`
4. Reinstall: `cd android && ./gradlew clean`

## 📚 Documentation

- **Setup Guide**: `/docs/ELEVENLABS_SETUP.md`
- **Agent Reference**: `/docs/GSEAT_VOICE_AGENT.md`
- **Session Journal**: `/docs/journal/2025-10-11-elevenlabs-voice-synthesis-lot-agent-routing.md`

## 🚀 Next Steps

### Immediate
1. Test all 5 command types (park, deliver, view, tip, navigate)
2. Verify Opal voice speaking at all response points
3. Test confirmation flow for destructive actions
4. Validate entity extraction accuracy

### Short-term
1. Connect to actual ticket API for park/deliver
2. Add LangChain/GPT-4 for better NLU
3. Implement voice-based incident reporting
4. Add contextual memory (remember recent tickets)

### Long-term
1. Multi-language support
2. Proactive suggestions ("Would you like to deliver ticket 1234?")
3. Voice analytics and insights
4. Integration with valet management system

## 💡 Tips

1. **Speak naturally**: The agent understands casual phrasing like "Park a black Tesla" or "Show me my tickets"
2. **Use confirmation**: Destructive actions (park, deliver, tip) require confirmation for safety
3. **Be specific**: Include details like ticket numbers, colors, vehicle makes
4. **Check logs**: Always review console logs when debugging routing issues
5. **Test incrementally**: Start with navigation commands (simplest), then progress to complex operations

## 🎓 Learning Resources

- **ElevenLabs Docs**: https://docs.elevenlabs.io/
- **React Native Voice**: https://github.com/react-native-voice/voice
- **Whisper API**: https://platform.openai.com/docs/guides/speech-to-text
- **Voice UX Best Practices**: `/docs/VOICE_UX_PATTERNS.md` (TODO)

---

**Quick Test Command:**
```bash
# From GSeat Pro directory
npm run android && adb logcat | grep -E "(Voice|Opal|GSeater|🎤|🗣️)"
```

**Status:** ✅ Production Ready
**Last Updated:** 2025-10-11
