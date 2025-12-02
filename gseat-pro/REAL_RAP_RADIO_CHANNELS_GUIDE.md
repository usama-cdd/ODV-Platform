# Real Rap Radio & GSeat Channels - Complete Guide

**Last Updated**: October 10, 2025
**Status**: ✅ Production Ready - Attribute-Based Channel System

---

## 🎯 Overview

The ODV Platform features two types of location-based communication channels:
- **📻 Real Rap Radio** - Persistent voice communication for rostered team members
- **🎫 GSeat Channels** - Shift-based team coordination and ticket management

Both systems use **badge-based access control** and **attribute-based channel creation**.

---

## 🏗️ Architecture

### Core Principle
**Channels exist first → Badges determine access**

```
1. Client/Location attributes define which channels exist
2. Badges determine which users can access which channels
3. Smart visibility filters based on client type and assignments
```

### Database Tables
- **`radio_channels`** - All channel definitions (system + location-based)
- **`radio_channel_access`** - Materialized view with visibility logic
- **`badges`** - Valet roster and role permissions (access control)

---

## 📊 Channel Types

### System Channels (Always Available)
| Channel | Type | Access | Description |
|---------|------|--------|-------------|
| 🔊 ODV Central | `general` | Any roster badge | Main team communication |
| 🚨 Emergency | `emergency` | Any roster badge | Emergency communications |
| 🤖 Voice AI | `team` | Any roster badge | AI voice assistant |
| 🛡️ Operations | `management` | Supervisors only | Operations coordination |
| 👥 Supervisors | `management` | Supervisors only | Supervisor coordination |
| 🏗️ Architects | `management` | Architects only | System architects only |

### Location-Based Channels (Attribute-Controlled)

#### 📻 Real Rap Radio Channels
- **Type**: `location`
- **Channel Code**: `realrap-{location_id}`
- **Icon**: 📻 radio
- **Created When**: `realrap_channel: true` in client or location attributes
- **Access**: Roster badge for that client
- **Purpose**: Persistent voice communication for all rostered team members

#### 🎫 GSeat Channels
- **Type**: `gseater`
- **Channel Code**: `gseater-{location_id}`
- **Icon**: 🎫 ticket
- **Created When**: `gseater_channel: true` in client or location attributes
- **Access**: Roster badge for that client
- **Purpose**: Active shift coordination and ticket management

---

## 🔧 Enabling Channels

### Method 1: Enable at Client Level (All Locations Inherit)

```sql
-- Enable Real Rap Radio for a client
UPDATE clients
SET attributes = jsonb_set(
  COALESCE(attributes, '{}'::jsonb),
  '{realrap_channel}',
  'true'::jsonb
)
WHERE name = 'The Capital Grille';

-- Enable GSeat for a client
UPDATE clients
SET attributes = jsonb_set(
  COALESCE(attributes, '{}'::jsonb),
  '{gseater_channel}',
  'true'::jsonb
)
WHERE name = 'The Capital Grille';

-- Enable both at once
UPDATE clients
SET attributes = COALESCE(attributes, '{}'::jsonb) ||
  '{"realrap_channel": true, "gseater_channel": true}'::jsonb
WHERE name = 'The Capital Grille';
```

### Method 2: Enable at Location Level (Specific Location Only)

```sql
-- Enable Real Rap Radio for a specific location
UPDATE locations
SET attributes = jsonb_set(
  COALESCE(attributes, '{}'::jsonb),
  '{realrap_channel}',
  'true'::jsonb
)
WHERE location_name = 'King of Prussia';

-- Enable GSeat for a specific location
UPDATE locations
SET attributes = jsonb_set(
  COALESCE(attributes, '{}'::jsonb),
  '{gseater_channel}',
  'true'::jsonb
)
WHERE location_name = 'King of Prussia';
```

### Attribute Hierarchy
1. **Location attribute** takes priority
2. **Client attribute** is fallback
3. **No attribute** = no channel created

---

## 🔒 Access Control (Badge-Based)

### How It Works

