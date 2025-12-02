/**
 * Process Invoice Payment Edge Function
 * Validates token, processes Square payment, updates invoice status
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
    const { invoiceId, token, sourceId, paymentDetails = {} } = await req.json();

    if (!invoiceId || !token || !sourceId) {
      throw new Error('invoiceId, token, and sourceId are required');
    }

    // Create Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Validate token
    const { data: tokenData, error: tokenError } = await supabaseClient
      .from('invoice_access_tokens')
      .select('*')
      .eq('token', token)
      .eq('invoice_id', invoiceId)
      .single();

    if (tokenError || !tokenData) {
      throw new Error('Invalid or expired access token');
    }

    if (new Date(tokenData.expires_at) < new Date()) {
      throw new Error('Access token has expired');
    }

    if (tokenData.revoked) {
      throw new Error('Access token has been revoked');
    }

    // Fetch invoice
    const { data: invoice, error: invoiceError } = await supabaseClient
      .from('client_invoices')
      .select('*')
      .eq('id', invoiceId)
      .single();

    if (invoiceError) throw invoiceError;

    // Check if already paid
    if (invoice.status === 'paid') {
      throw new Error('Invoice has already been paid');
    }

    const amount = parseFloat(invoice.total_amount);
    if (isNaN(amount) || amount <= 0) {
      throw new Error('Invalid invoice amount');
    }

    // Get Square credentials
    const SQUARE_ACCESS_TOKEN = Deno.env.get('SQUARE_ACCESS_TOKEN');
    const SQUARE_LOCATION_ID = Deno.env.get('SQUARE_LOCATION_ID');
    const SQUARE_ENVIRONMENT = Deno.env.get('SQUARE_ENVIRONMENT') || 'sandbox';

    if (!SQUARE_ACCESS_TOKEN || !SQUARE_LOCATION_ID) {
      throw new Error('Square credentials not configured');
    }

    const baseUrl = SQUARE_ENVIRONMENT === 'production'
      ? 'https://connect.squareup.com'
      : 'https://connect.squareupsandbox.com';

    // Process payment with Square
    const paymentResponse = await fetch(`${baseUrl}/v2/payments`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SQUARE_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
        'Square-Version': '2023-12-13',
      },
      body: JSON.stringify({
        source_id: sourceId,
        idempotency_key: `invoice_payment_${invoiceId}_${Date.now()}`,
        amount_money: {
          amount: Math.round(amount * 100), // Convert to cents
          currency: 'USD'
        },
        location_id: SQUARE_LOCATION_ID,
        note: `Payment for Invoice #${invoiceId.substring(0, 8)}`,
        autocomplete: true,
        reference_id: invoiceId,
        buyer_email_address: paymentDetails.buyer_email
      }),
    });

    const paymentData = await paymentResponse.json();

    if (!paymentResponse.ok) {
      const errorMessage = paymentData.errors?.[0]?.detail || 'Payment processing failed';
      throw new Error(errorMessage);
    }

    // Record payment in database
    const { data: paymentRecord, error: recordError } = await supabaseClient
      .from('invoice_payments')
      .insert({
        invoice_id: invoiceId,
        client_id: invoice.client_id,
        amount,
        payment_method: 'credit_card',
        square_payment_id: paymentData.payment.id,
        square_receipt_url: paymentData.payment.receipt_url,
        status: 'completed',
        processed_at: new Date().toISOString(),
        metadata: {
          ...paymentDetails,
          square_data: paymentData.payment
        }
      })
      .select()
      .single();

    if (recordError) throw recordError;

    // Update invoice status
    const { error: updateError } = await supabaseClient
      .from('client_invoices')
      .update({
        status: 'paid',
        paid_at: new Date().toISOString(),
        paid_amount: amount
      })
      .eq('id', invoiceId);

    if (updateError) throw updateError;

    // Update service_weeks if linked
    const serviceWeekId = `${invoice.client_id}-${invoice.year}-W${String(invoice.week_number).padStart(2, '0')}`;
    await supabaseClient
      .from('service_weeks')
      .update({
        invoice_status: 'paid',
        invoice_paid_date: new Date().toISOString().split('T')[0]
      })
      .eq('id', serviceWeekId);

    console.log(`✅ Invoice payment processed: ${invoiceId} - $${amount}`);

    return new Response(
      JSON.stringify({
        success: true,
        payment: {
          id: paymentData.payment.id,
          amount,
          receiptUrl: paymentData.payment.receipt_url
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('Error processing invoice payment:', error);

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
