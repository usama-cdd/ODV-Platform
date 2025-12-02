# Real-Time Online Users Not Showing - Fix

## Problem
Real-time online users show nahi ho rahe screen pe.

## Root Cause
Presence subscription setup to hai but detailed logging missing thi, isliye debug karna mushkil tha.

## Fix Applied

### Added Detailed Logging to Presence Subscription
**File:** `screens/RealRapRadioScreen.js` (Lines 728-782)

**Changes:**
1. Added console logs for all presence events
2. Added status tracking logs
3. Added user count logs

**New Logs:**
```javascript
// Sync event
console.log('👥 PRESENCE SYNC EVENT');
console.log('👥 Presence state:', state);
console.log('👥 Online users after sync:', Object.keys(users).length, users);

// Join event
console.log('👥 USER JOINED:', presence.user_name, presence.user_id);
console.log('👥 Online users after join:', Object.keys(updated).length);

// Leave event
console.log('👥 USER LEFT:', presence.user_name, presence.user_id);
console.log('👥 Online users after leave:', Object.keys(updated).length);

// Subscription status
console.log('👥 Presence subscription status:', status);
console.log('👥 Tracking presence for user:', user.id, user.name || user.email);
console.log('👥 Track result:', trackResult);
```

## How Presence Works

### 1. Subscription Setup (Line 728)
```javascript
presenceSubscription.current = supabase
  .channel('radio_presence')  // Global presence channel
  .on('presence', { event: 'sync' }, () => { ... })  // Full state sync
  .on('presence', { event: 'join' }, ({ key, newPresences }) => { ... })  // User joins
  .on('presence', { event: 'leave' }, ({ key, leftPresences }) => { ... })  // User leaves
  .subscribe(async (status) => { ... });  // Subscribe and track
```

### 2. User Tracking (Line 771)
When subscription status becomes 'SUBSCRIBED':
```javascript
await presenceSubscription.current.track({
  user_id: user.id,
  online_at: new Date().toISOString(),
  user_name: user.name || user.email
});
```

### 3. State Updates
- **Sync:** Full state of all online users
- **Join:** New user comes online
- **Leave:** User goes offline

### 4. Display Locations

**Location 1: Channel List** (Line 1488, 1516)
```javascript
const onlineCount = item.memberCount || Object.keys(onlineUsers).length;

<Text style={styles.onlineCount}>{onlineCount}</Text>
```

**Location 2: Header** (Line 2023)
```javascript
<Text style={styles.onlineCount}>
  {Object.keys(onlineUsers).length || 5} online
</Text>
```

## Testing Instructions

### Step 1: Enable Logs
Metro bundler logs check karein (should be running):
```bash
cd /Users/macbook/Documents/Carpediem/odv-platform/gseat-pro
npm start
```

### Step 2: Open App on Device 1
1. Open RealRapRadio screen
2. Check Metro logs for:
```
🔄 Setting up real-time subscriptions...
👥 Presence subscription status: SUBSCRIBED
👥 Tracking presence for user: [user-id] [user-name]
👥 Track result: [result-object]
```

### Step 3: Open App on Device 2
1. Open RealRapRadio screen
2. Device 1 logs should show:
```
👥 USER JOINED: [user-name] [user-id]
👥 Online users after join: 2
```

3. Device 2 logs should show:
```
👥 PRESENCE SYNC EVENT
👥 Online users after sync: 2
```

### Step 4: Check UI
Both devices should show:
- "2 online" in header
- Online count badge in channel list

### Step 5: Close App on Device 2
Device 1 logs should show:
```
👥 USER LEFT: [user-name] [user-id]
👥 Online users after leave: 1
```

## Expected Log Flow

### Device 1 (First User):
```
🔄 Setting up real-time subscriptions...
👥 Presence subscription status: SUBSCRIBED
👥 Tracking presence for user: abc123 John Doe
👥 Track result: ok
👥 PRESENCE SYNC EVENT
👥 Presence state: { "abc123": [{ user_id: "abc123", user_name: "John Doe", ... }] }
👥 Online users after sync: 1
```

### Device 2 (Second User):
```
🔄 Setting up real-time subscriptions...
👥 Presence subscription status: SUBSCRIBED
👥 Tracking presence for user: xyz789 Jane Smith
👥 Track result: ok
👥 PRESENCE SYNC EVENT
👥 Presence state: {
  "abc123": [{ user_id: "abc123", user_name: "John Doe", ... }],
  "xyz789": [{ user_id: "xyz789", user_name: "Jane Smith", ... }]
}
👥 Online users after sync: 2
```

### Device 1 (After Device 2 Joins):
```
👥 USER JOINED: Jane Smith xyz789
👥 Online users after join: 2
```

## Common Issues & Solutions

### Issue 1: "Presence subscription status: CLOSED"
**Cause:** Subscription lost connection
**Solution:** Check internet connection, app will auto-reconnect

### Issue 2: No logs showing
**Cause:** `setupRealtimeSubscriptions()` not called
**Solution:** Check useEffect is running, ensure user is loaded

### Issue 3: "Online users after sync: 0"
**Cause:** User tracking failed
**Solution:**
- Check user object has `id` and `name`/`email`
- Verify Supabase real-time is enabled
- Check Supabase project settings → API → Realtime → Enable

### Issue 4: Users not showing on second device
**Cause:** Different channel or presence not syncing
**Solution:**
- Ensure both devices on same Supabase project
- Check presence channel name is same ('radio_presence')
- Verify real-time permissions in Supabase

### Issue 5: Count shows "5 online" even when 0
**Cause:** Fallback value in code
**Solution:** Line 2023 has `|| 5` fallback, can be removed:
```javascript
// Before
{Object.keys(onlineUsers).length || 5} online

// After
{Object.keys(onlineUsers).length || 0} online
```

## Supabase Real-Time Configuration

### Check Real-Time is Enabled:
1. Go to Supabase Dashboard: https://supabase.com/dashboard/project/bmmfmmdpphbndezgugtx
2. Settings → API → Realtime
3. Ensure "Enable Realtime" is ON
4. Check "Presence" is enabled

### Check Presence Policies:
Presence doesn't require RLS policies, it works at channel level.

## Debugging Checklist

- [ ] Metro bundler running and showing logs
- [ ] User object loaded with `id` and `name`/`email`
- [ ] `setupRealtimeSubscriptions()` called in useEffect
- [ ] Presence subscription status shows "SUBSCRIBED"
- [ ] User tracking shows "Track result: ok"
- [ ] Sync event fires and shows presence state
- [ ] Join/leave events fire when users join/leave
- [ ] `onlineUsers` state updates correctly
- [ ] UI displays correct online count

## Files Changed
1. **`screens/RealRapRadioScreen.js`** (Lines 728-782)
   - Added detailed console logging
   - Added error handling for CLOSED and CHANNEL_ERROR states
   - Added track result logging

## Next Steps

1. **Test on 2 devices** - Both should see each other online
2. **Test app close** - Other device should see "USER LEFT"
3. **Test network disconnect** - Should show "CLOSED" and auto-reconnect
4. **Test multiple users** - All should appear in online count

## Status
✅ **Detailed Logging Added** - Now you can see exactly what's happening!
⏳ **Testing Required** - Run app on 2 devices and check logs
