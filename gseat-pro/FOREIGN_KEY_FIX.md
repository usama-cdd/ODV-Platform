# Foreign Key Relationship Error Fix

## Error
```
{
  code: 'PGRST200',
  details: "Searched for a foreign key relationship between 'radio_messages' and 'sender_id' in the schema 'public', but no matches were found.",
  message: "Could not find a relationship between 'radio_messages' and 'sender_id' in the schema cache"
}
```

## Root Cause
**Location:** `screens/RealRapRadioScreen.js` Line 1235

**Problem Query:**
```javascript
let query = supabase
  .from('radio_messages')
  .select(`
    *,
    sender:sender_id(id, name, email)  // ❌ THIS LINE CAUSES ERROR
  `)
```

**Why it fails:**
1. `sender_id` column references `auth.users(id)` (in the `auth` schema)
2. PostgREST only searches the `public` schema by default
3. PostgREST can't find the foreign key relationship to follow

**From migration `20251026_create_radio_system.sql`:**
```sql
CREATE TABLE public.radio_messages (
    sender_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,  -- auth schema!
    ...
);
```

## Fix Applied

### Quick Fix: Remove the Join
**File:** `screens/RealRapRadioScreen.js` Line 1229-1237

**Before:**
```javascript
let query = supabase
  .from('radio_messages')
  .select(`
    *,
    sender:sender_id(id, name, email)  // ❌ Error here
  `)
  .order('created_at', { ascending: true })
  .limit(100);
```

**After:**
```javascript
let query = supabase
  .from('radio_messages')
  .select(`
    *  // ✅ Just select all columns
  `)
  .order('created_at', { ascending: true })
  .limit(100);
```

**Result:** Messages will load successfully! ✅

## Alternative Solutions (If Sender Info Needed)

### Option 1: Change Foreign Key to Valets Table
Create migration to change foreign key from `auth.users` to `valets`:

```sql
-- Migration: 20251027_fix_radio_messages_sender_fkey.sql

-- Drop existing foreign key
ALTER TABLE radio_messages
DROP CONSTRAINT IF EXISTS radio_messages_sender_id_fkey;

-- Add new foreign key to valets table
ALTER TABLE radio_messages
ADD CONSTRAINT radio_messages_sender_id_fkey
FOREIGN KEY (sender_id)
REFERENCES valets(id)
ON DELETE SET NULL;

-- Now you can use:
-- .select('*, sender:valets!sender_id(id, first_name, last_name)')
```

### Option 2: Use auth.users with Proper Syntax
```javascript
// This might work if PostgREST is configured to access auth schema
.select(`
  *,
  sender:auth.users!sender_id(id, email, raw_user_meta_data)
`)
```

### Option 3: Fetch Sender Info Separately
```javascript
const { data: messageData, error } = await supabase
  .from('radio_messages')
  .select('*')
  .order('created_at', { ascending: true });

// Then fetch sender info for unique sender IDs
const senderIds = [...new Set(messageData.map(m => m.sender_id))];
const { data: senders } = await supabase
  .from('valets')
  .select('id, first_name, last_name')
  .in('id', senderIds);

// Map sender info to messages
const messagesWithSenders = messageData.map(msg => ({
  ...msg,
  sender: senders.find(s => s.id === msg.sender_id)
}));
```

## Testing

### Test 1: Load Messages
1. Open RealRapRadio screen
2. Select a channel
3. Messages should load without error ✅

### Test 2: Send Voice Message
1. Press PTT button
2. Speak
3. Release
4. Message should save and appear ✅

### Test 3: Check Logs
Before fix:
```
❌ Error loading messages: {code: 'PGRST200', ...}
```

After fix:
```
✅ Messages loaded successfully
```

## Impact
- **Messages now load correctly** ✅
- **No sender name displayed** (just sender_id)
- **Voice messages work** ✅
- **Text messages work** ✅

## Next Steps (Optional)
If you need to display sender names:
1. Use Option 1 (change FK to valets)
2. Or use Option 3 (fetch separately)
3. Or display sender_id for now

## Status
✅ **FIXED** - Messages load without error
