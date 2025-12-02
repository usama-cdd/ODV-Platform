# 🔧 TROUBLESHOOTING: "Failed to Send Message"

**Complete debugging guide for message sending errors**

---

## 🎯 QUICK FIX CHECKLIST

Ye steps順序 mein check karo:

- [ ] **Step 1:** Migration run kiya?
- [ ] **Step 2:** User logged in hai?
- [ ] **Step 3:** Channel/Conversation selected hai?
- [ ] **Step 4:** Internet connection hai?
- [ ] **Step 5:** Microphone permission granted?

---

## 🔍 ISSUE #1: DATABASE TABLES NAHI BANE

### **Problem:**
```
Error: relation "public.radio_messages" does not exist
```

### **Root Cause:**
Migration file run nahi hui, tables create nahi hue

### **Solution:**

#### **Option A: Run Deployment Script** (Recommended)
```bash
cd /Users/macbook/Documents/Carpediem/odv-platform
./deploy-walkie-talkie.sh
```

#### **Option B: Manual Migration**
```bash
cd /Users/macbook/Documents/Carpediem/odv-platform
supabase db push
```

#### **Option C: Direct SQL**
```bash
# Supabase dashboard mein jao
# SQL Editor open karo
# Ye file ka content paste karo:
supabase/migrations/20251026_create_radio_system.sql

# Run karo
```

### **Verify Tables Created:**
```sql
-- Supabase SQL Editor mein ye run karo
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name LIKE 'radio_%';

-- Expected Result:
-- radio_channels
-- radio_conversation_participants
-- radio_conversations
-- radio_messages ✅ (ye hona chahiye)
-- radio_transmission_events
```

---

## 🔍 ISSUE #2: USER NOT AUTHENTICATED

### **Problem:**
```
Error: sender_id cannot be null
Error: insert or update on table "radio_messages" violates foreign key constraint
```

### **Root Cause:**
User logged in nahi hai ya user object null hai

### **Debug Steps:**

```bash
# Check logs
adb logcat | grep "user\|auth\|login"
```

### **Check in Code:**
Add this debugging to RealRapRadioScreen.js:

```javascript
// Add at line 104 (in useEffect)
useEffect(() => {
    loadUserData();
    
    // ADD THIS DEBUG
    console.log('🔍 DEBUG - User check:', {
        hasUser: !!user,
        userId: user?.id,
        userEmail: user?.email
    });
    
    loadChannels();
    // ... rest of code
}, []);

// Also add in sendTextMessage function (line 1054)
const sendTextMessage = async () => {
    // ADD THIS DEBUG
    console.log('🔍 DEBUG - Sending message:', {
        hasUser: !!user,
        userId: user?.id,
        textMessage: textMessage.trim(),
        currentChannel: currentChannel?.id,
        currentConversation: currentConversation?.id
    });
    
    if (!textMessage.trim() || !user) {
        console.error('❌ Cannot send: No user or no message');
        Alert.alert('Error', 'Please login first');
        return;
    }
    // ... rest of code
};
```

### **Solution:**

#### **Check AsyncStorage:**
```bash
# Debug console mein
adb logcat | grep "AsyncStorage\|user"
```

#### **Force Re-login:**
```javascript
// In app, logout and login again
// Settings → Logout → Login again
```

#### **Check Auth Service:**
```bash
# Check if user is authenticated
adb logcat | grep "UnifiedAuthService\|Supabase auth"
```

---

## 🔍 ISSUE #3: RLS (ROW LEVEL SECURITY) BLOCKING

### **Problem:**
```
Error: new row violates row-level security policy for table "radio_messages"
```

### **Root Cause:**
RLS policies preventing user from inserting

### **Debug:**

```sql
-- Check if RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename = 'radio_messages';

-- Expected: rowsecurity = true

-- Check policies
SELECT * FROM pg_policies 
WHERE tablename = 'radio_messages';
```

