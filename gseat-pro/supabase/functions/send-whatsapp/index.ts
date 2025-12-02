/**
 * Supabase Edge Function: Send WhatsApp Message
 * Sends WhatsApp messages via Twilio API
 * OOBEO KILLER: Handles foreign numbers that fail in Oobeo!
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID');
const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

serve(async (req) => {
  try {
    // CORS headers
    if (req.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        },
      });
    }

    // Parse request body
    const { to, lineId, message, mediaUrl } = await req.json();

    if (!to || !lineId || !message) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: to, lineId, message' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Supabase client
    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    // Get phone line details (for Twilio credentials and from number)
    const { data: phoneLine, error: lineError } = await supabase
      .from('phone_lines')
      .select('*')
      .eq('id', lineId)
      .single();

    if (lineError || !phoneLine) {
      return new Response(
        JSON.stringify({ error: `Phone line not found: ${lineId}` }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // WhatsApp numbers in Twilio use "whatsapp:" prefix
    const fromWhatsApp = `whatsapp:${phoneLine.number}`;
    const toWhatsApp = to.startsWith('whatsapp:') ? to : `whatsapp:${to}`;

    console.log('📱 Sending WhatsApp via Twilio:', {
      from: fromWhatsApp,
      to: toWhatsApp,
      messagePreview: message.substring(0, 50),
    });

    // Send WhatsApp via Twilio API
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;

    const body = new URLSearchParams({
      From: fromWhatsApp,
      To: toWhatsApp,
      Body: message,
    });

    // Add media if provided (e.g., QR code image)
    if (mediaUrl) {
      body.append('MediaUrl', mediaUrl);
    }

    const twilioResponse = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    const twilioData = await twilioResponse.json();

    if (!twilioResponse.ok) {
      console.error('❌ Twilio WhatsApp error:', twilioData);
      return new Response(
        JSON.stringify({
          error: 'Twilio WhatsApp send failed',
          details: twilioData
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    console.log('✅ WhatsApp sent via Twilio:', twilioData.sid);

    // Log message in database
    const { data: messageRecord, error: dbError } = await supabase
      .from('whatsapp_messages')
      .insert({
        phone_line_id: lineId,
        from_number: fromWhatsApp,
        to_number: toWhatsApp,
        body: message,
        direction: 'outbound',
        status: twilioData.status,
        twilio_message_sid: twilioData.sid,
        twilio_metadata: twilioData,
        media_url: mediaUrl,
      })
      .select()
      .single();

    if (dbError) {
      console.error('⚠️ Failed to log WhatsApp message:', dbError);
      // Don't fail the whole request - message was sent successfully
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: messageRecord,
        twilioSid: twilioData.sid,
        channel: 'whatsapp',
      }),
      {
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        },
      }
    );

  } catch (error) {
    console.error('❌ Error in send-whatsapp function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        }
      }
    );
  }
});
