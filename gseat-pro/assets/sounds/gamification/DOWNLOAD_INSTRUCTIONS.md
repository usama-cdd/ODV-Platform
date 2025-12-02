# Mario Sound Effects - Download Instructions
**Source**: https://themushroomkingdom.net/media/smb/wav

## 📥 How to Download (Site has hotlinking protection)

### Option 1: Manual Browser Download
1. Open https://themushroomkingdom.net/media/smb/wav in Chrome
2. Right-click each sound file below
3. Select "Save Link As..."
4. Save to `gseat-pro/assets/sounds/gamification/`

### Option 2: Chrome DevTools Network Tab
1. Open https://themushroomkingdom.net/media/smb/wav
2. Open DevTools (F12) → Network tab
3. Click to play each sound
4. Find the .wav file in Network tab
5. Right-click → "Save as..."

---

## 🎮 Required Sound Files

### Priority 1: Core Gamification (Download These First)
| File | Event | Usage |
|------|-------|-------|
| `smb_coin.wav` | XP Earned | Every assignment completion, ticket created |
| `smb_1-up.wav` | Level Up | Valet reaches new level milestone |
| `smb_powerup.wav` | Badge Earned | New badge unlocked |
| `smb_stage_clear.wav` | Shift Complete | End of assignment with high rating |

### Priority 2: Enhanced Feedback
| File | Event | Usage |
|------|-------|-------|
| `smb_stomp.wav` | Task Complete | Quick task completion (e.g., photo captured) |
| `smb_breakblock.wav` | Streak Broken / Challenge | Breaking through a difficulty |
| `smb_fireworks.wav` | Major Achievement | 10 badges in one day, VIP customer served |
| `smb_jump-small.wav` | Quick Action | Button press feedback, minor actions |

### Priority 3: Special Events
| File | Event | Usage |
|------|-------|-------|
| `smb_powerup_appears.wav` | Challenge Available | New challenge or quest appears |
| `smb_pause.wav` | Break/Pause | Starting break time |
| `smb_flagpole.wav` | Daily Goal Reached | Hit daily XP target |

---

## ✅ After Download Checklist

Once you've downloaded the files to `gseat-pro/assets/sounds/gamification/`:

1. **Verify files exist**:
   ```bash
   ls -lh gseat-pro/assets/sounds/gamification/
   ```

2. **Test one sound**:
   ```bash
   file gseat-pro/assets/sounds/gamification/smb_coin.wav
   # Should show: "RIFF (little-endian) data, WAVE audio"
   ```

3. **Run the sound integration script** (after I create it):
   ```bash
   node gseat-pro/scripts/update-gamification-sounds.js
   ```

4. **Test in app**: Create a ticket → Should hear coin sound!

---

## 📝 Download URLs (Copy/Paste)

```
https://themushroomkingdom.net/media/smb/wav/smb_coin.wav
https://themushroomkingdom.net/media/smb/wav/smb_1-up.wav
https://themushroomkingdom.net/media/smb/wav/smb_powerup.wav
https://themushroomkingdom.net/media/smb/wav/smb_stage_clear.wav
https://themushroomkingdom.net/media/smb/wav/smb_stomp.wav
https://themushroomkingdom.net/media/smb/wav/smb_breakblock.wav
https://themushroomkingdom.net/media/smb/wav/smb_fireworks.wav
https://themushroomkingdom.net/media/smb/wav/smb_jump-small.wav
https://themushroomkingdom.net/media/smb/wav/smb_powerup_appears.wav
https://themushroomkingdom.net/media/smb/wav/smb_pause.wav
https://themushroomkingdom.net/media/smb/wav/smb_flagpole.wav
```

---

## 🎯 Expected File List

After download, you should have:
```
gseat-pro/assets/sounds/gamification/
├── smb_1-up.wav              (38KB)
├── smb_breakblock.wav         (25KB)
├── smb_coin.wav               (42KB)
├── smb_fireworks.wav          (20KB)
├── smb_flagpole.wav           (52KB)
├── smb_jump-small.wav         (27KB)
├── smb_pause.wav              (31KB)
├── smb_powerup.wav            (44KB)
├── smb_powerup_appears.wav    (27KB)
├── smb_stage_clear.wav       (244KB)
└── smb_stomp.wav              (13KB)
```

**Total Size**: ~550KB (small enough for mobile app)

---

## 🚨 Troubleshooting

**Files won't play?**
- Make sure they're actual .wav files (use `file` command)
- React Native supports WAV format natively

**Wrong file format?**
- If you got HTML instead of WAV, the site blocked the download
- Use Chrome DevTools Network tab method instead

**Missing sounds after app restart?**
- Check that files are in the correct directory
- Rebuild the app: `cd gseat-pro && npx react-native run-android`
