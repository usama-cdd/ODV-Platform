/**
 * ScreenContextService
 * Captures current screen state and context for voice command processing
 *
 * This service provides rich context to the LLM when processing voice commands,
 * allowing for context-aware responses and actions.
 */

import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

class ScreenContextService {
  constructor() {
    this.currentScreen = null;
    this.currentScreenData = {};
    this.userContext = {};
    this.locationContext = {};

    // NEW: Modal context tracking
    this.currentModal = null;
    this.modalData = {};
    this.formFieldRefs = {}; // References to form fields for voice-fill
  }

  /**
   * Set the current screen and its context
   * Call this from screen components on mount/focus
   */
  setScreenContext(screenName, screenData = {}) {
    this.currentScreen = screenName;
    this.currentScreenData = screenData;

    logger.debug('📱 Screen context updated:', {
      screen: screenName,
      dataKeys: Object.keys(screenData),
    });
  }

  /**
   * Set user context (current valet info, badges, etc.)
   */
  setUserContext(userContext) {
    this.userContext = userContext;
  }

  /**
   * Set location context (current client, location, etc.)
   */
  setLocationContext(locationContext) {
    this.locationContext = locationContext;
  }

  /**
   * Get full context for voice command processing
   * This is injected into the LLM call
   */
  async getFullContext() {
    const context = {
      // Screen context
      currentScreen: this.currentScreen,
      screenData: this.currentScreenData,

      // Modal context (NEW!)
      currentModal: this.currentModal,
      modalData: this.modalData,
      voiceFillableFields: this.getVoiceFillableFields(),

      // User context
      user: this.userContext,

      // Location context
      location: this.locationContext,

      // Timestamp
      timestamp: new Date().toISOString(),
    };

    // Add screen-specific context
    switch (this.currentScreen) {
      case 'GSeater':
      case 'TicketList':
      case 'TicketMain':
        context.screenType = 'ticket_management';
        context.availableActions = [
          'create_ticket',
          'view_ticket',
          'park_vehicle',
          'mark_ready',
          'deliver_vehicle',
          'request_vehicle',
          'count_tickets',
        ];
        context.currentTickets = this.currentScreenData.tickets || [];
        context.ticketCounts = this.currentScreenData.ticketCounts || {};
        context.activeTab = this.currentScreenData.activeTab;
        context.location = this.currentScreenData.location;
        break;

      case 'CheckIn':
        context.screenType = 'check_in';
        context.availableActions = [
          'confirm_arrival',
          'view_schedule',
          'start_shift',
        ];
        context.assignment = this.currentScreenData.assignment;
        break;

      case 'WalletHome':
      case 'WalletScreen':
        context.screenType = 'wallet';
        context.availableActions = [
          'view_balance',
          'check_payouts',
          'view_tips',
          'request_1099',
        ];
        context.balance = this.currentScreenData.balance;
        context.recentPayouts = this.currentScreenData.recentPayouts;
        break;

      case 'HomeScreen':
        context.screenType = 'home';
        context.availableActions = [
          'view_assignments',
          'check_schedule',
          'view_stats',
          'navigate_to',
        ];
        context.upcomingAssignments = this.currentScreenData.assignments;
        break;

      case 'BadgeExplorer':
      case 'Parkology':
        context.screenType = 'gamification';
        context.availableActions = [
          'view_badges',
          'check_progress',
          'view_leaderboard',
        ];
        context.currentLevel = this.currentScreenData.level;
        context.badges = this.currentScreenData.badges;
        break;

      default:
        context.screenType = 'unknown';
        context.availableActions = ['navigate_to', 'ask_question'];
    }

    return context;
  }

  /**
   * Get context summary as a string for LLM prompt injection
   */
  async getContextPrompt() {
    const context = await this.getFullContext();

    const prompt = `
=== CURRENT CONTEXT ===
Screen: ${context.currentScreen || 'Unknown'}
Screen Type: ${context.screenType}

User: ${context.user?.name || 'Unknown'}
Role: ${context.user?.role || 'Valet'}
Location: ${context.location?.name || 'Unknown'}
Client: ${context.location?.clientName || 'Unknown'}

Available Actions:
${context.availableActions?.map(a => `  - ${a}`).join('\n') || '  - None'}

${this._getScreenSpecificPrompt(context)}

Current Time: ${new Date().toLocaleString()}
=== END CONTEXT ===
`;

    return prompt.trim();
  }