### **Solution:**

#### **Option A: Fix Policies** (Recommended)
```sql
-- Drop existing policies
DROP POLICY IF EXISTS "Users can send messages" ON public.radio_messages;

-- Re-create with correct policy
CREATE POLICY "Users can send messages" ON public.radio_messages
    FOR INSERT 
    WITH CHECK (auth.uid() = sender_id);

-- Verify
SELECT * FROM pg_policies WHERE tablename = 'radio_messages';
```

#### **Option B: Temporarily Disable RLS** (Testing Only)
```sql
-- ⚠️ WARNING: Only for testing! Not for production!
ALTER TABLE public.radio_messages DISABLE ROW LEVEL SECURITY;

-- Test sending message

-- Re-enable after testing
ALTER TABLE public.radio_messages ENABLE ROW LEVEL SECURITY;
```

---

## 🔍 ISSUE #4: NO CHANNEL/CONVERSATION SELECTED

### **Problem:**
```
Alert: 'Error', 'No channel or conversation selected'
```

### **Root Cause:**
User trying to send message without joining channel

### **Debug:**
```javascript
// Add this in sendTextMessage (line 1054)
const sendTextMessage = async () => {
    // ADD THIS DEBUG
    console.log('🔍 Channel/Conversation check:', {
        hasChannel: !!currentChannel,
        channelId: currentChannel?.id,
        channelName: currentChannel?.name,
        hasConversation: !!currentConversation,
        conversationId: currentConversation?.id
    });
    
    if (!currentChannel && !currentConversation) {
        console.error('❌ No channel or conversation selected');
        Alert.alert('Error', 'Please select a channel first');
        return;
    }
    // ... rest
};
```

### **Solution:**

#### **Method 1: Join Channel First**
```
1. Open app
2. Go to "Channels" tab
3. Select a channel (e.g., "Council")
4. Wait for it to load
5. Go to "Radio" tab
6. Now try sending message
```

#### **Method 2: Auto-select Default Channel**
Add this to RealRapRadioScreen.js:

```javascript
// Add in useEffect after loadChannels (line 89)
useEffect(() => {
    loadUserData();
    loadChannels().then(() => {
        // ADD THIS: Auto-join default channel if none selected
        if (!currentChannel && !currentConversation && channels.length > 0) {
            console.log('📻 Auto-joining default channel');
            const defaultChannel = channels.find(ch => ch.channelKey === 'council') || channels[0];
            joinChannel(defaultChannel);
        }
    });
    // ... rest
}, []);
```

---

## 🔍 ISSUE #5: AUDIO UPLOAD FAILING

### **Problem:**
```
Error: Failed to upload audio file
Error: Storage bucket not found
```

### **Root Cause:**
Storage bucket nahi bana ya permissions missing

### **Debug:**

```sql
-- Check storage bucket
SELECT * FROM storage.buckets WHERE id = 'audio-recordings';

-- Should return:
-- id: audio-recordings
-- name: audio-recordings
-- public: true
```

### **Solution:**

#### **Create Storage Bucket:**
```sql
-- Run in Supabase SQL Editor
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'audio-recordings',
    'audio-recordings',
    true,
    10485760, -- 10MB
    ARRAY['audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/webm', 'audio/ogg']
)
ON CONFLICT (id) DO UPDATE 
SET public = true;

-- Add storage policies
CREATE POLICY "Users can upload audio" ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'audio-recordings' AND
        auth.uid() IS NOT NULL
    );

CREATE POLICY "Anyone can view audio" ON storage.objects
    FOR SELECT USING (bucket_id = 'audio-recordings');
```

### **Verify Upload:**
```bash
# Check logs
adb logcat | grep "uploadAudioFile\|storage\|bucket"
```

---

## 🔍 ISSUE #6: SUPABASE CONNECTION ISSUE

### **Problem:**
```
Error: fetch failed
Error: Network request failed
```

