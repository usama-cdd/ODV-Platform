/**
 * Process Square Payment Edge Function
 * Handles Square payment processing for invoice payments
 *
 * Uses Square Payments API to charge credit cards
 * Returns payment result with receipt URL
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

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
    const {
      sourceId,
      amount,
      currency = 'USD',
      invoiceId,
      clientId,
      metadata = {}
    } = await req.json();

    if (!sourceId || !amount) {
      throw new Error('sourceId and amount are required');
    }

    // Get Square credentials from env
    const SQUARE_ACCESS_TOKEN = Deno.env.get('SQUARE_ACCESS_TOKEN');
    const SQUARE_LOCATION_ID = Deno.env.get('SQUARE_LOCATION_ID');
    const SQUARE_ENVIRONMENT = Deno.env.get('SQUARE_ENVIRONMENT') || 'sandbox';

    if (!SQUARE_ACCESS_TOKEN || !SQUARE_LOCATION_ID) {
      throw new Error('Square credentials not configured');
    }

    // Determine Square API endpoint
    const baseUrl = SQUARE_ENVIRONMENT === 'production'
      ? 'https://connect.squareup.com'
      : 'https://connect.squareupsandbox.com';

    // Create payment with Square API
    const paymentResponse = await fetch(`${baseUrl}/v2/payments`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SQUARE_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
        'Square-Version': '2023-12-13',
      },
      body: JSON.stringify({
        source_id: sourceId,
        idempotency_key: `invoice_${invoiceId}_${Date.now()}`,
        amount_money: {
          amount: amount, // Amount in cents
          currency: currency
        },
        location_id: SQUARE_LOCATION_ID,
        note: `Payment for Invoice #${invoiceId?.substring(0, 8) || 'N/A'}`,
        autocomplete: true,
        statement_description_identifier: `ODV INV ${invoiceId?.substring(0, 8)}`,
        reference_id: invoiceId,
        buyer_email_address: metadata.buyer_email
      }),
    });

    const paymentData = await paymentResponse.json();

    if (!paymentResponse.ok) {
      const errorMessage = paymentData.errors?.[0]?.detail || 'Payment processing failed';
      throw new Error(errorMessage);
    }

    console.log('✅ Square payment processed:', paymentData.payment.id);

    return new Response(
      JSON.stringify({
        success: true,
        payment: {
          id: paymentData.payment.id,
          status: paymentData.payment.status,
          receiptUrl: paymentData.payment.receipt_url,
          amount: paymentData.payment.amount_money.amount / 100,
          currency: paymentData.payment.amount_money.currency,
          createdAt: paymentData.payment.created_at
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('Error processing Square payment:', error);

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
