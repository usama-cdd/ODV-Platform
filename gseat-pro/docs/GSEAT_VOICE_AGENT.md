# GSeat Pro Voice Agent

**Native voice command handler for GSeat Pro standalone application**

## Overview

The GSeat Voice Agent is a self-contained voice command system built specifically for GSeat Pro, enabling valets to perform common ticketing operations hands-free using natural language voice commands.

## Architecture

### Core Principle: AI Uses Same Services as Users ✨

**The GSeat Voice Agent doesn't have separate APIs** - it calls the same service functions that UI components use.

**Why This Matters:**
- **Single source of truth**: Business logic lives in one place
- **Badge-based permissions**: AI inherits user's badge permissions
- **Simpler maintenance**: No duplicate code
- **Faster execution**: Direct function calls, no HTTP overhead
- **Consistent behavior**: AI and users follow same rules

**Example:**
```javascript
// ✅ DO THIS - Agent calls same service as UI
import TicketService from '../../services/TicketService';

async handleParkVehicle(intent, ctx) {
  // Call service with AI context
  const result = await TicketService.parkVehicle(parkingData, {
    invokedBy: 'ai',
    agent: 'gseat-voice-agent',
    confidence: 85,
    patternKey: 'park_vehicle::ticket_list',
    userBadges: ctx.userBadges,
  });

  return result;
}
```

```javascript
// ❌ DON'T DO THIS - Separate AI-specific API
POST /api/ai/park-vehicle  // ❌ Duplicates logic, harder to maintain
```

### Standalone Design
- **No cross-project dependencies**: Unlike the odv-truest Lot agents, this agent is fully contained within GSeat Pro
- **Pattern-based intent parsing**: Uses regex patterns for fast command recognition
- **ElevenLabs integration**: Leverages Opal voice tier for audio responses
- **Fallback support**: Unrecognized commands fall back to ODVBrainService
- **Service integration**: Calls business services with AI context for tracking and learning

### Integration Points
```
User Voice Input
    ↓
VoiceAIAssistant.jsx (PTT UI)
    ↓
routeToLotAgent() → GSeaterVoiceAgent.matches()
    ↓
GSeaterVoiceAgent.handleVoiceCommand()
    ↓
Intent parsing → Capability routing
    ↓
ElevenLabsVoiceService.speak() (Opal voice)
```

## Supported Commands

### 1. Park Vehicle
**Example Commands:**
- "Park a black Tesla Model 3"
- "Parking a white Honda Civic"
- "Park vehicle"

**Entities Extracted:**
- `color`: Vehicle color (black, white, red, blue, etc.)
- `make`: Vehicle manufacturer (Tesla, Toyota, Honda, etc.)
- `model`: Vehicle model (Model 3, Civic, Camry, etc.)

**Response:** Confirmation prompt to create parking ticket

---

### 2. Deliver Vehicle
**Example Commands:**
- "Deliver ticket 1234"
- "Retrieve vehicle 5678"
- "Bring ticket 9999"

**Entities Extracted:**
- `ticketNumber`: 3-6 digit ticket number

**Response:** Confirmation prompt to mark ticket as delivered

---

### 3. View Tickets
**Example Commands:**
- "Show my tickets"
- "Show my active tickets"
- "Show all tickets"

**Entities Extracted:**
- `scope`: 'active' or 'all'

**Response:** Navigation to ticket list with filter applied

---

### 4. Record Tip
**Example Commands:**
- "Record a $20 tip"
- "Log a tip of $15"
- "Add 25 dollar tip"

**Entities Extracted:**
- `amount`: Dollar amount (parsed as float)

**Response:** Confirmation prompt to record tip

---

### 5. Navigation
**Example Commands:**
- "Go home"
- "Show tickets"
- "Navigate to history"
- "Open profile"

**Entities Extracted:**
- `destination`: home, tickets, history, or profile

**Screen Mapping:**
- home → Home
- tickets → TicketList
- history → TicketHistory
- profile → Profile

**Response:** Immediate navigation (no confirmation)

---

## Voice Patterns

The agent uses the following regex patterns for command matching:

```javascript
patterns: [
  /\b(park|parking|parked)\b.*\b(vehicle|car|truck|suv)\b/i,
  /\b(deliver|retrieve|bring|get)\b.*\b(vehicle|car|truck|suv)\b/i,
  /\bcheck\b.*\b(status|ticket|vehicle)\b/i,
  /\bshow\b.*\b(tickets|my tickets|active tickets)\b/i,
  /\b(record|log|add)\b.*\btip\b/i,
  /\b(report|incident|problem|issue)\b/i,
  /\b(go|navigate|show)\b.*\b(home|tickets|history|profile)\b/i,
]
```

