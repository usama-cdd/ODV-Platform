/**
 * Get Invoice By Token Edge Function
 * Validates access token and returns invoice with full details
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
    const { invoiceId, token } = await req.json();

    if (!invoiceId || !token) {
      throw new Error('invoiceId and token are required');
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

    // Check if token is expired
    if (new Date(tokenData.expires_at) < new Date()) {
      throw new Error('Access token has expired');
    }

    // Check if token is revoked
    if (tokenData.revoked) {
      throw new Error('Access token has been revoked');
    }

    // Update last accessed timestamp
    await supabaseClient
      .from('invoice_access_tokens')
      .update({ last_accessed_at: new Date().toISOString() })
      .eq('token', token);

    // Fetch invoice with full details
    const { data: invoice, error: invoiceError } = await supabaseClient
      .from('client_invoices')
      .select(`
        *,
        client:clients(
          id,
          display_name,
          name,
          billing_email
        )
      `)
      .eq('id', invoiceId)
      .single();

    if (invoiceError) throw invoiceError;

    // Fetch assignments from metadata
    const assignmentIds = invoice.metadata?.assignment_ids || [];
    let assignments = [];

    if (assignmentIds.length > 0) {
      const { data: assignmentData } = await supabaseClient
        .from('assignments')
        .select(`
          id,
          shift_date,
          duration_hours,
          status,
          valet:valets(display_name, first_name, last_name)
        `)
        .in('id', assignmentIds)
        .order('shift_date', { ascending: true });

      assignments = assignmentData || [];
    }

    console.log(`✅ Invoice accessed via token: ${invoiceId}`);

    return new Response(
      JSON.stringify({
        success: true,
        invoice: {
          ...invoice,
          assignments
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('Error getting invoice by token:', error);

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
