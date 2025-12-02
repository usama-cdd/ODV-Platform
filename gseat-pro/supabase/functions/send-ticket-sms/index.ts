/**
 * Send Ticket SMS Edge Function
 * Sends SMS to customer with digital ticket link via Twilio
 */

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
    const { ticketId, customerPhone } = await req.json();

    if (!ticketId || !customerPhone) {
      throw new Error('ticketId and customerPhone are required');
    }

    // Create Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Fetch ticket details
    const { data: ticket, error: ticketError } = await supabaseClient
      .from('tickets')
      .select('*')
      .eq('id', ticketId)
      .single();

    if (ticketError || !ticket) {
      throw new Error('Ticket not found');
    }

    // Get Twilio credentials from environment
    const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID');
    const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN');
    const TWILIO_PHONE_NUMBER = Deno.env.get('TWILIO_PHONE_NUMBER') || '+18555257127';

    if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN) {
      throw new Error('Twilio credentials not configured');
    }

    // Generate ticket URL
    const ticketNumber = ticket.ticket_number || ticket.id.substring(0, 8);
    const ticketUrl = `https://park.opendoorvalet.com/ticket/${ticketNumber}?source=sms&created=${Date.now()}`;

    // Format vehicle description
    const vehicleParts = [
      ticket.vehicle_color,
      ticket.vehicle_make,
      ticket.vehicle_model
    ].filter(Boolean);
    const vehicle = vehicleParts.join(' ') || ticket.vehicle || 'Your vehicle';

    // Build SMS message
    const smsBody = `🚗 Your ODV Valet Ticket #${ticketNumber}

Vehicle: ${vehicle}${ticket.license_plate ? ` (${ticket.license_plate})` : ''}
Location: ${ticket.parking_location || 'Secure parking'}

📱 View your digital ticket:
${ticketUrl}

✨ From your ticket you can:
• Track vehicle status
• Request vehicle return
• Message your valet team
• Leave a tip

Text READY to this number when you need your vehicle back!

- Open Door Valet Team`;

    // Send SMS via Twilio
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
    const twilioAuth = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);

    const twilioResponse = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${twilioAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        To: customerPhone,
        From: TWILIO_PHONE_NUMBER,
        Body: smsBody,
      }),
    });

    if (!twilioResponse.ok) {
      const errorData = await twilioResponse.json();
      throw new Error(`Twilio error: ${errorData.message || 'Unknown error'}`);
    }

    const twilioData = await twilioResponse.json();

    // Update ticket with SMS sent timestamp
    await supabaseClient
      .from('tickets')
      .update({
        sms_sent_at: new Date().toISOString(),
        sms_message_id: twilioData.sid,
      })
      .eq('id', ticketId);

    console.log(`✅ SMS sent to ${customerPhone} for ticket ${ticketId}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'SMS sent successfully',
        messageId: twilioData.sid,
        ticketUrl,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error sending ticket SMS:', error);

    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});
