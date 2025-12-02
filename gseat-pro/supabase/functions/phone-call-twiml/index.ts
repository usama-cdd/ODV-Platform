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
    // Get call ID from query parameters
    const url = new URL(req.url);
    const callId = url.searchParams.get('callId');

    if (!callId) {
      throw new Error('Missing callId parameter');
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get call record details
    const { data: callRecord, error: callError } = await supabase
      .from('call_records')
      .select(`
        *,
        valets (first_name, last_name),
        phone_lines (friendly_name, number)
      `)
      .eq('id', callId)
      .single();

    if (callError || !callRecord) {
      console.error('Call record not found:', callError);
      throw new Error('Call record not found');
    }

    console.log('📞 Generating TwiML for call:', {
      callId,
      from: callRecord.from_number,
      to: callRecord.to_number,
      valet: `${callRecord.valets?.first_name} ${callRecord.valets?.last_name}`
    });

    // Generate TwiML response
    // This is a simple dial - in production you might want more sophisticated routing
    const twimlResponse = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">
    Connecting your call from ${callRecord.phone_lines?.friendly_name || 'Open Door Valet'}.
  </Say>
  <Dial timeout="30" record="record-from-answer" recordingStatusCallback="${supabaseUrl}/functions/v1/phone-call-recording">
    <Number>${callRecord.to_number}</Number>
  </Dial>
  <Say voice="alice">
    The call could not be completed. Please try again later.
  </Say>
</Response>`;

    console.log('✅ TwiML generated successfully for call:', callId);

    return new Response(twimlResponse, {
      headers: { 
        'Content-Type': 'text/xml',
        ...corsHeaders 
      },
      status: 200,
    });

  } catch (error) {
    console.error('❌ TwiML generation error:', error);
    
    // Return error TwiML
    const errorTwiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">
    We're sorry, there was an error processing your call. Please try again later.
  </Say>
</Response>`;

    return new Response(errorTwiml, {
      headers: { 
        'Content-Type': 'text/xml',
        ...corsHeaders 
      },
      status: 500,
    });
  }
});
