/**
 * Send Invoice Email Edge Function
 * Sends invoice email to client with assignment details via SendGrid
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
    const { invoiceId } = await req.json();

    if (!invoiceId) {
      throw new Error('invoiceId is required');
    }

    // Create Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Fetch invoice with client and assignment details
    const { data: invoice, error: invoiceError } = await supabaseClient
      .from('client_invoices')
      .select(`
        *,
        client:clients(display_name, name, billing_email, billing_model)
      `)
      .eq('id', invoiceId)
      .single();

    if (invoiceError || !invoice) {
      throw new Error('Invoice not found');
    }

    // Get assignment details from metadata
    const assignmentIds = invoice.metadata?.assignment_ids || [];

    let assignments = [];
    if (assignmentIds.length > 0) {
      const { data: assignmentData } = await supabaseClient
        .from('assignments')
        .select(`
          *,
          valet:valets(display_name, first_name, last_name)
        `)
        .in('id', assignmentIds)
        .order('shift_date', { ascending: true });

      assignments = assignmentData || [];
    }

    // Get SendGrid API key
    const SENDGRID_API_KEY = Deno.env.get('SENDGRID_API_KEY');
    if (!SENDGRID_API_KEY) {
      throw new Error('SendGrid API key not configured');
    }

    // Determine recipient email
    const recipientEmail = invoice.client?.billing_email;
    if (!recipientEmail) {
      throw new Error('No client billing email available');
    }

    const clientName = invoice.client?.display_name || invoice.client?.name || 'Valued Client';
    const weekStart = new Date(invoice.week_start_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const weekEnd = new Date(invoice.week_end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    // Generate secure portal access token (7 day expiration)
    const portalToken = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, '');
    const tokenExpiresAt = new Date();
    tokenExpiresAt.setDate(tokenExpiresAt.getDate() + 7);

    // Save token to database
    const { error: tokenError } = await supabaseClient
      .from('invoice_access_tokens')
      .insert({
        token: portalToken,
        invoice_id: invoice.id,
        client_id: invoice.client_id,
        expires_at: tokenExpiresAt.toISOString(),
        one_time_use: false
      });

    if (tokenError) {
      console.warn('Could not create portal token:', tokenError);
    }

    // Build portal URL
    const portalBaseUrl = Deno.env.get('CLIENT_PORTAL_URL') || 'https://portal.opendoorvalet.com';
    const portalUrl = `${portalBaseUrl}/invoice/${invoice.id}?token=${portalToken}`;

    // Build assignment table rows
    const assignmentRows = assignments.map(a => {
      const date = new Date(a.shift_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const valetName = a.valet?.display_name || `${a.valet?.first_name} ${a.valet?.last_name}` || 'Valet';
      const service = a.product?.name || 'Valet Service';
      const hours = a.duration_hours || 0;
      const rate = a.product?.client_rate || 0;
      const amount = hours * rate;

      return `
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #e0e0e0;">${date}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e0e0e0;">${valetName}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e0e0e0;">${service}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e0e0e0; text-align: center;">${hours}h</td>
          <td style="padding: 12px; border-bottom: 1px solid #e0e0e0; text-align: right;">$${rate.toFixed(2)}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e0e0e0; text-align: right; font-weight: 600;">$${amount.toFixed(2)}</td>
        </tr>
      `;
    }).join('');

    // Build HTML email
    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; padding: 20px; background: #f5f5f5; }
    .container { background: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
    .header { background: linear-gradient(135deg, #1a1a1a 0%, #2d2d2d 100%); color: #aea36d; padding: 40px 30px; }
    .header h1 { margin: 0; font-size: 32px; font-weight: 700; }
    .header p { margin: 10px 0 0 0; color: #d0d0d0; font-size: 16px; }
    .content { padding: 40px 30px; }
    .invoice-header { display: flex; justify-content: space-between; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #aea36d; }
    .invoice-info { }
    .invoice-info h2 { margin: 0 0 10px 0; color: #1a1a1a; font-size: 24px; }
    .invoice-info p { margin: 5px 0; color: #666; }
    .invoice-details { text-align: right; }
    .invoice-number { font-size: 28px; font-weight: 700; color: #aea36d; margin: 0; }
    .invoice-date { color: #666; margin: 5px 0 0 0; }
    .assignments-table { width: 100%; border-collapse: collapse; margin: 30px 0; }
    .assignments-table th { background: #f8f8f8; padding: 12px; text-align: left; font-weight: 600; color: #1a1a1a; border-bottom: 2px solid #aea36d; }
    .assignments-table th.text-center { text-align: center; }
    .assignments-table th.text-right { text-align: right; }
    .totals { background: #f8f8f8; padding: 20px; border-radius: 8px; margin-top: 20px; }
    .totals-row { display: flex; justify-content: space-between; padding: 8px 0; }
    .totals-row.grand-total { border-top: 2px solid #aea36d; margin-top: 10px; padding-top: 15px; font-size: 20px; font-weight: 700; }
    .totals-row.grand-total .amount { color: #aea36d; }
    .footer { background: #f8f8f8; padding: 30px; text-align: center; color: #666; font-size: 14px; }
    .footer p { margin: 5px 0; }
    .cta-button { display: inline-block; background: #aea36d; color: #1a1a1a; padding: 15px 40px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🚗 Invoice from Open Door Valet</h1>
      <p>Professional valet services for ${clientName}</p>
    </div>

    <div class="content">
      <div class="invoice-header">
        <div class="invoice-info">
          <h2>${clientName}</h2>
          <p><strong>Service Period:</strong> ${weekStart} - ${weekEnd}</p>
          <p><strong>Week:</strong> ${invoice.week_number}, ${invoice.year}</p>
        </div>
        <div class="invoice-details">
          <p class="invoice-number">#${invoice.id.substring(0, 8).toUpperCase()}</p>
          <p class="invoice-date">Sent: ${new Date(invoice.sent_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
        </div>
      </div>

      <table class="assignments-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Valet</th>
            <th>Service</th>
            <th class="text-center">Hours</th>
            <th class="text-right">Rate</th>
            <th class="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${assignmentRows}
        </tbody>
      </table>

      <div class="totals">
        <div class="totals-row">
          <span>Total Assignments:</span>
          <span><strong>${invoice.assignment_count}</strong></span>
        </div>
        <div class="totals-row">
          <span>Total Hours:</span>
          <span><strong>${invoice.total_hours}h</strong></span>
        </div>
        <div class="totals-row grand-total">
          <span>Invoice Total:</span>
          <span class="amount">$${parseFloat(invoice.total_amount).toFixed(2)}</span>
        </div>
      </div>

      <p style="margin-top: 30px; color: #666; text-align: center;">
        <a href="${portalUrl}" class="cta-button" style="display: inline-block; background: #aea36d; color: #1a1a1a; padding: 15px 40px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0;">
          💳 View & Pay Invoice Online
        </a>
      </p>

      <p style="margin-top: 20px; color: #666; font-size: 14px; text-align: center;">
        Pay securely online via credit card or bank transfer.<br/>
        This link expires in 7 days.
      </p>

      <p style="margin-top: 30px; color: #666;">
        Thank you for choosing Open Door Valet for your parking needs.
        If you have any questions about this invoice, please don't hesitate to reach out.
      </p>
    </div>

    <div class="footer">
      <p><strong>Open Door Valet</strong></p>
      <p>Professional valet parking at its finest</p>
      <p style="margin-top: 15px;">
        <a href="mailto:billing@opendoorvalet.com" style="color: #aea36d; text-decoration: none;">billing@opendoorvalet.com</a> |
        <a href="https://opendoorvalet.com" style="color: #aea36d; text-decoration: none;">opendoorvalet.com</a>
      </p>
    </div>
  </div>
</body>
</html>`;

    // Plain text fallback
    const textContent = `🚗 Invoice from Open Door Valet

${clientName}
Service Period: ${weekStart} - ${weekEnd}
Week: ${invoice.week_number}, ${invoice.year}

Invoice #${invoice.id.substring(0, 8).toUpperCase()}
Sent: ${new Date(invoice.sent_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}

ASSIGNMENTS
${assignments.map(a => {
  const date = new Date(a.shift_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const valetName = a.valet?.display_name || `${a.valet?.first_name} ${a.valet?.last_name}` || 'Valet';
  const service = a.product?.name || 'Valet Service';
  const hours = a.duration_hours || 0;
  const rate = a.product?.client_rate || 0;
  const amount = hours * rate;
  return `${date} | ${valetName} | ${service} | ${hours}h @ $${rate.toFixed(2)} = $${amount.toFixed(2)}`;
}).join('\n')}

TOTALS
Total Assignments: ${invoice.assignment_count}
Total Hours: ${invoice.total_hours}h
Invoice Total: $${parseFloat(invoice.total_amount).toFixed(2)}

💳 VIEW & PAY INVOICE ONLINE
${portalUrl}

Pay securely online via credit card or bank transfer.
This link expires in 7 days.

Thank you for choosing Open Door Valet for your parking needs.

- Open Door Valet Team
billing@opendoorvalet.com | opendoorvalet.com`;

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
          subject: `Invoice #${invoice.id.substring(0, 8).toUpperCase()} - ${clientName} - Week ${invoice.week_number}, ${invoice.year}`,
        }],
        from: {
          email: 'billing@opendoorvalet.com',
          name: 'Open Door Valet Billing'
        },
        reply_to: {
          email: 'billing@opendoorvalet.com',
          name: 'ODV Billing'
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

    // Update invoice with email sent confirmation
    await supabaseClient
      .from('client_invoices')
      .update({
        email_sent_at: new Date().toISOString(),
      })
      .eq('id', invoiceId);

    console.log(`✅ Invoice email sent to ${recipientEmail} for invoice ${invoiceId}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Invoice email sent successfully',
        recipientEmail,
        invoiceId,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error sending invoice email:', error);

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