```javascript
// A valet with this roster badge:
{
  valet_id: "valet-123",
  client_id: "capital-grille-uuid",
  is_active: true
}

// Can access:
✅ ODV Central (system channel)
✅ Emergency (system channel)
✅ Voice AI (system channel)
✅ 📻 Real Rap Radio - Capital Grille (location channel)
✅ 🎫 GSeat - Capital Grille (location channel)

// Cannot access:
❌ Operations (requires supervisor role)
❌ Channels for other clients
```

### Badge Types

#### 1. Roster Badge (Client Access)
```json
{
  "valet_id": "uuid",
  "client_id": "uuid",
  "is_active": true,
  "metadata": {
    "badge_type": "roster",
    "position": "Captain"
  }
}
```
**Grants**: Access to location channels for that client

#### 2. Role Badge (Platform Permissions)
```json
{
  "valet_id": "uuid",
  "client_id": null,
  "permissions": {
    "role": "supervisor",
    "is_admin": true
  }
}
```
**Grants**: Access to management channels, bypasses restrictions

---

## 👁️ Smart Visibility

### Client Type Filtering

Channels are created for all active clients/locations with the attribute enabled, but **visibility** is filtered by client type:

| Client Type | Visibility Rule |
|-------------|----------------|
| `standard` (accounts) | ✅ Always visible |
| `event` | ✅ Only visible with assignments within ±72 hours |
| `venue` | ✅ Only visible with assignments within ±72 hours |
| `consortium` | ✅ Always visible |
| `system` | ✅ Always visible |

### Assignment-Based Visibility (Events)

For event clients, channels only appear when there are active or upcoming assignments:

```sql
-- Event channel is visible if:
SELECT EXISTS (
  SELECT 1 FROM assignments
  WHERE client_id = 'event-client-uuid'
    AND date BETWEEN (CURRENT_DATE - INTERVAL '72 hours')
                 AND (CURRENT_DATE + INTERVAL '72 hours')
    AND status IN ('published', 'accepted', 'approved', 'checked_in', 'completed')
);
```

**Example**: Wedding on Saturday → GSeat channel appears Thursday-Monday

---

## 🔍 Querying Channels

### Get All Channels for a User

```sql
SELECT * FROM user_radio_channels
WHERE user_id = 'valet-uuid'
ORDER BY priority DESC, channel_name;
```

### Check User Access to Specific Channel

```sql
SELECT user_has_channel_access(
  'valet-uuid',
  'channel-uuid'
) AS has_access;
```

### List All Active Channels

```sql
SELECT
  name,
  type,
  channel_code,
  client_name,
  is_visible,
  priority
FROM radio_channel_access
WHERE is_visible = true
ORDER BY priority DESC, name;
```

### Channels by Type

```sql
-- System channels
SELECT * FROM radio_channels WHERE client_id IS NULL;

-- Real Rap Radio channels
SELECT * FROM radio_channels WHERE channel_code LIKE 'realrap-%';

-- GSeat channels
SELECT * FROM radio_channels WHERE channel_code LIKE 'gseater-%';
```

---

## 🔄 Maintenance

### Refresh Channel Visibility

After assignment changes or attribute updates, refresh the materialized view:

```sql
SELECT refresh_radio_channel_access();
```

**Recommended**: Run hourly via cron or pg_cron

### Schedule Automatic Refresh

```sql
-- Using pg_cron (if available)
SELECT cron.schedule(
  'refresh-radio-channels',
  '0 * * * *',  -- Every hour
  $$SELECT refresh_radio_channel_access();$$
);
```

### Update Existing Channels

The migration uses `ON CONFLICT` to update existing channels:

```sql
-- Re-run the migration or manually update
UPDATE radio_channels
SET
  name = 'Updated Name',
  updated_at = NOW()
WHERE channel_code = 'realrap-location-uuid';
```

---

## 📊 Monitoring

### Channel Statistics

```sql
-- Count channels by type
SELECT
  type,
  COUNT(*) as channel_count,
  COUNT(*) FILTER (WHERE is_active = true) as active_count
FROM radio_channels
GROUP BY type
ORDER BY channel_count DESC;
```

### User Access Summary

