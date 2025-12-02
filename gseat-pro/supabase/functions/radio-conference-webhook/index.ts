import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

serve((req) => {
  try {
    const url = new URL(req.url);
    const conferenceName = url.searchParams.get('conference') || 'default-radio-channel';

    // Return TwiML to join conference
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Dial>
    <Conference
      startConferenceOnEnter="true"
      endConferenceOnExit="false"
      beep="false"
      waitUrl=""
      maxParticipants="50"
      statusCallback="${Deno.env.get('SUPABASE_URL')}/functions/v1/conference-events"
      statusCallbackEvent="start end join leave"
    >${conferenceName}</Conference>
  </Dial>
</Response>`;

    console.log('📻 TwiML generated for conference:', conferenceName);

    return new Response(twiml, {
      headers: { 'Content-Type': 'text/xml' }
    });
  } catch (error) {
    console.error('❌ Error generating TwiML:', error);
    return new Response(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Error connecting to radio channel</Say></Response>',
      { headers: { 'Content-Type': 'text/xml' } }
    );
  }
});
