// models/clientAttributes.js
// Extended client attributes for phone/SMS capabilities

export const CLIENT_ATTRIBUTES = {
  // Phone/Communication attributes
  phone_lines: {
    vegas_jack: {
      enabled: false,
      number: null,
      extension: null,
      display_name: null,
      forward_to: null,
      voicemail_enabled: false,
    },
    sms: {
      enabled: false,
      number: null,
      auto_responses: {},
      keywords: {},
    },
    main_line: {
      number: null,
      hours: {
        monday: {open: '08:00', close: '18:00'},
        tuesday: {open: '08:00', close: '18:00'},
        wednesday: {open: '08:00', close: '18:00'},
        thursday: {open: '08:00', close: '18:00'},
        friday: {open: '08:00', close: '18:00'},
        saturday: {open: '09:00', close: '17:00'},
        sunday: {open: 'closed', close: 'closed'},
      },
      greeting: null,
    },
  },

  // Service attributes
  services: {
    valet: true,
    concierge: false,
    security: false,
    shuttle: false,
    car_wash: false,
    charging_stations: false,
  },

  // Location attributes
  locations: {
    primary: {
      address: null,
      parking_spots: 0,
      vip_spots: 0,
      ada_spots: 0,
      ev_charging_spots: 0,
    },
    secondary_locations: [],
  },

  // Operational attributes
  operations: {
    hours: {},
    peak_times: [],
    special_events: [],
    blackout_dates: [],
  },

  // Integration attributes
  integrations: {
    pos_system: null,
    reservation_system: null,
    property_management: null,
    access_control: null,
  },

  // Billing attributes
  billing: {
    type: 'monthly', // monthly, event-based, hourly
    payment_terms: 'net30',
    auto_billing: true,
    billing_contact: null,
  },

  // Compliance attributes
  compliance: {
    insurance_required: true,
    background_checks: true,
    drug_testing: false,
    uniforms_provided: true,
    special_requirements: [],
  },
};

// Badge definitions for phone/SMS access
export const PHONE_BADGES = {
  // Client-specific phone badges
  CLIENT_PHONE: clientId => `phone_access_${clientId}`,
  CLIENT_SMS: clientId => `sms_access_${clientId}`,
  CLIENT_VEGAS_JACK: clientId => `vegas_jack_${clientId}`,

  // Company-wide badges
  COMPANY_MAIN_LINE: 'company_main_line_8446381283',
  COMPANY_SMS: 'company_sms_access',
  PHONE_SUPERVISOR: 'phone_supervisor',
  CRM_MANAGER: 'crm_manager',

  // Feature badges
  VEGAS_JACK_PRO: 'vegas_jack_pro', // Advanced phone features
  SMS_AUTOMATION: 'sms_automation_certified',
  CALL_QUALITY: 'call_quality_specialist',
};

// Phone number management
export const COMPANY_NUMBERS = {
  MAIN_LINE: {
    number: '8446381283',
    provider: 'grasshopper',
    display_name: 'ODV Main',
    type: 'toll_free',
    features: ['voicemail', 'call_forwarding', 'call_recording'],
  },
  SMS_NUMBERS: {
    // Add SMS-capable numbers here
  },
  OUTBOUND_CALLER_IDS: {
    // Numbers that can be used for outbound calling
    DEFAULT: '8446381283',
    // Client-specific numbers can be added dynamically
  },
};

// Call tracking metrics
export const CALL_METRICS = {
  ANSWER_POINTS: 10,
  QUALITY_BONUS: 5,
  RESOLUTION_BONUS: 20,
  ESCALATION_PENALTY: -5,
  MISSED_PENALTY: -10,

  // Thresholds
  BRONZE_THRESHOLD: 100,
  SILVER_THRESHOLD: 500,
  GOLD_THRESHOLD: 1000,
  PLATINUM_THRESHOLD: 5000,
};

export default {
  CLIENT_ATTRIBUTES,
  PHONE_BADGES,
  COMPANY_NUMBERS,
  CALL_METRICS,
};
