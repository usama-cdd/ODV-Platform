# PTT Sound Effects Guide - OPAL & RealRap Radio

**GSEAT Pro Voice Interaction Sound System**
Created: October 18, 2025

---

## Overview

GSEAT Pro now includes professional sound effects for OPAL (AI assistant) and RealRap (walkie-talkie radio) push-to-talk interactions. These sounds provide crucial audio feedback for voice communication.

## Sound Files Required

Place these 8 audio files in `/android/app/src/main/res/raw/`:

### OPAL Sounds (AI Assistant - Soft & Friendly)

1. **opal_activate.mp3**
   - **When**: OPAL PTT button pressed
   - **Style**: Soft, futuristic activation tone (like Siri/Alexa)
   - **Duration**: 0.2-0.3 seconds
   - **Pitch**: Mid-high, welcoming
   - **Example**: Soft "ding" or gentle "whoosh"

2. **opal_listening.mp3**
   - **When**: OPAL is actively listening to user speech
   - **Style**: Gentle ambient pulse/hum
   - **Duration**: 0.5-1.0 seconds (can loop)
   - **Pitch**: Low, subtle
   - **Example**: Soft pulsing tone or gentle white noise

3. **opal_processing.mp3**
   - **When**: OPAL is thinking/processing the request
   - **Style**: Subtle electronic hum or gentle beeping
   - **Duration**: 0.5-1.0 seconds (can loop)
   - **Pitch**: Mid, rhythmic
   - **Example**: Soft "thinking" sound like R2-D2 but gentler

4. **opal_response.mp3**
   - **When**: OPAL response is ready to speak
   - **Style**: Friendly confirmation chime
   - **Duration**: 0.3-0.5 seconds
   - **Pitch**: Mid-high, pleasant
   - **Example**: Two-tone "boop-beep" or friendly notification

### RealRap Radio Sounds (Walkie-Talkie - Classic & Professional)

5. **radio_ptt_on.mp3**
   - **When**: Radio PTT button pressed (transmission starts)
   - **Style**: Classic walkie-talkie chirp/beep
   - **Duration**: 0.1-0.2 seconds
   - **Pitch**: High, sharp
   - **Example**: Traditional "kerchunk" or "chirp" from radios

6. **radio_ptt_off.mp3**
   - **When**: Radio PTT button released (transmission ends)
   - **Style**: Radio squelch or release sound
   - **Duration**: 0.2-0.3 seconds
   - **Pitch**: Mid-low, brief
   - **Example**: Classic radio "squelch" or "click-off"

7. **radio_incoming.mp3**
   - **When**: Incoming transmission from another valet
   - **Style**: Alert beep (like receiving a radio call)
   - **Duration**: 0.2-0.4 seconds
   - **Pitch**: Mid-high, attention-grabbing
   - **Example**: Double beep "beep-beep" or single tone

8. **radio_transmission_end.mp3**
   - **When**: Someone else's transmission completes
   - **Style**: Short confirmation tone
   - **Duration**: 0.1-0.2 seconds
   - **Pitch**: Mid, neutral
   - **Example**: Brief "blip" or "tone-off"

---

## Sound Design Guidelines

### OPAL Sounds Philosophy
- **Friendly & Non-intrusive**: Think modern AI assistants
- **Futuristic but warm**: Like talking to a helpful robot friend
- **Smooth & polished**: High-quality, professional tones
- **Volume**: 70% of normal (softer than game sounds)

### RealRap Radio Sounds Philosophy
- **Authentic radio**: Classic walkie-talkie/dispatch radio sounds
- **Clear & distinct**: Valets should immediately recognize PTT states
- **Professional**: Like real field operations equipment
- **Volume**: 85% of normal (audible but not jarring)

---

## Integration Examples

### 1. OPAL PTT Button (PTTButton.jsx with aiMode='opal')

```javascript
import { useGameSounds } from '../../hooks/useGameSounds';

const PTTButton = ({ aiMode = 'opal' }) => {
  const {
    playOpalActivateSound,
    playOpalListeningSound,
    playOpalProcessingSound,
    playOpalResponseSound
  } = useGameSounds();

  const handlePressIn = async () => {
    // Play activation sound when button pressed
    playOpalActivateSound();

    // Start listening...
    playOpalListeningSound();
  };

  const handlePressOut = async () => {
    // When processing...
    playOpalProcessingSound();

    // When response ready...
    setTimeout(() => playOpalResponseSound(), 1000);
  };

  // ... rest of component
};
```

