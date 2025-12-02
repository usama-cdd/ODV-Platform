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
    const { callId, toValetId, transferType = 'warm', transferReason } = await req.json();

    // Validate required fields
    if (!callId || !toValetId) {
      throw new Error('Missing required fields: callId, toValetId');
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

    // Get current valet profile
    const { data: fromValet, error: fromValetError } = await supabase
      .from('valets')
      .select('id, first_name, last_name, phone_number')
      .eq('auth_user_id', user.id)
      .single();

    if (fromValetError || !fromValet) {
      throw new Error('Valet profile not found');
    }

    // Get target valet profile
    const { data: toValet, error: toValetError } = await supabase
      .from('valets')
      .select('id, first_name, last_name, phone_number, status')
      .eq('id', toValetId)
      .single();

    if (toValetError || !toValet) {
      throw new Error('Target valet not found');
    }

    // Check if target valet is available
    if (toValet.status !== 'active' && toValet.status !== 'available') {
      throw new Error(`${toValet.first_name} ${toValet.last_name} is not available for transfers`);
    }

    // Get current call details
    const { data: call, error: callError } = await supabase
      .from('calls')
      .select('*')
      .eq('id', callId)
      .single();

    if (callError || !call) {
      throw new Error('Call not found');
    }

    // Verify call is active
    if (call.status !== 'in-progress' && call.status !== 'answered') {
      throw new Error('Call is not active and cannot be transferred');
    }

    // Get Twilio credentials
    const twilioAccountSid = Deno.env.get('TWILIO_ACCOUNT_SID');
    const twilioAuthToken = Deno.env.get('TWILIO_AUTH_TOKEN');
    
    if (!twilioAccountSid || !twilioAuthToken) {
      throw new Error('Twilio credentials not configured');
    }

    console.log(`📞 Initiating ${transferType} transfer from ${fromValet.first_name} to ${toValet.first_name}`);

    // Create transfer record
    const { data: transfer, error: transferError } = await supabase
      .from('call_transfers')
      .insert({
        original_call_id: callId,
        from_valet_id: fromValet.id,
        to_valet_id: toValet.id,
        transfer_type: transferType,
        transfer_reason: transferReason,
        status: 'initiated',
        metadata: {
          from_valet_name: `${fromValet.first_name} ${fromValet.last_name}`,
          to_valet_name: `${toValet.first_name} ${toValet.last_name}`,
          original_call_sid: call.twilio_call_sid
        }
      })
      .select()
      .single();

    if (transferError) {
      console.error('Error creating transfer record:', transferError);
      throw new Error('Failed to create transfer record');
    }

    // Handle different transfer types
    let twilioResponse;
    
    if (transferType === 'conference') {
      // Create 3-way conference
      twilioResponse = await handleConferenceTransfer(call, toValet, transfer.id);
    } else if (transferType === 'warm') {
      // Warm transfer - announce first
      twilioResponse = await handleWarmTransfer(call, toValet, transfer.id);
    } else {
      // Cold transfer - direct transfer
      twilioResponse = await handleColdTransfer(call, toValet, transfer.id);
    }

    // Update transfer record with Twilio details
    await supabase
      .from('call_transfers')
      .update({ 
        status: 'ringing',
        twilio_conference_sid: twilioResponse.conferenceSid,
        metadata: { 
          ...transfer.metadata, 
          twilio_response: twilioResponse 
        }
      })
      .eq('id', transfer.id);

    console.log(`✅ Transfer initiated successfully`, {
      transferId: transfer.id,
      type: transferType,
      from: `${fromValet.first_name} ${fromValet.last_name}`,
      to: `${toValet.first_name} ${toValet.last_name}`
    });

    return new Response(
      JSON.stringify({
        success: true,
        transferId: transfer.id,
        message: `${transferType} transfer initiated to ${toValet.first_name} ${toValet.last_name}`,
        details: {
          transferType,
          fromValet: `${fromValet.first_name} ${fromValet.last_name}`,
          toValet: `${toValet.first_name} ${toValet.last_name}`,
          status: 'ringing'
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('❌ Call transfer error:', error);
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

// Helper functions for different transfer types
async function handleConferenceTransfer(call: any, toValet: any, transferId: string) {
  // Implementation for 3-way conference
  const conferenceName = `transfer-${transferId}`;
  
  // Create conference and add both parties
  // This would use Twilio Conference API
  return {
    type: 'conference',
    conferenceSid: `CF${transferId}`, // Placeholder
    status: 'initiated'
  };
}

async function handleWarmTransfer(call: any, toValet: any, transferId: string) {
  // Implementation for warm transfer with announcement
  return {
    type: 'warm',
    status: 'announcing'
  };
}

async function handleColdTransfer(call: any, toValet: any, transferId: string) {
  // Implementation for direct cold transfer
  return {
    type: 'cold',
    status: 'transferring'
  };
}
