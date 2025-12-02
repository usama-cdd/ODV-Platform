/**
 * AI Operator Configuration
 * 
 * Configuration for Opal - the AI operator system
 * Integrates with ODV Brain, PTT, and Twilio for context-aware phone assistance
 */

export const AI_OPERATOR_CONFIG = {
  // Operator personality
  operator: {
    name: 'Opal',
    voice: 'alice', // Twilio voice
    personality: 'professional-friendly',
    greeting: {
      default: 'Hello! This is Opal, your AI assistant with Open Door Valet. How can I help you today?',
      returning_customer: 'Hello {customerName}! This is Opal from Open Door Valet. It\'s great to hear from you again. How can I help you today?',
      with_recent_activity: 'Hello {customerName}! This is Opal from Open Door Valet. I see you have a recent {activityType} with us. How can I assist you today?'
    }
  },

  // Phone system integration
  phone: {
    main_line: '+18555257127',
    sms_line: '+12673824894',
    emergency_line: '+18555257127',
    webhook_base_url: process.env.TWILIO_WEBHOOK_BASE_URL || 'https://your-domain.com/webhooks'
  },

  // Intent recognition patterns
  intents: {
    valet_service: {
      keywords: ['park', 'valet', 'car', 'vehicle', 'pickup', 'drop off', 'service'],
      confidence_threshold: 0.8,
      response_template: 'I can help you with valet service. {availability_info} What location do you need service at?'
    },
    existing_reservation: {
      keywords: ['reservation', 'booking', 'appointment', 'confirm', 'change', 'cancel'],
      confidence_threshold: 0.8,
      response_template: 'I\'d be happy to help with your reservation. {reservation_info}'
    },
    location_info: {
      keywords: ['location', 'address', 'hours', 'open', 'close', 'where', 'directions'],
      confidence_threshold: 0.8,
      response_template: 'We serve {location_count} locations. {location_info}'
    },
    emergency: {
      keywords: ['emergency', 'urgent', 'help', 'problem', 'issue', 'stuck'],
      confidence_threshold: 0.9,
      immediate_transfer: true,
      response_template: 'I understand this is urgent. Connecting you to our emergency team immediately.'
    },
    human_operator: {
      keywords: ['human', 'person', 'operator', 'representative', 'agent'],
      confidence_threshold: 0.9,
      transfer: true,
      response_template: 'Of course! I\'m connecting you with one of our human operators now.'
    }
  },

  // Response timeouts and settings
  conversation: {
    speech_timeout: 10, // seconds
    dtmf_timeout: 5, // seconds
    max_no_response: 2, // attempts before transfer
    conversation_timeout: 300, // 5 minutes max conversation
    context_retention: 3600 // 1 hour context cache
  },

  // Integration settings
  integrations: {
    odv_brain: {
      enabled: true,
      context_analysis: true,
      intent_enhancement: true
    },
    ptt_system: {
      enabled: true,
      voice_commands: true,
      context_sharing: true
    },
    elevenlabs: {
      enabled: false, // Use Twilio voices for now
      voice_id: 'professional_female'
    }
  },

  // Menu options for DTMF
  menu: {
    main: {
      '1': { action: 'valet_service', description: 'Valet service' },
      '2': { action: 'existing_reservation', description: 'Existing reservations' },
      '3': { action: 'location_info', description: 'Locations and hours' },
      '4': { action: 'billing_support', description: 'Billing support' },
      '0': { action: 'human_operator', description: 'Human operator' }
    },
    valet_service: {
      '1': { action: 'schedule_pickup', description: 'Schedule pickup' },
      '2': { action: 'immediate_service', description: 'Immediate service' },
      '3': { action: 'service_info', description: 'Service information' },
      '0': { action: 'main_menu', description: 'Main menu' }
    }
  },

  // Analytics and logging
  analytics: {
    track_conversations: true,
    track_intents: true,
    track_transfers: true,
    track_satisfaction: true,
    retention_days: 30
  },

  // Emergency protocols
  emergency: {
    immediate_transfer_keywords: ['emergency', 'urgent', 'help', 'stuck', 'accident'],
    escalation_number: '+18555257127',
    notification_enabled: true,
    priority_routing: true
  },

  // Business hours and availability
  availability: {
    business_hours: {
      monday: { start: '06:00', end: '22:00' },
      tuesday: { start: '06:00', end: '22:00' },
      wednesday: { start: '06:00', end: '22:00' },
      thursday: { start: '06:00', end: '22:00' },
      friday: { start: '06:00', end: '22:00' },
      saturday: { start: '08:00', end: '20:00' },
      sunday: { start: '08:00', end: '20:00' }
    },
    after_hours_message: 'Thank you for calling Open Door Valet. Our normal business hours are 6 AM to 10 PM Monday through Friday, and 8 AM to 8 PM on weekends. For urgent matters, I can still assist you or connect you with our on-call team.',
    holiday_schedule: {
      enabled: true,
      custom_messages: true
    }
  },

  // Context awareness settings
  context: {
    customer_lookup: {
      enabled: true,
      phone_number_matching: true,
      recent_activity_days: 30
    },
    location_awareness: {
      enabled: true,
      real_time_status: true,
      capacity_checking: true
    },
    valet_availability: {
      enabled: true,
      real_time_tracking: true,
      eta_calculation: true
    }
  },

  // Voice and speech settings
  speech: {
    language: 'en-US',
    enhanced_model: true,
    profanity_filter: true,
    hints: [
      'valet parking',
      'Open Door Valet',
      'Tesla',
      'reservation',
      'pickup',
      'location'
    ]
  },

  // Fallback and error handling
  fallback: {
    max_retries: 3,
    escalation_threshold: 2,
    default_transfer_message: 'I apologize for any confusion. Let me connect you with one of our human operators who can better assist you.',
    technical_error_message: 'I\'m experiencing some technical difficulties. Connecting you with our support team now.'
  }
};

// Environment-specific overrides
if (process.env.NODE_ENV === 'development') {
  AI_OPERATOR_CONFIG.phone.webhook_base_url = 'http://localhost:3001';
  AI_OPERATOR_CONFIG.analytics.track_conversations = false;
}

if (process.env.NODE_ENV === 'production') {
  AI_OPERATOR_CONFIG.conversation.speech_timeout = 15;
  AI_OPERATOR_CONFIG.analytics.retention_days = 90;
}

export default AI_OPERATOR_CONFIG;
