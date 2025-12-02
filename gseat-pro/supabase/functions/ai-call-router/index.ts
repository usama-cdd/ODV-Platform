import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  try {
    // Parse Twilio webhook data
    const formData = await req.formData();
    const callerPhone = formData.get('From') as string;
    const calledNumber = formData.get('To') as string;
    const callSid = formData.get('CallSid') as string;
    const speechResult = formData.get('SpeechResult') as string;

    console.log('🤖 AI Call Router:', { callerPhone, speechResult, callSid });

    // Initialize Supabase
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Look up customer from phone number
    const customerLookup = await findCustomerByPhone(supabase, callerPhone);
    
    if (!customerLookup.found) {
      return generateUnknownCallerResponse();
    }

    // Analyze speech with AI to understand intent
    const intent = await analyzeCustomerIntent(speechResult, customerLookup);
    
    // Route based on intent
    switch (intent.type) {
      case 'find_valet':
        return await handleFindValetRequest(supabase, customerLookup, intent, callSid);
      case 'vehicle_issue':
        return await handleVehicleIssue(supabase, customerLookup, intent, callSid);
      case 'payment_question':
        return await handlePaymentQuestion(supabase, customerLookup, intent, callSid);
      default:
        return await handleGeneralInquiry(supabase, customerLookup, intent, callSid);
    }

  } catch (error) {
    console.error('❌ AI Call Router error:', error);
    return generateErrorResponse();
  }
});

async function findCustomerByPhone(supabase: any, phoneNumber: string) {
  // Look for recent tickets from this phone number
  const { data: tickets, error } = await supabase
    .from('tickets')
    .select(`
      id,
      customer_name,
      customer_phone,
      vehicle_make,
      vehicle_model,
      vehicle_color,
      vehicle_license,
      status,
      created_at,
      locations (name, id),
      assignments (
        id,
        valet_id,
        status,
        created_at,
        valets (first_name, last_name, phone_number)
      )
    `)
    .eq('customer_phone', phoneNumber)
    .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()) // Last 7 days
    .order('created_at', { ascending: false })
    .limit(1);

  if (error || !tickets || tickets.length === 0) {
    return { found: false };
  }

  const ticket = tickets[0];
  const assignment = ticket.assignments?.[0];

  return {
    found: true,
    customer: {
      name: ticket.customer_name,
      phone: ticket.customer_phone,
    },
    vehicle: {
      make: ticket.vehicle_make,
      model: ticket.vehicle_model,
      color: ticket.vehicle_color,
      license: ticket.vehicle_license,
    },
    location: ticket.locations,
    ticket: {
      id: ticket.id,
      status: ticket.status,
      created_at: ticket.created_at,
    },
    valet: assignment?.valets ? {
      id: assignment.valet_id,
      name: `${assignment.valets.first_name} ${assignment.valets.last_name}`,
      phone: assignment.valets.phone_number,
      assignment_id: assignment.id,
    } : null
  };
}

async function analyzeCustomerIntent(speechResult: string, customerData: any) {
  if (!speechResult) {
    return { type: 'general_inquiry', confidence: 0.5 };
  }

  const speech = speechResult.toLowerCase();
  
  // Key phrases for different intents
  const intentPatterns = {
    find_valet: [
      'valet who parked', 'person who parked', 'guy who parked', 'girl who parked',
      'find my key', 'lost my key', 'where is my key', 'key location',
      'valet that helped', 'person that helped', 'who parked my car'
    ],
    vehicle_issue: [
      'car problem', 'vehicle issue', 'something wrong', 'damage', 'scratch',
      'dent', 'broken', 'not working', 'battery dead', 'flat tire'
    ],
    payment_question: [
      'payment', 'charge', 'bill', 'cost', 'price', 'fee', 'refund',
      'credit card', 'receipt', 'invoice'
    ]
  };

  // Analyze intent
  for (const [intentType, patterns] of Object.entries(intentPatterns)) {
    for (const pattern of patterns) {
      if (speech.includes(pattern)) {
        return {
          type: intentType,
          confidence: 0.9,
          matchedPhrase: pattern,
          originalSpeech: speechResult
        };
      }
    }
  }

  return { type: 'general_inquiry', confidence: 0.3, originalSpeech: speechResult };
}

