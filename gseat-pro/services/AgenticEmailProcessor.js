/**
 * AgenticEmailProcessor - Intelligent Email Categorization & Execution
 * Captures, categorizes, and executes on incoming emails automatically
 * Handles: New Business, Claims, Events, Recruiting, Complaints, General Inquiries
 */

import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

class AgenticEmailProcessor {
  constructor() {
    this.categories = {
      NEW_BUSINESS: 'new_business',
      CLAIMS: 'claims',
      EVENTS: 'events',
      RECRUITING: 'recruiting',
      COMPLAINTS: 'complaints',
      BILLING: 'billing',
      OPERATIONS: 'operations',
      GENERAL: 'general'
    };

    this.urgencyLevels = {
      CRITICAL: 'critical',
      HIGH: 'high',
      MEDIUM: 'medium',
      LOW: 'low'
    };

    this.actionTypes = {
      IMMEDIATE_RESPONSE: 'immediate_response',
      SCHEDULE_CALLBACK: 'schedule_callback',
      CREATE_TICKET: 'create_ticket',
      ESCALATE_MANAGER: 'escalate_manager',
      AUTO_RESOLVE: 'auto_resolve',
      FORWARD_DEPARTMENT: 'forward_department'
    };
  }

  /**
   * Process incoming email with intelligent categorization
   */
  async processIncomingEmail(emailData) {
    try {
      const {
        from,
        to,
        subject,
        body,
        attachments = [],
        timestamp,
        messageId
      } = emailData;

      logger.debug('🔍 Processing incoming email:', { from, subject, to });

      // Step 1: Analyze sender context
      const senderContext = await this.analyzeSenderContext(from);

      // Step 2: Categorize email content
      const category = await this.categorizeEmail(subject, body, senderContext);

      // Step 3: Determine urgency level
      const urgency = await this.determineUrgency(category, subject, body, senderContext);

      // Step 4: Extract key information
      const extractedInfo = await this.extractKeyInformation(category, subject, body);

      // Step 5: Determine required actions
      const actions = await this.determineActions(category, urgency, extractedInfo, senderContext);

      // Step 6: Log email for tracking
      const emailRecord = await this.logEmail({
        from,
        to,
        subject,
        body,
        category,
        urgency,
        extractedInfo,
        actions,
        senderContext,
        timestamp,
        messageId
      });

      // Step 7: Execute actions
      await this.executeActions(actions, emailRecord);

      logger.debug('✅ Email processed successfully:', {
        category,
        urgency,
        actionsCount: actions.length
      });

      return {
        success: true,
        category,
        urgency,
        actions,
        emailId: emailRecord.id
      };

    } catch (error) {
      logger.error('❌ Error processing email:', error);
      throw error;
    }
  }

  /**
   * Analyze sender context from existing data
   */
  async analyzeSenderContext(emailAddress) {
    const context = {
      isKnownCustomer: false,
      isBusinessContact: false,
      customerInfo: null,
      businessRelationship: null,
      recentHistory: [],
      priority: 'standard'
    };

    try {
      // Check for existing customer
      const { data: customer } = await supabase
        .from('customers')
        .select('*')
        .eq('email', emailAddress)
        .single();

      if (customer) {
        context.isKnownCustomer = true;
        context.customerInfo = customer;
        if (customer.vip_status) {
          context.priority = 'vip';
        }
      }

      // Check for business contact
      const { data: clientContact } = await supabase
        .from('client_contacts')
        .select(`
          *,
          client:clients (name, type, tier)
        `)
        .eq('email', emailAddress)
        .single();

      if (clientContact) {
        context.isBusinessContact = true;
        context.businessRelationship = {
          type: 'client_contact',
          client: clientContact.client,
          role: clientContact.position
        };
        context.priority = 'business';
      }

      // Check recent email history
      const { data: recentEmails } = await supabase
        .from('emails')
        .select('*')
        .eq('from_email', emailAddress)
        .order('created_at', { ascending: false })
        .limit(5);

      context.recentHistory = recentEmails || [];

      return context;

    } catch (error) {
      logger.error('Error analyzing sender context:', error);
      return context;
    }
  }