### **Root Cause:**
Supabase credentials wrong ya internet nahi

### **Debug:**

```bash
# Check Supabase config
cat gseat-pro/utils/supabase.js

# Expected:
# export const supabase = createClient(
#   'https://your-project.supabase.co',
#   'your-anon-key'
# )
```

### **Solution:**

#### **Check Credentials:**
```javascript
// In gseat-pro/utils/supabase.js
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'YOUR_SUPABASE_URL'  // ⚠️ Check this
const supabaseAnonKey = 'YOUR_ANON_KEY'   // ⚠️ Check this

console.log('🔍 Supabase config:', {
    url: supabaseUrl,
    keyLength: supabaseAnonKey?.length
});

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
```

#### **Test Connection:**
```javascript
// Add to RealRapRadioScreen.js in useEffect
useEffect(() => {
    // TEST SUPABASE CONNECTION
    supabase
        .from('radio_channels')
        .select('count')
        .then(({ data, error }) => {
            if (error) {
                console.error('❌ Supabase connection failed:', error);
                Alert.alert('Connection Error', 'Cannot connect to Supabase');
            } else {
                console.log('✅ Supabase connected successfully');
            }
        });
    
    // ... rest
}, []);
```

---

## 🔍 ISSUE #7: MICROPHONE PERMISSION DENIED

### **Problem:**
```
Error: Microphone permission denied
Failed to start recording
```

### **Root Cause:**
Android/iOS microphone permission not granted

### **Debug:**
```bash
# Check permissions
adb logcat | grep "permission\|RECORD_AUDIO"
```

### **Solution:**

#### **Grant Permission Manually:**
```bash
# Android
adb shell pm grant gseat.pro android.permission.RECORD_AUDIO

# Verify
adb shell dumpsys package gseat.pro | grep permission
```

#### **Check in Code:**
```javascript
// Add in RealRapRadioScreen.js
import { PermissionsAndroid } from 'react-native';

useEffect(() => {
    // CHECK PERMISSIONS
    checkPermissions();
}, []);

const checkPermissions = async () => {
    if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
        );
        
        console.log('🎤 Microphone permission:', granted ? '✅' : '❌');
        
        if (!granted) {
            const result = await PermissionsAndroid.request(
                PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
            );
            console.log('🎤 Permission request result:', result);
        }
    }
};
```

---

## 📊 COMPLETE DEBUG LOG SCRIPT

Save this as `debug-message-send.sh`:

```bash
#!/bin/bash

echo "🔍 =========================================="
echo "🔍 DEBUG: Message Sending Issue"
echo "🔍 =========================================="
echo ""

# 1. Check if app is running
echo "1️⃣ Checking if app is running..."
adb shell "ps -A | grep gseat.pro"
echo ""

# 2. Check Supabase connection
echo "2️⃣ Checking Supabase logs..."
adb logcat -d | grep -i "supabase" | tail -20
echo ""

# 3. Check authentication
echo "3️⃣ Checking user authentication..."
adb logcat -d | grep -i "user.*id\|auth.*uid" | tail -10
echo ""

# 4. Check message sending
echo "4️⃣ Checking message send attempts..."
adb logcat -d | grep -i "sendTextMessage\|sendVoiceMessage\|radio_messages" | tail -20
echo ""

# 5. Check errors
echo "5️⃣ Recent errors..."
adb logcat -d | grep -E "ERROR|error|Error" | grep -i "message\|radio\|audio" | tail -20
echo ""

# 6. Check permissions
echo "6️⃣ Checking permissions..."
adb shell dumpsys package gseat.pro | grep -i "permission"
echo ""

echo "✅ Debug log complete!"
echo ""
echo "Next steps:"
echo "  1. Review errors above"
echo "  2. Check if user is logged in"
echo "  3. Verify Supabase connection"
echo "  4. Ensure channel is selected"
```

Run it:
```bash
chmod +x debug-message-send.sh
./debug-message-send.sh
```