async function handleFindValetRequest(supabase: any, customerData: any, intent: any, callSid: string) {
  const { customer, vehicle, valet, location } = customerData;

  if (!valet) {
    return generateNoValetFoundResponse(customer, vehicle);
  }

  // Send context SMS to valet
  await sendValetContextSMS(supabase, valet, customer, vehicle, intent, location);

  // Generate transfer TwiML
  const twimlResponse = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">
    Hi ${customer.name}! I see you need help with your ${vehicle.color} ${vehicle.make} ${vehicle.model}. 
    Let me connect you with ${valet.name.split(' ')[0]} who parked your car. 
    I'm sending them your details right now.
  </Say>
  <Pause length="2"/>
  <Dial timeout="30" record="record-from-answer">
    <Number>${valet.phone}</Number>
  </Dial>
  <Say voice="alice">
    I wasn't able to reach ${valet.name.split(' ')[0]} right now. 
    Let me connect you with our location manager who can help.
  </Say>
  <Dial timeout="30">
    <Number>+18555257127</Number>
  </Dial>
</Response>`;

  // Log the intelligent routing
  await supabase.from('call_logs').insert({
    call_sid: callSid,
    from_phone: customer.phone,
    customer_type: 'returning_customer',
    twiml_type: 'ai_valet_routing',
    action_taken: `Routed to valet ${valet.name}`,
    metadata: {
      customer_name: customer.name,
      vehicle: `${vehicle.make} ${vehicle.model}`,
      valet_id: valet.id,
      intent: intent.type,
      confidence: intent.confidence
    }
  });

  return new Response(twimlResponse, {
    headers: { 'Content-Type': 'text/xml' }
  });
}

async function sendValetContextSMS(supabase: any, valet: any, customer: any, vehicle: any, intent: any, location: any) {
  const contextMessage = `🚗 INCOMING CALL: ${customer.name} (${customer.phone})
Vehicle: ${vehicle.color} ${vehicle.make} ${vehicle.model}
License: ${vehicle.license}
Location: ${location.name}
Issue: ${intent.matchedPhrase || 'Needs assistance'}
Time: ${new Date().toLocaleTimeString()}

You parked this vehicle. Customer calling in 10 seconds!`;

  // Send SMS via Twilio
  const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${Deno.env.get('TWILIO_ACCOUNT_SID')}/Messages.json`;
  
  const formData = new URLSearchParams({
    To: valet.phone,
    From: '+18555257127', // ODV main line
    Body: contextMessage,
  });

  await fetch(twilioUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${btoa(`${Deno.env.get('TWILIO_ACCOUNT_SID')}:${Deno.env.get('TWILIO_AUTH_TOKEN')}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formData.toString(),
  });

  console.log(`📱 Context SMS sent to ${valet.name} at ${valet.phone}`);
}

function generateNoValetFoundResponse(customer: any, vehicle: any) {
  const twimlResponse = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">
    Hi ${customer.name}! I see you need help with your ${vehicle.make} ${vehicle.model}. 
    Let me connect you with our location manager who can help you right away.
  </Say>
  <Dial timeout="30">
    <Number>+18555257127</Number>
  </Dial>
</Response>`;

  return new Response(twimlResponse, {
    headers: { 'Content-Type': 'text/xml' }
  });
}

function generateUnknownCallerResponse() {
  const twimlResponse = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech dtmf" timeout="10" speechTimeout="auto" action="/functions/v1/ai-call-router" method="POST">
    <Say voice="alice">
      Welcome to Open Door Valet! How can I help you today? 
      You can say things like "I need help with my car" or press 1 for locations.
    </Say>
  </Gather>
  <Redirect>/functions/v1/twilio-voice-incoming</Redirect>
</Response>`;

  return new Response(twimlResponse, {
    headers: { 'Content-Type': 'text/xml' }
  });
}

async function handleVehicleIssue(supabase: any, customerData: any, intent: any, callSid: string) {
  // Route to manager for vehicle issues
  const twimlResponse = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">
    I understand you're having an issue with your vehicle. 
    Let me connect you with our manager right away to help resolve this.
  </Say>
  <Dial timeout="30">
    <Number>+18555257127</Number>
  </Dial>
</Response>`;

  return new Response(twimlResponse, {
    headers: { 'Content-Type': 'text/xml' }
  });
}

async function handlePaymentQuestion(supabase: any, customerData: any, intent: any, callSid: string) {
  // Route to customer service for payment questions
  const twimlResponse = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">
    I can help you with payment questions. 
    Let me connect you with our customer service team.
  </Say>
  <Dial timeout="30">
    <Number>+18555257127</Number>
  </Dial>
</Response>`;

  return new Response(twimlResponse, {
    headers: { 'Content-Type': 'text/xml' }
  });
}

async function handleGeneralInquiry(supabase: any, customerData: any, intent: any, callSid: string) {
  // Default routing for general inquiries
  const twimlResponse = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">
    Let me connect you with someone who can help you.
  </Say>
  <Dial timeout="30">
    <Number>+18555257127</Number>
  </Dial>
</Response>`;

  return new Response(twimlResponse, {
    headers: { 'Content-Type': 'text/xml' }
  });
}

function generateErrorResponse() {
  const twimlResponse = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">
    I'm sorry, we're experiencing technical difficulties. 
    Please hold while I connect you with someone who can help.
  </Say>
  <Dial timeout="30">
    <Number>+18555257127</Number>
  </Dial>
</Response>`;

  return new Response(twimlResponse, {
    headers: { 'Content-Type': 'text/xml' }
  });
}
