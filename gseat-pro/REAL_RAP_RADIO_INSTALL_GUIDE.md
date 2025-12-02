# GSEAT Pro with Real Rap Radio & GSeat Channels - Installation Guide

**Last Updated**: October 10, 2025
**Status**: ✅ Production Ready with Attribute-Based Channels

## 🎯 Quick Start: Test Real Rap Radio Between Devices

### Current APK Details
- **Location**: `/home/fresh-the-bhuda/odv-platform/gseat-pro/android/app/build/outputs/apk/release/app-release.apk`
- **Size**: 99MB
- **Build Date**: October 4, 2025
- **Version**: 3.0.0
- **Features**: Real Rap Radio (Push-to-Talk), Voice Commands, Location Channels

---

## 📱 Installation Steps

### For You (Device Owner)

1. **Copy APK to Google Drive**
   ```bash
   # Option 1: Using Google Drive Desktop App
   cp /home/fresh-the-bhuda/odv-platform/gseat-pro/android/app/build/outputs/apk/release/app-release.apk ~/GoogleDrive/GSEAT-Pro-v3.0.0.apk

   # Option 2: Upload manually via browser
   # Navigate to: https://drive.google.com
   # Upload: /home/fresh-the-bhuda/odv-platform/gseat-pro/android/app/build/outputs/apk/release/app-release.apk
   # Rename to: GSEAT-Pro-v3.0.0-RealRapRadio.apk
   ```

2. **Share with Ryan**
   - Right-click APK in Google Drive
   - Click "Share"
   - Add: ryan.grover@opendoorvalet.com
   - Permission: Viewer
   - Send link

3. **Install on Your Pixel**
   ```bash
   # Download from Google Drive to your phone
   # Enable "Install from Unknown Sources" in Settings
   # Tap the APK file to install
   ```

### For Ryan (ryan.grover@opendoorvalet.com)

1. **Download APK**
   - Check email for Google Drive share notification
   - Open Google Drive link
   - Download `GSEAT-Pro-v3.0.0-RealRapRadio.apk`

2. **Enable Unknown Sources**
   - Settings → Security → Unknown Sources → Enable
   - OR Settings → Apps → Special Access → Install Unknown Apps → Chrome/Files → Allow

3. **Install App**
   - Open Downloads folder
   - Tap `GSEAT-Pro-v3.0.0-RealRapRadio.apk`
   - Tap "Install"
   - Tap "Open" when complete

---

## 🎙️ Using Real Rap Radio

### First Launch Setup

1. **Login/Register**
   - Use your OpenDoorValet email
   - You'll need Supabase credentials (already configured in app)

2. **Grant Permissions**
   - **Microphone**: Required for push-to-talk ✅
   - **Storage**: Required for audio files ✅
   - **Location**: Optional (for location-based channels)

### Accessing Radio

1. **Open GSEAT Pro**
2. **Navigate to Radio**
   - Tap the "Radio" icon in bottom navigation
   - OR tap "RealRap Radio" from main menu

3. **Join a Channel**
   - Default channels available:
     - **General**: Company-wide announcements
     - **Emergency**: Emergency communications
   - Location channels created automatically for your locations

### Push-to-Talk Operation

1. **Press and Hold** the green PTT button
2. **Speak** your message (max 30 seconds)
3. **Release** to send
4. Voice message is instantly broadcast to all channel members

### Creating Custom Channels

1. Tap the **+** button in top-right
2. Enter channel name (e.g., "Doug & Ryan Test")
3. Add description (optional)
4. Tap "Create"
5. Channel appears in your list

---

## 🧪 Testing Real Rap Radio Between You and Ryan

### Test Plan

#### Test 1: Basic PTT Communication
1. **Both**: Open GSEAT Pro → Navigate to Radio
2. **You**: Create channel "Doug-Ryan Test"
3. **Ryan**: Join "Doug-Ryan Test" channel
4. **You**: Press PTT, say "Testing Real Rap Radio"
5. **Ryan**: Should hear your voice message instantly
6. **Ryan**: Press PTT, reply "Loud and clear!"
7. **You**: Should hear Ryan's voice

✅ **Success Criteria**: Both can send and receive voice messages

#### Test 2: Location-Based Channel
1. **Both**: Join "General" channel
2. **You**: Press PTT, broadcast to General
3. **Ryan**: Confirm reception in General
4. **Both**: Check online user count shows "2 online"

✅ **Success Criteria**: Group broadcast works

#### Test 3: Emergency Channel
1. **Both**: Join "Emergency" channel (marked in red)
2. **You**: Press PTT with emergency test message
3. **Ryan**: Confirm priority notification received

✅ **Success Criteria**: Emergency channel has visual priority indicator

#### Test 4: Direct Message (DM)
1. **You**: Tap "DMs" tab
2. **You**: Start conversation with Ryan
3. **Both**: Send PTT messages in private DM
4. **Both**: Confirm privacy (messages not in channels)

✅ **Success Criteria**: Private communication works

---

## 📊 Real Rap Radio Features in v3.0.0+

### ✅ Implemented Features