### 2. RealRap Radio Screen

```javascript
import { useGameSounds } from '../hooks/useGameSounds';

const RealRapRadioScreen = () => {
  const {
    playRadioPTTOnSound,
    playRadioPTTOffSound,
    playRadioIncomingSound,
    playRadioTransmissionEndSound
  } = useGameSounds();

  const handlePTTPress = async () => {
    playRadioPTTOnSound(); // Radio chirp
    // Start recording...
  };

  const handlePTTRelease = async () => {
    playRadioPTTOffSound(); // Radio squelch
    // Stop recording...
  };

  const onIncomingTransmission = () => {
    playRadioIncomingSound(); // Alert beep
    // Play incoming audio...
  };

  const onTransmissionComplete = () => {
    playRadioTransmissionEndSound(); // End tone
  };

  // ... rest of component
};
```

---

## Audio File Sourcing

### Free Sound Resources
1. **Freesound.org** - Community audio library
2. **Zapsplat.com** - Free sound effects
3. **99sounds.org** - Free sample packs
4. **BBC Sound Effects** - Public domain library

### Search Terms
- OPAL: "notification sound", "UI sound", "app notification", "friendly beep"
- Radio: "walkie talkie", "radio squelch", "two way radio", "dispatch radio"

### AI Sound Generation
- **ElevenLabs** - Sound effects generation (we already use for voice!)
- **Suno** - AI sound generation
- **AudioCraft** - Meta's AI audio tool

---

## Implementation Checklist

- [x] Add 8 sound file entries to GameSoundService
- [x] Create playback methods in GameSoundService
- [x] Export methods via useGameSounds hook
- [ ] Create/download actual audio files
- [ ] Place files in `/android/app/src/main/res/raw/`
- [ ] Integrate into PTTButton.jsx (OPAL mode)
- [ ] Integrate into RealRapRadioScreen.js
- [ ] Test on physical Android device
- [ ] Fine-tune volume levels
- [ ] Add iOS support (same files, different path)

---

## Testing

### Test OPAL Sounds
1. Open GSEAT Pro app
2. Navigate to any screen with OPAL button
3. Press and hold OPAL button
4. Verify: Activation sound → Listening sound
5. Release button
6. Verify: Processing sound → Response sound

### Test RealRap Radio Sounds
1. Open RealRap Radio screen
2. Join a channel
3. Press PTT button
4. Verify: Radio chirp on press
5. Release PTT button
6. Verify: Squelch on release
7. Have someone else transmit
8. Verify: Incoming beep + transmission end tone

---

## Volume Management

All PTT sounds respect the GameSoundService volume settings:

```javascript
// Get current settings
const { isEnabled, volume } = getSoundSettings();

// Adjust volume
await setSoundVolume(0.8); // 80% volume

// Toggle sounds on/off
await setSoundsEnabled(false);
```

---

## iOS Support

For iOS, place the same files in:
```
/ios/GSeatPro/Resources/
```

No code changes needed - `react-native-sound` handles both platforms!

---

## Future Enhancements

1. **Spatial Audio**: 3D positioning for radio transmissions
2. **Adaptive Volume**: Auto-adjust based on ambient noise
3. **Custom Radio Channels**: Different sounds per channel type
4. **Voice Synthesis Integration**: Blend with ElevenLabs voices
5. **Haptic Feedback**: Sync vibrations with sounds

---

## Troubleshooting

**No sound playing?**
- Check `GameSoundService.isEnabled` is `true`
- Verify files exist in `/android/app/src/main/res/raw/`
- Check device is not in silent mode
- Verify permissions (RECORD_AUDIO)

**Wrong sound playing?**
- Check file naming matches exactly
- Rebuild app after adding new files
- Clear app cache

**Sound too loud/quiet?**
- Adjust `GameSoundService.volume` (0.0 - 1.0)
- Use `setSoundVolume()` method
- Check device volume separately

---

**Status**: ✅ Code integrated, awaiting audio files
**Next Step**: Create/download 8 audio files and test!
