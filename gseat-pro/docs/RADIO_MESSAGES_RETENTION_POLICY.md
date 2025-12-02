# Radio Messages Retention Policy

## Overview
Real Rap Radio voice messages are automatically deleted after **30 days** to manage storage costs and maintain performance. Important messages can be pinned to exempt them from automatic deletion.

## Retention Details

### Standard Messages
- **Retention Period**: 30 days from `created_at` timestamp
- **Cleanup Schedule**: Daily at 3:00 AM UTC
- **What Gets Deleted**:
  - Message records in `radio_messages` table
  - Audio files in Supabase Storage (`audio-files` bucket)

### Pinned Messages
- **Retention**: Indefinite (never deleted)
- **Use Cases**:
  - Training material
  - Important announcements
  - Reference instructions
  - Compliance documentation

## Database Schema

### New Column: `is_pinned`
```sql
ALTER TABLE radio_messages
  ADD COLUMN is_pinned BOOLEAN DEFAULT FALSE;
```

**Default**: `FALSE` (message will be deleted after 30 days)
**Set to `TRUE`**: Message is exempt from cleanup

## Cleanup Process

### Edge Function: `cleanup-radio-messages`
**Location**: `/supabase/functions/cleanup-radio-messages/index.ts`

**What it does**:
1. Finds messages older than 30 days where `is_pinned = FALSE`
2. Deletes audio files from Supabase Storage
3. Deletes message records from database
4. Returns cleanup statistics

**Scheduled via**: `pg_cron` job running daily at 3 AM UTC

### Manual Cleanup
You can manually trigger cleanup via Supabase dashboard or CLI:
```bash
# Deploy the function
npx supabase functions deploy cleanup-radio-messages

# Test it manually
curl -X POST https://your-project.supabase.co/functions/v1/cleanup-radio-messages \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json"
```

## Usage Examples

### Pin an Important Message
```javascript
// In your app code
await supabase
  .from('radio_messages')
  .update({ is_pinned: true })
  .eq('id', messageId);
```

### Unpin a Message
```javascript
await supabase
  .from('radio_messages')
  .update({ is_pinned: false })
  .eq('id', messageId);
```

### Query Pinned Messages
```javascript
const { data } = await supabase
  .from('radio_messages')
  .select('*')
  .eq('is_pinned', true)
  .order('created_at', { ascending: false });
```

## Monitoring

### Check What Will Be Deleted
```sql
-- Preview messages that will be deleted on next cleanup
SELECT
  id,
  sender_id,
  created_at,
  content,
  audio_url
FROM radio_messages
WHERE created_at < NOW() - INTERVAL '30 days'
  AND is_pinned = FALSE
ORDER BY created_at ASC;
```

### Count Messages by Age
```sql
SELECT
  CASE
    WHEN created_at > NOW() - INTERVAL '7 days' THEN '0-7 days'
    WHEN created_at > NOW() - INTERVAL '14 days' THEN '7-14 days'
    WHEN created_at > NOW() - INTERVAL '30 days' THEN '14-30 days'
    ELSE '30+ days'
  END as age_bracket,
  COUNT(*) as message_count,
  SUM(CASE WHEN is_pinned THEN 1 ELSE 0 END) as pinned_count
FROM radio_messages
GROUP BY age_bracket
ORDER BY age_bracket;
```

### Storage Usage
```sql
-- Estimate storage size
SELECT
  COUNT(*) as total_messages,
  COUNT(CASE WHEN audio_url IS NOT NULL THEN 1 END) as messages_with_audio,
  pg_size_pretty(pg_total_relation_size('radio_messages')) as table_size
FROM radio_messages;
```

## Adjusting Retention Period

To change from 30 days to a different period:

1. **Update Edge Function**:
   Edit `/supabase/functions/cleanup-radio-messages/index.ts`
   ```typescript
   const RETENTION_DAYS = 30; // Change this value
   ```

2. **Redeploy Function**:
   ```bash
   npx supabase functions deploy cleanup-radio-messages
   ```

3. **Update Documentation**: Update this file with new retention period

## Troubleshooting

### Cleanup Not Running
```sql
-- Check if cron job is scheduled
SELECT * FROM cron.job WHERE jobname = 'cleanup-radio-messages';

-- Check recent cron job runs
SELECT * FROM cron.job_run_details
WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'cleanup-radio-messages')
ORDER BY start_time DESC
LIMIT 10;
```

### Disable Automatic Cleanup
```sql
-- Unschedule the cron job
SELECT cron.unschedule('cleanup-radio-messages');
```

### Re-enable Automatic Cleanup
```sql
-- Re-schedule the cron job
SELECT cron.schedule(
  'cleanup-radio-messages',
  '0 3 * * *',
  $$ /* SQL from migration */ $$
);
```

## Best Practices

1. **Pin Important Messages**: Train your team to pin critical messages that need long-term retention
2. **Regular Monitoring**: Check cleanup logs monthly to ensure it's running smoothly
3. **Storage Alerts**: Set up Supabase storage alerts if usage grows unexpectedly
4. **Backup Strategy**: Consider periodic backups of pinned messages for compliance
5. **User Communication**: Inform users about the 30-day retention policy

## Related Documentation
- [Real Rap Radio System](./REAL_RAP_RADIO_CHANNELS_GUIDE.md)
- [Database Schema](../supabase/migrations/)
- [Supabase Storage Docs](https://supabase.com/docs/guides/storage)

---

**Last Updated**: October 2025
**Retention Period**: 30 days
**Cleanup Schedule**: Daily at 3 AM UTC
