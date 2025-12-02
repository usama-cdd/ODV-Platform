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
    const { phoneNumber, lineId } = await req.json();

    // Validate required fields
    if (!phoneNumber || !lineId) {
      throw new Error('Missing required fields: phoneNumber, lineId');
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

    // Get valet profile
    const { data: valet, error: valetError } = await supabase
      .from('valets')
      .select('id, first_name, last_name')
      .eq('auth_user_id', user.id)
      .single();

    if (valetError || !valet) {
      throw new Error('Valet profile not found');
    }

    // Get phone line details
    const { data: phoneLine, error: lineError } = await supabase
      .from('phone_lines')
      .select('*')
      .eq('id', lineId)
      .single();

    if (lineError || !phoneLine) {
      throw new Error('Phone line not found');
    }

    // Check if user has access to this phone line
    // For now, we'll allow all authenticated users with phone badges
    // In production, you might want more granular access control

    // Format phone number (remove non-digits)
    const cleanNumber = phoneNumber.replace(/\D/g, '');
    if (cleanNumber.length < 10) {
      throw new Error('Invalid phone number format');
    }

    // Add country code if not present
    const formattedNumber = cleanNumber.startsWith('1') ? `+${cleanNumber}` : `+1${cleanNumber}`;

    // Get Twilio credentials
    const twilioAccountSid = Deno.env.get('TWILIO_ACCOUNT_SID');
    const twilioAuthToken = Deno.env.get('TWILIO_AUTH_TOKEN');

    if (!twilioAccountSid || !twilioAuthToken) {
      throw new Error('Twilio credentials not configured');
    }

    console.log(`📞 Initiating call from ${phoneLine.number} to ${formattedNumber}`);

    // Create call record in database first
    const { data: callRecord, error: callError } = await supabase
      .from('call_records')
      .insert({
        valet_id: valet.id,
        phone_line_id: lineId,
        to_number: formattedNumber,
        from_number: phoneLine.number,
        status: 'initiated',
        direction: 'outbound',
        initiated_at: new Date().toISOString(),
        metadata: {
          initiated_by: user.id,
          valet_name: `${valet.first_name} ${valet.last_name}`,
          line_name: phoneLine.friendly_name || phoneLine.number
        }
      })
      .select()
      .single();

    if (callError) {
      console.error('Error creating call record:', callError);
      throw new Error('Failed to create call record');
    }

    // Create TwiML for the call
    const twimlUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/phone-call-twiml?callId=${callRecord.id}`;

    // Make Twilio API call to initiate the call
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Calls.json`;

    const formData = new URLSearchParams({
      To: formattedNumber,
      From: phoneLine.number,
      Url: twimlUrl,
      Method: 'POST',
      StatusCallback: `${Deno.env.get('SUPABASE_URL')}/functions/v1/phone-call-status`,
      StatusCallbackMethod: 'POST',
      StatusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed']
    });

    const twilioResponse = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${btoa(`${twilioAccountSid}:${twilioAuthToken}`)}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    const twilioResult = await twilioResponse.json();

    if (!twilioResponse.ok) {
      console.error('Twilio API error:', twilioResult);

      // Update call record with error
      await supabase
        .from('call_records')
        .update({
          status: 'failed',
          metadata: {
            ...callRecord.metadata,
            error: twilioResult.message || 'Twilio API error'
          }
        })
        .eq('id', callRecord.id);

      throw new Error(twilioResult.message || 'Failed to initiate call via Twilio');
    }

    // Update call record with Twilio SID
    await supabase
      .from('call_records')
      .update({
        twilio_call_sid: twilioResult.sid,
        status: 'connecting',
        metadata: {
          ...callRecord.metadata,
          twilio_status: twilioResult.status
        }
      })
      .eq('id', callRecord.id);

    console.log(`✅ Call initiated successfully via Twilio`, {
      callId: callRecord.id,
      twilioSid: twilioResult.sid,
      from: phoneLine.number,
      to: formattedNumber,
      valet: `${valet.first_name} ${valet.last_name}`
    });

    return new Response(
      JSON.stringify({
        success: true,
        callId: callRecord.id,
        twilioSid: twilioResult.sid,
        message: `Call initiated from ${phoneLine.friendly_name || phoneLine.number} to ${formattedNumber}`,
        details: {
          from: phoneLine.number,
          to: formattedNumber,
          valet: `${valet.first_name} ${valet.last_name}`,
          line: phoneLine.friendly_name || phoneLine.number,
          status: twilioResult.status
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('❌ Phone call initiation error:', error);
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