```sql
-- How many channels each user can access
SELECT
  user_id,
  COUNT(*) as accessible_channels,
  array_agg(channel_name) as channel_list
FROM user_radio_channels
GROUP BY user_id
ORDER BY accessible_channels DESC;
```

### Attribute Audit

```sql
-- Which clients have channels enabled
SELECT
  name,
  type as client_type,
  attributes->>'realrap_channel' as has_realrap,
  attributes->>'gseater_channel' as has_gseater,
  status
FROM clients
WHERE attributes->>'realrap_channel' = 'true'
   OR attributes->>'gseater_channel' = 'true'
ORDER BY name;
```

---

## 🚀 Production Deployment

### 1. Apply Migration

```bash
# Migration already applied
# File: /gseat-pro/supabase/migrations/20251010000001_populate_radio_channels.sql
```

### 2. Enable Channels for Clients

```sql
-- Example: Enable both for a restaurant
UPDATE clients
SET attributes = COALESCE(attributes, '{}'::jsonb) ||
  '{"realrap_channel": true, "gseater_channel": true}'::jsonb
WHERE name = 'Your Restaurant Name';

-- Refresh visibility
SELECT refresh_radio_channel_access();
```

### 3. Verify Access

```sql
-- Check a specific valet's accessible channels
SELECT * FROM user_radio_channels WHERE user_id = 'valet-uuid';
```

---

## 🎨 Client Integration

### React/React Native

```javascript
import { supabase } from './supabase';

// Get user's accessible channels
const getMyChannels = async (userId) => {
  const { data, error } = await supabase
    .from('user_radio_channels')
    .select('*')
    .eq('user_id', userId)
    .order('priority', { ascending: false });

  return data;
};

// Subscribe to channel messages
const subscribeToChannel = (channelId, onMessage) => {
  return supabase
    .channel(`radio:${channelId}`)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'radio_messages',
      filter: `channel_id=eq.${channelId}`
    }, onMessage)
    .subscribe();
};
```

---

## 🐛 Troubleshooting

### Channel Not Appearing

1. **Check attribute is set**:
   ```sql
   SELECT name, attributes FROM clients WHERE name = 'Client Name';
   ```

2. **Check client type and visibility**:
   ```sql
   SELECT * FROM radio_channel_access WHERE client_name = 'Client Name';
   ```

3. **Check user has roster badge**:
   ```sql
   SELECT * FROM badges WHERE valet_id = 'user-uuid' AND client_id = 'client-uuid';
   ```

4. **Refresh materialized view**:
   ```sql
   SELECT refresh_radio_channel_access();
   ```

### Event Channel Disappeared

Event channels only show when there are assignments within ±72 hours. Check:

```sql
SELECT
  date,
  status
FROM assignments
WHERE client_id = 'event-client-uuid'
  AND date BETWEEN (CURRENT_DATE - INTERVAL '72 hours')
               AND (CURRENT_DATE + INTERVAL '72 hours');
```

---

## 📚 Related Documentation

- **Badge System**: `/odv-truest/src/lots/badges/README.md`
- **Roster Architecture**: `/docs/ROSTER_BADGE_ARCHITECTURE.md`
- **Real Rap Radio Implementation**: `/docs/REAL_RAP_RADIO_IMPLEMENTATION.md`

---

## ✅ Quick Reference

### Enable Channels
```sql
-- Real Rap Radio
UPDATE clients SET attributes = attributes || '{"realrap_channel": true}' WHERE name = 'X';

-- GSeat
UPDATE clients SET attributes = attributes || '{"gseater_channel": true}' WHERE name = 'X';

-- Both
UPDATE clients SET attributes = attributes || '{"realrap_channel": true, "gseater_channel": true}' WHERE name = 'X';
```

### Check Access
```sql
-- My channels
SELECT * FROM user_radio_channels WHERE user_id = 'me';

-- Specific access check
SELECT user_has_channel_access('user-id', 'channel-id');
```

### Refresh
```sql
SELECT refresh_radio_channel_access();
```

---

**Status**: ✅ Production Ready
**Last Migration**: `20251010000001_populate_radio_channels.sql`
**Contact**: Platform Team

*Channel system uses badge-based access control for secure, scalable team communication*