## Configuration

### Agent Settings

```javascript
config: {
  enabled: true,
  tier: 'opal',
  personality: 'helpful_valet',
  patterns: [...],
  examples: [...]
}
```

### Voice Tier
- **Opal** (Dorothy voice): Sophisticated, balanced, professional
- Stability: 0.5 (balanced between consistency and expressiveness)
- Style: 0.0 (neutral)

## Implementation Details

### File Location
```
/gseat-pro/services/voice/agents/GSeaterVoiceAgent.js
```

### Class Structure

```javascript
class GSeaterVoiceAgent {
  constructor()                           // Initialize config
  matches(transcription)                  // Pattern matching
  handleVoiceCommand(transcription, ctx)  // Main entry point
  parseIntent(transcription)              // Intent classification
  extractVehicleDetails(text)             // Entity extraction
  extractTicketNumber(text)               // Entity extraction
  extractTipAmount(text)                  // Entity extraction
  extractDestination(text)                // Entity extraction
  handleParkVehicle(intent, ctx)          // Capability handler
  handleDeliverVehicle(intent, ctx)       // Capability handler
  handleViewTickets(intent, ctx)          // Capability handler
  handleRecordTip(intent, ctx)            // Capability handler
  handleNavigate(intent, ctx)             // Capability handler
}
```

### Export Pattern
```javascript
const gSeaterVoiceAgent = new GSeaterVoiceAgent();
export default gSeaterVoiceAgent;
```

## Usage in VoiceAIAssistant

### Import
```javascript
import gSeaterVoiceAgent from '../../services/voice/agents/GSeaterVoiceAgent';
```

### Routing Logic
```javascript
const routeToLotAgent = async (transcription) => {
  // Route to GSeat Pro native voice agent
  if (gSeaterVoiceAgent.config.enabled && gSeaterVoiceAgent.matches(transcription)) {
    logger.debug('🤖 Routing to GSeater agent');
    const result = await gSeaterVoiceAgent.handleVoiceCommand(transcription, context);

    if (result && result.success) {
      return {
        ...result,
        handledBy: 'gseat-agent',
        agent: 'GSeaterVoiceAgent',
        tier: result.tier || 'opal'
      };
    }
  }

  // Fall back to global commands or ODVBrainService
  // ...
};
```

## Response Format

### Success Response
```javascript
{
  success: true,
  type: 'command',
  message: 'Ready to park black Tesla Model 3. Please confirm.',
  requiresConfirmation: true,
  actions: [{
    type: 'park_vehicle',
    vehicleDetails: { color: 'black', make: 'Tesla', model: 'Model 3' },
    requiresConfirmation: true
  }],
  tier: 'opal'
}
```

### Error Response
```javascript
{
  success: false,
  message: "I couldn't find a ticket number. Please say the ticket number you want to deliver.",
  requiresConfirmation: false
}
```

## Testing

### Manual Testing
1. Open GSeat Pro app
2. Tap and hold PTT button (Opal shimmer should activate)
3. Say one of the example commands
4. Release button
5. Verify:
   - Correct intent parsed
   - Appropriate confirmation or action taken
   - Opal voice speaks response

### Example Test Cases

**Test 1: Park Vehicle**
```
Input: "Park a black Tesla Model 3"
Expected:
- Message: "Ready to park black Tesla Model 3. Please confirm."
- Confirmation modal appears
- Opal speaks the message
```

**Test 2: Deliver Vehicle**
```
Input: "Deliver ticket 1234"
Expected:
- Message: "Ready to deliver ticket 1234. Please confirm."
- Confirmation modal appears
- Opal speaks the message
```

**Test 3: View Tickets**
```
Input: "Show my active tickets"
Expected:
- Message: "Showing your active tickets."
- Navigation to TicketList with filter=active
- Opal speaks the message
```

**Test 4: Record Tip**
```
Input: "Record a $20 tip"
Expected:
- Message: "Recording a $20.00 tip. Please confirm."
- Confirmation modal appears
- Opal speaks the message
```

**Test 5: Navigation**
```
Input: "Go home"
Expected:
- Message: "Navigating to home."
- Navigation to Home screen
- Opal speaks the message
```

