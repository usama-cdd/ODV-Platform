/**
 * Send Ticket Email Edge Function
 * Sends email to customer with digital ticket link via SendGrid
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
    const { ticketId, customerEmail, customerPhone } = await req.json();

    if (!ticketId || (!customerEmail && !customerPhone)) {
      throw new Error('ticketId and (customerEmail or customerPhone) are required');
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

    // Get SendGrid API key
    const SENDGRID_API_KEY = Deno.env.get('SENDGRID_API_KEY');
    if (!SENDGRID_API_KEY) {
      throw new Error('SendGrid API key not configured');
    }

    // Determine recipient email
    const recipientEmail = customerEmail || ticket.customer_email;
    if (!recipientEmail) {
      throw new Error('No customer email available');
    }

    // Generate ticket URL
    const ticketNumber = ticket.ticket_number || ticket.id.substring(0, 8);
    const ticketUrl = `https://park.opendoorvalet.com/ticket/${ticketNumber}?source=email&created=${Date.now()}`;

    // Format vehicle description
    const vehicleParts = [
      ticket.vehicle_color,
      ticket.vehicle_make,
      ticket.vehicle_model
    ].filter(Boolean);
    const vehicle = vehicleParts.join(' ') || ticket.vehicle || 'Your vehicle';

    // Build HTML email
    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #1a1a1a 0%, #2d2d2d 100%); color: #aea36d; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-size: 28px; }
    .content { background: #ffffff; padding: 30px; border: 1px solid #e0e0e0; border-top: none; }
    .ticket-info { background: #f8f8f8; padding: 20px; border-radius: 8px; margin: 20px 0; }
    .ticket-info h2 { color: #aea36d; margin-top: 0; }
    .info-row { margin: 10px 0; }
    .info-label { font-weight: 600; color: #666; }
    .cta-button { display: inline-block; background: #aea36d; color: #1a1a1a; padding: 15px 40px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
    .features { margin: 20px 0; }
    .features ul { list-style: none; padding: 0; }
    .features li { padding: 8px 0; padding-left: 25px; position: relative; }
    .features li:before { content: "✨"; position: absolute; left: 0; }
    .footer { background: #f8f8f8; padding: 20px; text-align: center; color: #666; font-size: 14px; border-radius: 0 0 8px 8px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>🚗 Your ODV Valet Ticket</h1>
  </div>

  <div class="content">
    <div class="ticket-info">
      <h2>Ticket #${ticketNumber}</h2>
      <div class="info-row">
        <span class="info-label">Vehicle:</span> ${vehicle}${ticket.license_plate ? ` (${ticket.license_plate})` : ''}
      </div>
      <div class="info-row">
        <span class="info-label">Location:</span> ${ticket.parking_location || 'Secure parking'}
      </div>
    </div>

    <p style="text-align: center; margin: 30px 0;">
      <a href="${ticketUrl}" class="cta-button">View Your Digital Ticket</a>
    </p>

    <div class="features">
      <p><strong>From your digital ticket you can:</strong></p>
      <ul>
        <li>Track your vehicle status in real-time</li>
        <li>Request vehicle return when ready</li>
        <li>Message your valet team directly</li>
        <li>Leave a tip for great service</li>
      </ul>
    </div>

    <p style="margin-top: 30px;">Need your vehicle? Simply click the link above or reply to this email with "READY" and we'll bring it right over!</p>
  </div>

  <div class="footer">
    <p>Open Door Valet Team<br>
    <small>Professional valet parking at its finest</small></p>
  </div>
</body>
</html>`;

    // Plain text fallback
    const textContent = `🚗 Your ODV Valet Ticket #${ticketNumber}

Vehicle: ${vehicle}${ticket.license_plate ? ` (${ticket.license_plate})` : ''}
Location: ${ticket.parking_location || 'Secure parking'}

📱 View your digital ticket:
${ticketUrl}

✨ From your ticket you can:
• Track vehicle status in real-time
• Request vehicle return when ready
• Message your valet team directly
• Leave a tip for great service

Need your vehicle? Click the link above or reply with "READY"!

- Open Door Valet Team`;

    // Send email via SendGrid
    const sendGridResponse = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SENDGRID_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{
          to: [{ email: recipientEmail }],
          subject: `🚗 Your ODV Valet Ticket #${ticketNumber}`,
        }],
        from: {
          email: 'tickets@opendoorvalet.com',
          name: 'Open Door Valet'
        },
        content: [
          {
            type: 'text/plain',
            value: textContent
          },
          {
            type: 'text/html',
            value: htmlContent
          }
        ]
      }),
    });

    if (!sendGridResponse.ok) {
      const errorData = await sendGridResponse.text();
      throw new Error(`SendGrid error: ${errorData}`);
    }

    // Update ticket with email sent timestamp
    await supabaseClient
      .from('tickets')
      .update({
        email_sent_at: new Date().toISOString(),
        customer_email: recipientEmail,
      })
      .eq('id', ticketId);

    console.log(`✅ Email sent to ${recipientEmail} for ticket ${ticketId}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Email sent successfully',
        recipientEmail,
        ticketUrl,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error sending ticket email:', error);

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