  /**
   * Categorize email using intelligent content analysis
   */
  async categorizeEmail(subject, body, senderContext) {
    const content = `${subject} ${body}`.toLowerCase();

    // Business inquiry keywords
    if (this.containsKeywords(content, [
      'new business', 'partnership', 'proposal', 'quote', 'pricing',
      'services', 'contract', 'agreement', 'interested in', 'inquiry'
    ])) {
      return this.categories.NEW_BUSINESS;
    }

    // Claims keywords
    if (this.containsKeywords(content, [
      'claim', 'damage', 'incident', 'accident', 'insurance',
      'compensation', 'liability', 'injury', 'property damage'
    ])) {
      return this.categories.CLAIMS;
    }

    // Events keywords
    if (this.containsKeywords(content, [
      'event', 'wedding', 'conference', 'meeting', 'party',
      'celebration', 'corporate', 'special occasion', 'venue'
    ])) {
      return this.categories.EVENTS;
    }

    // Recruiting keywords
    if (this.containsKeywords(content, [
      'job', 'career', 'employment', 'hiring', 'position',
      'resume', 'application', 'interview', 'work', 'opportunity'
    ])) {
      return this.categories.RECRUITING;
    }

    // Complaint keywords
    if (this.containsKeywords(content, [
      'complaint', 'dissatisfied', 'unhappy', 'problem', 'issue',
      'terrible', 'awful', 'disappointed', 'unacceptable', 'refund'
    ])) {
      return this.categories.COMPLAINTS;
    }

    // Billing keywords
    if (this.containsKeywords(content, [
      'bill', 'invoice', 'payment', 'charge', 'fee',
      'billing', 'account', 'balance', 'receipt'
    ])) {
      return this.categories.BILLING;
    }

    // Operations keywords
    if (this.containsKeywords(content, [
      'vehicle', 'car', 'parking', 'retrieve', 'pickup',
      'location', 'valet', 'service', 'ticket'
    ])) {
      return this.categories.OPERATIONS;
    }

    return this.categories.GENERAL;
  }

  /**
   * Determine urgency level
   */
  async determineUrgency(category, subject, body, senderContext) {
    const content = `${subject} ${body}`.toLowerCase();

    // Critical urgency indicators
    if (this.containsKeywords(content, [
      'emergency', 'urgent', 'asap', 'immediate', 'critical',
      'stolen', 'accident', 'injury', 'police', 'fire'
    ])) {
      return this.urgencyLevels.CRITICAL;
    }

    // High urgency by category
    if (category === this.categories.CLAIMS || 
        category === this.categories.COMPLAINTS) {
      return this.urgencyLevels.HIGH;
    }

    // Business contacts get higher priority
    if (senderContext.isBusinessContact || senderContext.priority === 'vip') {
      return this.urgencyLevels.HIGH;
    }

    // New business is high priority
    if (category === this.categories.NEW_BUSINESS) {
      return this.urgencyLevels.HIGH;
    }

    // Time-sensitive keywords
    if (this.containsKeywords(content, [
      'today', 'tonight', 'now', 'waiting', 'stuck',
      'can\'t find', 'locked out', 'late'
    ])) {
      return this.urgencyLevels.HIGH;
    }

    return this.urgencyLevels.MEDIUM;
  }

  /**
   * Extract key information from email content
   */
  async extractKeyInformation(category, subject, body) {
    const info = {
      phoneNumbers: this.extractPhoneNumbers(body),
      locations: this.extractLocations(body),
      dates: this.extractDates(body),
      vehicleInfo: this.extractVehicleInfo(body),
      monetaryAmounts: this.extractMonetaryAmounts(body),
      keyPhrases: this.extractKeyPhrases(body, category)
    };

    return info;
  }

  /**
   * Determine required actions based on analysis
   */
  async determineActions(category, urgency, extractedInfo, senderContext) {
    const actions = [];

    // Critical urgency always gets immediate response
    if (urgency === this.urgencyLevels.CRITICAL) {
      actions.push({
        type: this.actionTypes.IMMEDIATE_RESPONSE,
        priority: 1,
        details: { responseTemplate: 'emergency_acknowledgment' }
      });
      actions.push({
        type: this.actionTypes.ESCALATE_MANAGER,
        priority: 1,
        details: { reason: 'critical_urgency' }
      });
    }

    // Category-specific actions
    switch (category) {
      case this.categories.NEW_BUSINESS:
        actions.push({
          type: this.actionTypes.IMMEDIATE_RESPONSE,
          priority: 2,
          details: { responseTemplate: 'new_business_welcome' }
        });
        actions.push({
          type: this.actionTypes.SCHEDULE_CALLBACK,
          priority: 3,
          details: { department: 'business_development', timeframe: '2_hours' }
        });
        break;

      case this.categories.CLAIMS:
        actions.push({
          type: this.actionTypes.CREATE_TICKET,
          priority: 1,
          details: { ticketType: 'claim', department: 'claims' }
        });
        actions.push({
          type: this.actionTypes.IMMEDIATE_RESPONSE,
          priority: 2,
          details: { responseTemplate: 'claims_acknowledgment' }
        });
        break;

      case this.categories.COMPLAINTS:
        actions.push({
          type: this.actionTypes.ESCALATE_MANAGER,
          priority: 1,
          details: { reason: 'customer_complaint' }
        });
        actions.push({
          type: this.actionTypes.IMMEDIATE_RESPONSE,
          priority: 2,
          details: { responseTemplate: 'complaint_acknowledgment' }
        });
        break;

      case this.categories.EVENTS:
        actions.push({
          type: this.actionTypes.FORWARD_DEPARTMENT,
          priority: 1,
          details: { department: 'events', assignee: 'events_coordinator' }
        });
        break;

      case this.categories.RECRUITING:
        actions.push({
          type: this.actionTypes.AUTO_RESOLVE,
          priority: 1,
          details: { responseTemplate: 'recruiting_info_packet' }
        });
        break;
    }

    // VIP customers always get callbacks
    if (senderContext.priority === 'vip') {
      actions.push({
        type: this.actionTypes.SCHEDULE_CALLBACK,
        priority: 1,
        details: { timeframe: '1_hour', assignee: 'senior_manager' }
      });
    }

    return actions.sort((a, b) => a.priority - b.priority);
  }