## Future Enhancements

### Short-term
- [ ] Integration with actual ticket creation API
- [ ] Real-time ticket status checking
- [ ] Voice-based incident reporting
- [ ] Multi-vehicle batch operations

### Medium-term
- [ ] LangChain/GPT-4 integration for better intent parsing
- [ ] Contextual memory (remember recent tickets)
- [ ] Proactive suggestions ("Would you like to deliver ticket 1234 now?")
- [ ] Voice-based tip calculation and split

### Long-term
- [ ] Multi-language support
- [ ] Voice-based training mode
- [ ] Integration with valet management system
- [ ] Analytics and voice command insights

## Troubleshooting

### Issue: Agent not responding to commands
**Solution:**
1. Check that `gSeaterVoiceAgent.config.enabled === true`
2. Verify pattern matching with `gSeaterVoiceAgent.matches(transcription)`
3. Check logs for routing decisions

### Issue: Incorrect entity extraction
**Solution:**
1. Review regex patterns in extraction methods
2. Test with console.log to debug parsing
3. Consider adding LangChain for better NLU

### Issue: Voice not speaking responses
**Solution:**
1. Verify ElevenLabs API key in .env
2. Check `ElevenLabsVoiceService.initialize()` succeeded
3. Review speakResponse() error logs

## AI Activity Tracking

All AI actions should be tracked for analytics, learning, and auditing.

### What to Track

```javascript
{
  actionId: 'uuid',
  action: 'park_vehicle',
  agent: 'gseat-voice-agent',
  userId: 'user_123',
  confidence: 85,
  patternKey: 'park_vehicle::ticket_list',
  inferredParams: ['location', 'section'],
  userFeedback: 'positive', // thumbs up/down
  executionTime: 1234, // ms
  success: true,
  timestamp: '2025-10-16T...'
}
```

### Service Layer Integration

When calling business services, always pass AI context:

```javascript
async handleParkVehicle(intent, ctx) {
  try {
    // Extract vehicle details
    const vehicleDetails = this.extractVehicleDetails(intent.transcription);

    // Call service with AI context
    const result = await TicketService.parkVehicle({
      ticketId: ctx.currentTicket?.id,
      location: vehicleDetails.location,
      section: vehicleDetails.section,
    }, {
      invokedBy: 'ai',
      agent: 'gseat-voice-agent',
      confidence: intent.confidence || 85,
      patternKey: `park_vehicle::${ctx.currentScreen}`,
      userBadges: ctx.userBadges || [],
    });

    // Service handles:
    // 1. Badge permission check
    // 2. Business logic execution
    // 3. AI activity logging
    // 4. Result return

    return {
      success: true,
      message: `Vehicle parked in ${result.location}`,
      tier: 'opal',
    };
  } catch (error) {
    logger.error('Failed to park vehicle:', error);
    return {
      success: false,
      message: 'Failed to park vehicle. Please try again.',
    };
  }
}
```

## Best Practices

1. **Always use service layer**: Never duplicate business logic - call existing services with AI context
2. **Pass full context**: Include invokedBy, agent, confidence, patternKey, and userBadges
3. **Respect badge permissions**: Let services enforce badge-based authorization
4. **Keep patterns specific**: Avoid overly broad regex that might match unintended commands
5. **Always confirm destructive actions**: Park, deliver, record tip should require confirmation
6. **Provide clear feedback**: Every command should have a clear audio response
7. **Graceful degradation**: Unknown commands should fall back to ODVBrainService
8. **Log everything**: Use logger for debugging routing decisions
9. **Track AI actions**: Enable learning from user feedback and usage patterns
10. **Single source of truth**: Never create AI-specific APIs or duplicate service logic

## Related Files

- **VoiceAIAssistant.jsx**: `/gseat-pro/components/voice/VoiceAIAssistant.jsx`
- **ElevenLabsVoiceService**: `/gseat-pro/services/voice/ElevenLabsVoiceService.js`
- **ODVBrainService**: `/gseat-pro/services/voice/ODVBrainService.js`
- **ScreenContextService**: `/gseat-pro/services/voice/ScreenContextService.js`
- **Setup Guide**: `/docs/ELEVENLABS_SETUP.md`

---

**Status:** ✅ Complete - Ready for Testing
**Last Updated:** 2025-10-11
**Maintainer:** ODV Platform Team