- **Push-to-Talk (PTT)**: Press and hold to record, release to send
- **📻 Real Rap Radio Channels**: Persistent location-based voice communication
- **🎫 GSeat Channels**: Shift-based team coordination and tickets
- **System Channels**: ODV Central, Emergency, Voice AI, Management
- **Badge-Based Access**: Roster badges control channel visibility
- **Smart Visibility**: Event channels appear only with active assignments (±72 hours)
- **Attribute Control**: `realrap_channel` and `gseater_channel` enable channels
- **Direct Messages**: Private 1-on-1 voice conversations
- **Presence**: See who's online in real-time
- **Unread Counts**: Visual badges for new messages
- **Search**: Find channels and conversations
- **Audio Quality**: High-quality voice recording
- **Haptic Feedback**: Vibration on PTT press/release
- **Permissions**: Proper Android/iOS microphone and storage handling

### 🎨 User Interface

- **Sidebar**: Channel and DM list
- **Search Bar**: Quick channel/user search
- **Tabs**: Channels / DMs / Recent
- **Chat Area**: Message history with timestamps
- **PTT Button**: Large, easy-to-press circular button
  - Green when idle
  - Red when recording
  - Scales up when active

### 🔒 Security

- **Authentication**: Supabase auth (already configured)
- **RLS Policies**: Row-level security on all radio tables
- **Storage**: Encrypted audio file storage
- **Privacy**: DMs are truly private

---

## 🐛 Troubleshooting

### "Can't record audio"
- Check microphone permission: Settings → Apps → GSEAT Pro → Permissions → Microphone → Allow
- Try closing and reopening the app

### "No channels visible"
- Check internet connection
- Verify Supabase credentials in app
- Pull down to refresh channel list

### "Voice messages not playing"
- Check storage permission
- Verify audio files uploaded to Supabase storage
- Check internet connection for streaming

### "Can't see Ryan online"
- Both must be in the same channel
- Check presence subscription (green dot indicator)
- Refresh channel by switching to another and back

### "APK won't install"
- Enable "Install from Unknown Sources"
- Check if you have enough storage (app is 99MB)
- Uninstall previous version if exists

---

## 💡 Tips for Best Experience

1. **Headphones**: Use headphones to avoid feedback/echo
2. **Network**: Use WiFi for best audio quality
3. **Battery**: PTT uses minimal battery when idle
4. **Notifications**: Enable notifications for new messages
5. **Recent Chats**: Favorite channels appear in "Recent" tab

---

## 🔗 Technical Details

### Database Tables
- `radio_channels`: Channel metadata
- `radio_messages`: Voice messages and metadata
- `radio_conversations`: DM conversations
- `radio_conversation_participants`: DM membership

### Supabase Storage
- Bucket: `radio-audio`
- Format: M4A audio files
- Access: Authenticated users only

### Real-Time
- Presence tracking via Supabase Realtime
- Message subscription per channel
- Instant delivery on send

---

## 🚀 Success Metrics

After testing, this would be a **HUGE SUCCESS** if:

1. ✅ Both can hear each other clearly
2. ✅ Messages arrive instantly (< 2 seconds)
3. ✅ PTT button feels responsive
4. ✅ Can create and join custom channels
5. ✅ Emergency channel stands out visually
6. ✅ DMs are private and work smoothly
7. ✅ Online presence shows correctly

---

## 📞 Next Steps After Testing

Once you and Ryan confirm Real Rap Radio works:

1. **✅ Schema Already Deployed**
   Migration `20251010000001_populate_radio_channels.sql` is applied to production

2. **Enable Channels for Your Clients**
   ```sql
   -- Enable Real Rap Radio for a client
   UPDATE clients
   SET attributes = COALESCE(attributes, '{}'::jsonb) ||
     '{"realrap_channel": true}'::jsonb
   WHERE name = 'Your Client Name';

   -- Enable GSeat for a client
   UPDATE clients
   SET attributes = COALESCE(attributes, '{}'::jsonb) ||
     '{"gseater_channel": true}'::jsonb
   WHERE name = 'Your Client Name';

   -- Refresh channel visibility
   SELECT refresh_radio_channel_access();
   ```

3. **Invite More Team Members**
   - Share APK with other valets
   - Channels automatically appear based on roster badges
   - Set up emergency broadcast system

4. **Replace Zello**
   - Migrate team from Zello ($800/month) to Real Rap Radio ($100/month)
   - **Savings: $700/month = $8,400/year**

5. **Collect Feedback**
   - Audio quality
   - UI/UX improvements
   - Feature requests
   - Performance issues

6. **Documentation**
   - See `/gseat-pro/REAL_RAP_RADIO_CHANNELS_GUIDE.md` for complete guide
   - Channel management and troubleshooting

---

## 📧 Support

**Questions?** Contact Doug at the usual channels or Ryan at ryan.grover@opendoorvalet.com

**Issues?** Check logs in GSEAT Pro or review `/gseat-pro/REAL_RAP_RADIO_PRODUCTION_ASSESSMENT.md`

---

**Built with ❤️ by the ODV Platform Team**
*Replacing $800/month Zello with our own intelligent PTT solution*
