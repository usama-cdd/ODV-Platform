import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { messageId, audioUrl, senderId, channelId } = await req.json();

    // Validate required fields
    if (!messageId || !audioUrl || !senderId || !channelId) {
      throw new Error('Missing required fields: messageId, audioUrl, senderId, channelId');
    }

    // Get authenticated user
    const authHeader = req.headers.get('Authorization')!;
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    // Check if transcription already exists
    const { data: existing } = await supabase
      .from('radio_message_transcriptions')
      .select('id, transcription_text')
      .eq('message_id', messageId)
      .single();

    if (existing) {
      return new Response(
        JSON.stringify({
          success: true,
          transcription: existing,
          message: 'Transcription already exists'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      );
    }

    // Download audio file
    const audioResponse = await fetch(audioUrl);
    if (!audioResponse.ok) {
      throw new Error(`Failed to download audio: ${audioResponse.status}`);
    }

    const audioBlob = await audioResponse.blob();
    
    // Prepare form data for OpenAI Whisper API
    const formData = new FormData();
    formData.append('file', audioBlob, 'audio.webm');
    formData.append('model', 'whisper-1');
    formData.append('language', 'en');
    formData.append('response_format', 'verbose_json');

    // Call OpenAI Whisper API
    const whisperResponse = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
      },
      body: formData
    });

    if (!whisperResponse.ok) {
      const errorText = await whisperResponse.text();
      throw new Error(`Whisper API error: ${whisperResponse.status} - ${errorText}`);
    }

    const whisperResult = await whisperResponse.json();
    
    // Calculate metrics
    const wordCount = whisperResult.text.split(/\s+/).length;
    const duration = whisperResult.duration || 0;
    
    // Calculate confidence score
    let confidence = 0.85; // Default
    if (whisperResult.segments && whisperResult.segments.length > 0) {
      const avgConfidence = whisperResult.segments.reduce((sum: number, segment: any) => {
        return sum + (segment.avg_logprob || 0);
      }, 0) / whisperResult.segments.length;
      confidence = Math.max(0, Math.min(1, (avgConfidence + 1) / 2));
    }

    // Store transcription in database
    const { data: transcription, error: insertError } = await supabase
      .from('radio_message_transcriptions')
      .insert({
        message_id: messageId,
        channel_id: channelId,
        sender_id: senderId,
        audio_url: audioUrl,
        transcription_text: whisperResult.text,
        confidence_score: confidence,
        language: whisperResult.language || 'en',
        duration_seconds: duration,
        word_count: wordCount,
        metadata: {
          model: 'whisper-1',
          processed_at: new Date().toISOString(),
          api_response: whisperResult
        }
      })
      .select()
      .single();

    if (insertError) {
      throw insertError;
    }

    console.log(`✅ Transcription completed for message: ${messageId}`, {
      wordCount,
      duration,
      confidence
    });

    return new Response(
      JSON.stringify({
        success: true,
        transcription,
        metrics: {
          wordCount,
          duration,
          confidence,
          text: whisperResult.text
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('❌ Transcription error:', error);
    return new Response(
      JSON.stringify({ 
        success: false,
        error: error.message 
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