  /**
   * Get screen-specific context details
   */
  _getScreenSpecificPrompt(context) {
    switch (context.screenType) {
      case 'ticket_management':
        const counts = context.ticketCounts || {};
        return `
Active Tab: ${context.activeTab || 'Unknown'}
Location: ${context.location?.display_name || context.location?.location_name || 'Unknown'}

Ticket Counts:
  - Intake: ${counts.intake || 0} (customers checked in, not yet parked)
  - Parked: ${counts.parked || 0} (vehicles currently parked)
  - Requested: ${counts.requested || 0} (vehicles being retrieved)
  - Ready: ${counts.ready || 0} (vehicles ready for customer pickup)
  - Total: ${counts.total || 0} vehicles

Recent Tickets:
${context.currentTickets
  ?.slice(0, 5)
  .map(
    t =>
      `  - #${t.ticket_number || t.id}: ${t.vehicle_make || 'Unknown'} ${t.vehicle_model || ''} (${t.status || 'unknown'})`
  )
  .join('\n') || '  - None'}
`;

      case 'wallet':
        return `
Current Balance: $${context.balance || 0}
Recent Payouts:
${context.recentPayouts
  ?.slice(0, 2)
  .map(p => `  - $${p.amount} (${p.date})`)
  .join('\n') || '  - None'}
`;

      case 'check_in':
        return `
Assignment: ${context.assignment?.locationName || 'Unknown'}
Shift Time: ${context.assignment?.startTime || 'Unknown'} - ${context.assignment?.endTime || 'Unknown'}
`;

      case 'home':
        return `
Upcoming Assignments:
${context.upcomingAssignments
  ?.slice(0, 3)
  .map(
    a =>
      `  - ${a.locationName} (${a.startTime})`
  )
  .join('\n') || '  - None'}
`;

      default:
        return '';
    }
  }

  /**
   * Set modal context (for voice commands in modals)
   * Call this when a modal opens
   */
  setModalContext(modalName, modalData = {}, formRefs = {}) {
    this.currentModal = modalName;
    this.modalData = modalData;
    this.formFieldRefs = formRefs;

    logger.debug('🎭 Modal context updated:', {
      modal: modalName,
      dataKeys: Object.keys(modalData),
      formFields: Object.keys(formRefs),
    });
  }

  /**
   * Clear modal context (call when modal closes)
   */
  clearModalContext() {
    this.currentModal = null;
    this.modalData = {};
    this.formFieldRefs = {};
    logger.debug('🎭 Modal context cleared');
  }

  /**
   * Fill form field from voice (voice-to-form mapping)
   */
  async fillFormField(fieldName, value) {
    const fieldRef = this.formFieldRefs[fieldName];

    if (fieldRef && fieldRef.current) {
      // For React Native TextInput
      if (typeof fieldRef.current.setNativeProps === 'function') {
        fieldRef.current.setNativeProps({ text: value });
      }

      // For controlled inputs (setState)
      if (this.modalData.setFieldValue) {
        this.modalData.setFieldValue(fieldName, value);
      }

      logger.debug(`✍️ Filled field '${fieldName}' with:`, value);
      return true;
    }

    logger.warn(`⚠️ Field ref not found: ${fieldName}`);
    return false;
  }

  /**
   * Get voice-fillable fields for current modal
   */
  getVoiceFillableFields() {
    if (!this.currentModal) {
      return [];
    }

    const fieldMappings = {
      TicketCreationModal: [
        { name: 'vehicleColor', voiceKeys: ['color', 'vehicle color'] },
        { name: 'vehicleMake', voiceKeys: ['make', 'vehicle make', 'brand'] },
        { name: 'vehicleModel', voiceKeys: ['model', 'vehicle model'] },
        { name: 'licensePlate', voiceKeys: ['license', 'plate', 'license plate'] },
        { name: 'customerName', voiceKeys: ['name', 'customer', 'customer name'] },
        { name: 'notes', voiceKeys: ['notes', 'note', 'comment'] },
      ],
      ParkVehicleModal: [
        { name: 'spotNumber', voiceKeys: ['spot', 'spot number', 'parking spot'] },
        { name: 'row', voiceKeys: ['row', 'parking row'] },
        { name: 'level', voiceKeys: ['level', 'floor'] },
        { name: 'notes', voiceKeys: ['notes'] },
      ],
    };

    return fieldMappings[this.currentModal] || [];
  }

  /**
   * Clear context (call on logout or app background)
   */
  clearContext() {
    this.currentScreen = null;
    this.currentScreenData = {};
    this.userContext = {};
    this.locationContext = {};
    this.clearModalContext();
    logger.debug('🧹 Screen context cleared');
  }
}

// Export singleton instance
const screenContextService = new ScreenContextService();
export default screenContextService;
