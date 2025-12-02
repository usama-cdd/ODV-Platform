/**
 * Cleanup Radio Messages Edge Function
 *
 * Deletes radio messages older than 30 days (except pinned messages)
 * Also removes corresponding audio files from Supabase Storage
 *
 * Scheduled to run daily at 3 AM via pg_cron
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4';

const RETENTION_DAYS = 30;

serve(async (req) => {
  try {
    // Verify this is coming from a cron job or authorized source
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Supabase client with service role
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Calculate cutoff date (30 days ago)
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - RETENTION_DAYS);
    const cutoffISO = cutoffDate.toISOString();

    console.log(`🗑️ Starting cleanup for messages older than ${cutoffISO}`);

    // Step 1: Get messages to delete (with audio URLs)
    const { data: messagesToDelete, error: fetchError } = await supabase
      .from('radio_messages')
      .select('id, audio_url')
      .lt('created_at', cutoffISO)
      .eq('is_pinned', false);

    if (fetchError) {
      throw new Error(`Failed to fetch messages: ${fetchError.message}`);
    }

    if (!messagesToDelete || messagesToDelete.length === 0) {
      console.log('✅ No messages to clean up');
      return new Response(
        JSON.stringify({
          success: true,
          deleted: 0,
          message: 'No messages older than 30 days found'
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    console.log(`📊 Found ${messagesToDelete.length} messages to delete`);

    // Step 2: Delete audio files from storage
    const audioUrls = messagesToDelete
      .filter(msg => msg.audio_url)
      .map(msg => msg.audio_url);

    let deletedFiles = 0;
    if (audioUrls.length > 0) {
      console.log(`🎵 Deleting ${audioUrls.length} audio files...`);

      for (const url of audioUrls) {
        try {
          // Extract file path from URL
          const urlObj = new URL(url);
          const path = urlObj.pathname.split('/audio-files/')[1];

          if (path) {
            const { error: storageError } = await supabase.storage
              .from('audio-files')
              .remove([path]);

            if (!storageError) {
              deletedFiles++;
            } else {
              console.warn(`⚠️ Failed to delete ${path}:`, storageError.message);
            }
          }
        } catch (err) {
          console.warn(`⚠️ Error processing audio URL ${url}:`, err);
        }
      }
    }

    // Step 3: Delete message records from database
    const messageIds = messagesToDelete.map(msg => msg.id);
    const { error: deleteError } = await supabase
      .from('radio_messages')
      .delete()
      .in('id', messageIds);

    if (deleteError) {
      throw new Error(`Failed to delete messages: ${deleteError.message}`);
    }

    console.log(`✅ Cleanup complete! Deleted ${messagesToDelete.length} messages and ${deletedFiles} audio files`);

    return new Response(
      JSON.stringify({
        success: true,
        deleted: messagesToDelete.length,
        deletedAudioFiles: deletedFiles,
        cutoffDate: cutoffISO,
        retentionDays: RETENTION_DAYS
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('❌ Cleanup failed:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
