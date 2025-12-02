import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Import Twilio - using npm: prefix for Deno
const twilio = await import('npm:twilio@4.19.0');
const AccessToken = twilio.default.jwt.AccessToken;
const VoiceGrant = AccessToken.VoiceGrant;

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
    const { channelId, channelType = 'group' } = await req.json();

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

    // Get valet identity
    const { data: valet, error: valetError } = await supabase
      .from('valets')
      .select('id, first_name, last_name')
      .eq('auth_user_id', user.id)
      .single();

    if (valetError || !valet) {
      throw new Error('Valet profile not found');
    }

    // Create Twilio access token
    const token = new AccessToken(
      Deno.env.get('TWILIO_ACCOUNT_SID')!,
      Deno.env.get('TWILIO_API_KEY_SID')!,
      Deno.env.get('TWILIO_API_KEY_SECRET')!,
      { identity: valet.id }
    );

    // Add Voice grant for conference access
    const voiceGrant = new VoiceGrant({
      outgoingApplicationSid: Deno.env.get('TWILIO_TWIML_APP_SID'),
      incomingAllow: true
    });

    token.addGrant(voiceGrant);

    console.log('✅ Generated radio conference token for:', valet.id);

    return new Response(
      JSON.stringify({
        token: token.toJwt(),
        identity: valet.id,
        channelId,
        channelType,
        expiresAt: new Date(Date.now() + 3600000).toISOString()
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('❌ Error generating radio conference token:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