  /**
   * Execute determined actions
   */
  async executeActions(actions, emailRecord) {
    for (const action of actions) {
      try {
        await this.executeAction(action, emailRecord);
      } catch (error) {
        logger.error(`Error executing action ${action.type}:`, error);
      }
    }
  }

  /**
   * Execute individual action
   */
  async executeAction(action, emailRecord) {
    switch (action.type) {
      case this.actionTypes.IMMEDIATE_RESPONSE:
        await this.sendAutoResponse(emailRecord, action.details.responseTemplate);
        break;

      case this.actionTypes.CREATE_TICKET:
        await this.createTicket(emailRecord, action.details);
        break;

      case this.actionTypes.SCHEDULE_CALLBACK:
        await this.scheduleCallback(emailRecord, action.details);
        break;

      case this.actionTypes.ESCALATE_MANAGER:
        await this.escalateToManager(emailRecord, action.details);
        break;

      case this.actionTypes.FORWARD_DEPARTMENT:
        await this.forwardToDepartment(emailRecord, action.details);
        break;

      case this.actionTypes.AUTO_RESOLVE:
        await this.autoResolve(emailRecord, action.details);
        break;
    }
  }

  /**
   * Log email to database
   */
  async logEmail(emailData) {
    const { data, error } = await supabase
      .from('emails')
      .insert({
        from_email: emailData.from,
        to_email: emailData.to,
        subject: emailData.subject,
        body: emailData.body,
        category: emailData.category,
        urgency: emailData.urgency,
        extracted_info: emailData.extractedInfo,
        required_actions: emailData.actions,
        sender_context: emailData.senderContext,
        message_id: emailData.messageId,
        processed_at: new Date().toISOString(),
        status: 'processed'
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Helper method to check for keywords
   */
  containsKeywords(content, keywords) {
    return keywords.some(keyword => content.includes(keyword));
  }

  /**
   * Extract phone numbers from text
   */
  extractPhoneNumbers(text) {
    const phoneRegex = /(\+?1?[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})/g;
    return text.match(phoneRegex) || [];
  }

  /**
   * Extract locations from text
   */
  extractLocations(text) {
    // This would use NLP or location database matching
    // For now, simple keyword matching
    const locationKeywords = ['downtown', 'airport', 'hotel', 'plaza', 'center', 'mall'];
    return locationKeywords.filter(loc => text.toLowerCase().includes(loc));
  }

  /**
   * Extract dates from text
   */
  extractDates(text) {
    const dateRegex = /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|\b\d{1,2}-\d{1,2}-\d{2,4}\b/g;
    return text.match(dateRegex) || [];
  }

  /**
   * Extract vehicle information
   */
  extractVehicleInfo(text) {
    const vehicleRegex = /\b(toyota|honda|ford|bmw|mercedes|audi|lexus|nissan|hyundai|kia|chevrolet|dodge|jeep|subaru|mazda|volkswagen|volvo|acura|infiniti|cadillac|lincoln|buick|gmc|ram|tesla)\b/gi;
    return text.match(vehicleRegex) || [];
  }

  /**
   * Extract monetary amounts
   */
  extractMonetaryAmounts(text) {
    const moneyRegex = /\$\d+(?:,\d{3})*(?:\.\d{2})?/g;
    return text.match(moneyRegex) || [];
  }

  /**
   * Extract key phrases based on category
   */
  extractKeyPhrases(text, category) {
    // This would use more sophisticated NLP
    // For now, return first sentence as key phrase
    const sentences = text.split('.').filter(s => s.trim().length > 10);
    return sentences.slice(0, 2);
  }

  // Action execution methods would be implemented here
  async sendAutoResponse(emailRecord, template) {
    logger.debug('Sending auto response:', { template, to: emailRecord.from_email });
    // Implementation for sending automated responses
  }

  async createTicket(emailRecord, details) {
    logger.debug('Creating ticket:', { type: details.ticketType, email: emailRecord.id });
    // Implementation for creating tickets
  }

  async scheduleCallback(emailRecord, details) {
    logger.debug('Scheduling callback:', { timeframe: details.timeframe, email: emailRecord.id });
    // Implementation for scheduling callbacks
  }

  async escalateToManager(emailRecord, details) {
    logger.debug('Escalating to manager:', { reason: details.reason, email: emailRecord.id });
    // Implementation for manager escalation
  }

  async forwardToDepartment(emailRecord, details) {
    logger.debug('Forwarding to department:', { department: details.department, email: emailRecord.id });
    // Implementation for department forwarding
  }

  async autoResolve(emailRecord, details) {
    logger.debug('Auto resolving:', { template: details.responseTemplate, email: emailRecord.id });
    // Implementation for auto resolution
  }
}

export default new AgenticEmailProcessor();
