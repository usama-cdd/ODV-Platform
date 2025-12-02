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
    // Parse Twilio webhook data (URL-encoded form)
    const formData = await req.formData();
    const callSid = formData.get('CallSid') as string;
    const callStatus = formData.get('CallStatus') as string;
    const callDuration = formData.get('CallDuration') as string;
    const from = formData.get('From') as string;
    const to = formData.get('To') as string;

    console.log('📞 Call status update:', {
      callSid,
      callStatus,
      callDuration,
      from,
      to
    });

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Find call record by Twilio SID
    const { data: callRecord, error: findError } = await supabase
      .from('call_records')
      .select('*')
      .eq('twilio_call_sid', callSid)
      .single();

    if (findError || !callRecord) {
      console.error('Call record not found for SID:', callSid, findError);
      // Don't throw error - Twilio expects 200 response
      return new Response('OK', { status: 200 });
    }

    // Map Twilio status to our status
    let ourStatus = callStatus.toLowerCase();
    const statusMap: { [key: string]: string } = {
      'queued': 'initiated',
      'ringing': 'ringing',
      'in-progress': 'answered',
      'completed': 'completed',
      'busy': 'failed',
      'failed': 'failed',
      'no-answer': 'failed',
      'canceled': 'cancelled'
    };

    if (statusMap[ourStatus]) {
      ourStatus = statusMap[ourStatus];
    }

    // Prepare update data
    const updateData: any = {
      status: ourStatus,
      metadata: {
        ...callRecord.metadata,
        twilio_status: callStatus,
        last_status_update: new Date().toISOString()
      }
    };

    // Add duration if call completed
    if (callStatus === 'completed' && callDuration) {
      updateData.duration_seconds = parseInt(callDuration);
      updateData.ended_at = new Date().toISOString();
    }

    // Add answered timestamp if call was answered
    if (callStatus === 'in-progress' && !callRecord.answered_at) {
      updateData.answered_at = new Date().toISOString();
    }

    // Update call record
    const { error: updateError } = await supabase
      .from('call_records')
      .update(updateData)
      .eq('id', callRecord.id);

    if (updateError) {
      console.error('Error updating call record:', updateError);
    } else {
      console.log('✅ Call record updated:', {
        callId: callRecord.id,
        status: ourStatus,
        duration: callDuration
      });
    }

    // Return success response to Twilio
    return new Response('OK', {
      headers: corsHeaders,
      status: 200,
    });

  } catch (error) {
    console.error('❌ Call status webhook error:', error);
    
    // Always return 200 to Twilio to prevent retries
    return new Response('OK', {
      headers: corsHeaders,
      status: 200,
    });
  }
});