---

## 🎯 STEP-BY-STEP DIAGNOSTIC

Follow these steps in order:

### **Step 1: Basic Checks** ✅
```bash
# Is app running?
adb devices

# Is Supabase reachable?
ping your-project.supabase.co

# Is internet working?
adb shell ping -c 3 8.8.8.8
```

### **Step 2: Check Migration** ✅
```bash
# Run migration
cd /Users/macbook/Documents/Carpediem/odv-platform
./deploy-walkie-talkie.sh

# Or manual
supabase db push
```

### **Step 3: Verify Tables** ✅
```sql
-- In Supabase dashboard
SELECT * FROM radio_messages LIMIT 1;

-- If error "table does not exist" → Run migration!
```

### **Step 4: Test Insert** ✅
```sql
-- Try manual insert
INSERT INTO radio_messages (
    sender_id,
    type,
    content,
    channel_id
) VALUES (
    (SELECT id FROM auth.users LIMIT 1),
    'text',
    'test message',
    'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
);

-- If error → Check RLS policies
```

### **Step 5: Check RLS** ✅
```sql
-- Show policies
SELECT * FROM pg_policies 
WHERE tablename = 'radio_messages';

-- Should have:
-- "Users can send messages" (INSERT policy)
```

### **Step 6: Check Logs** ✅
```bash
# Live logs
adb logcat | grep -E "message|radio|audio|error"

# Look for specific error message
```

---

## 💡 COMMON ERROR MESSAGES & FIXES

| Error Message | Cause | Fix |
|--------------|-------|-----|
| `relation "radio_messages" does not exist` | Migration not run | Run `supabase db push` |
| `sender_id cannot be null` | User not logged in | Re-login to app |
| `violates row-level security policy` | RLS blocking | Fix RLS policies |
| `No channel or conversation selected` | Channel not joined | Join channel first |
| `Failed to upload audio` | Storage bucket missing | Create storage bucket |
| `Network request failed` | Internet issue | Check connection |
| `Microphone permission denied` | Permission not granted | Grant permission |

---

## 🚀 QUICK FIX COMMAND

Agar sab kuch reset karke fresh start karna hai:

```bash
#!/bin/bash
# reset-and-fix.sh

echo "🔄 Resetting Walkie-Talkie system..."

# 1. Run migration
cd /Users/macbook/Documents/Carpediem/odv-platform
supabase db push

# 2. Grant permissions
adb shell pm grant gseat.pro android.permission.RECORD_AUDIO

# 3. Restart app
adb shell am force-stop gseat.pro
adb shell am start -n gseat.pro/.MainActivity

# 4. Check logs
echo "📊 Watching logs..."
adb logcat | grep -E "RealRap|radio|message"
```

---

## ✅ SUCCESS CHECKLIST

Message successfully send hone ke liye ye sab hona chahiye:

- [x] Migration run ho gai ✅
- [x] `radio_messages` table exists ✅
- [x] User logged in hai ✅
- [x] Channel selected hai ✅
- [x] Internet connection working ✅
- [x] Microphone permission granted ✅
- [x] RLS policies correct hain ✅
- [x] Storage bucket exists ✅

---

## 📞 STILL NOT WORKING?

Agar abhi bhi nahi chal raha:

1. **Share Debug Logs:**
```bash
./debug-message-send.sh > debug-output.txt
# Send this file for analysis
```

2. **Check Supabase Dashboard:**
   - Go to Supabase → Logs
   - Filter by "radio_messages"
   - See what error is showing

3. **Complete Reset:**
```bash
# Nuclear option - complete clean slate
supabase db reset
supabase db push
adb uninstall gseat.pro
# Rebuild and install app
```

---

**Common fix:** 90% cases mein ye kaam kar jayega:
```bash
./deploy-walkie-talkie.sh
```

Bas ye script run karo aur test karo! 🚀


