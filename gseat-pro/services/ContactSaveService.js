/**
 * ContactSaveService - Easy contact saving with smart client association
 * Handles saving contacts and linking them to clients, prospects, or as standalone customers
 */

import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

class ContactSaveService {
  /**
   * Save a new contact with smart client association
   * @param {Object} contactData - Contact information
   * @param {Object} options - Save options
   * @returns {Promise<Object>} Saved contact with associations
   */
  async saveContact(contactData, options = {}) {
    try {
      const {
        associationType = 'auto', // 'auto', 'client', 'prospect', 'customer', 'event'
        clientId = null,
        prospectId = null,
        eventLocationId = null,
        createNewClient = false,
        newClientData = null
      } = options;

      logger.debug('Saving contact:', { contactData, options });

      // Validate required fields
      if (!contactData.name && !contactData.firstName && !contactData.lastName) {
        throw new Error('Contact name is required');
      }

      if (!contactData.phone && !contactData.email) {
        throw new Error('Phone number or email is required');
      }

      // Normalize contact data
      const normalizedContact = this.normalizeContactData(contactData);

      // Determine association strategy
      const association = await this.determineAssociation(normalizedContact, options);

      // Save contact based on association type
      let savedContact;
      switch (association.type) {
        case 'client_contact':
          savedContact = await this.saveAsClientContact(normalizedContact, association);
          break;
        case 'crm_contact':
          savedContact = await this.saveAsCRMContact(normalizedContact, association);
          break;
        case 'customer':
          savedContact = await this.saveAsCustomer(normalizedContact, association);
          break;
        case 'event_contact':
          savedContact = await this.saveAsEventContact(normalizedContact, association);
          break;
        default:
          throw new Error(`Unknown association type: ${association.type}`);
      }

      // Log the contact save activity
      await this.logContactActivity(savedContact, 'created');

      return savedContact;

    } catch (error) {
      logger.error('Error saving contact:', error);
      throw error;
    }
  }

  /**
   * Normalize contact data
   */
  normalizeContactData(contactData) {
    const normalized = {
      firstName: contactData.firstName || contactData.name?.split(' ')[0] || '',
      lastName: contactData.lastName || contactData.name?.split(' ').slice(1).join(' ') || '',
      email: contactData.email?.toLowerCase().trim() || null,
      phone: this.normalizePhoneNumber(contactData.phone),
      mobile: this.normalizePhoneNumber(contactData.mobile),
      title: contactData.title || contactData.position || null,
      company: contactData.company || null,
      notes: contactData.notes || '',
      source: contactData.source || 'phone_system',
      ...contactData
    };

    // Ensure we have a full name
    normalized.fullName = `${normalized.firstName} ${normalized.lastName}`.trim();
    if (!normalized.fullName) {
      normalized.fullName = normalized.name || 'Unknown Contact';
    }

    return normalized;
  }

  /**
   * Normalize phone number
   */
  normalizePhoneNumber(phone) {
    if (!phone) return null;
    
    // Remove all non-digits
    const digits = phone.replace(/\D/g, '');
    
    // Handle US numbers
    if (digits.length === 10) {
      return `+1${digits}`;
    } else if (digits.length === 11 && digits.startsWith('1')) {
      return `+${digits}`;
    }
    
    return phone; // Return as-is for international numbers
  }

  /**
   * Determine the best association for this contact
   */
  async determineAssociation(contactData, options) {
    // Explicit association provided
    if (options.clientId) {
      return { type: 'client_contact', clientId: options.clientId };
    }
    
    if (options.prospectId) {
      return { type: 'crm_contact', prospectId: options.prospectId };
    }

    if (options.eventLocationId) {
      return { type: 'event_contact', eventLocationId: options.eventLocationId };
    }

    if (options.associationType === 'customer') {
      return { type: 'customer' };
    }

    // Auto-detection based on contact data
    if (contactData.company) {
      // Try to find existing client
      const existingClient = await this.findClientByName(contactData.company);
      if (existingClient) {
        return { type: 'client_contact', clientId: existingClient.id };
      }

      // Try to find existing prospect
      const existingProspect = await this.findProspectByName(contactData.company);
      if (existingProspect) {
        return { type: 'crm_contact', prospectId: existingProspect.id };
      }

      // Create new prospect if company provided but no match found
      if (options.createNewClient) {
        const newClient = await this.createNewClient(contactData.company, options.newClientData);
        return { type: 'client_contact', clientId: newClient.id };
      } else {
        const newProspect = await this.createNewProspect(contactData.company);
        return { type: 'crm_contact', prospectId: newProspect.id };
      }
    }

    // Default to customer if no company association
    return { type: 'customer' };
  }

  /**
   * Save as client contact
   */
  async saveAsClientContact(contactData, association) {
    const { data, error } = await supabase
      .from('client_contacts')
      .insert({
        client_id: association.clientId,
        first_name: contactData.firstName,
        last_name: contactData.lastName,
        position: contactData.title,
        email: contactData.email,
        cell_phone: contactData.phone,
        notes: contactData.notes,
        primary_contact: false,
        receives_notifications: true,
        active: true
      })
      .select(`
        *,
        client:clients(id, name, display_name, type)
      `)
      .single();

    if (error) throw error;

    return {
      ...data,
      type: 'client_contact',
      fullName: contactData.fullName,
      source: contactData.source
    };
  }

  /**
   * Save as CRM contact (prospect)
   */
  async saveAsCRMContact(contactData, association) {
    const { data, error } = await supabase
      .from('contacts')
      .insert({
        prospect_id: association.prospectId,
        first_name: contactData.firstName,
        last_name: contactData.lastName,
        title: contactData.title,
        email: contactData.email,
        phone: contactData.phone,
        mobile: contactData.mobile,
        notes: contactData.notes,
        is_primary: false,
        preferred_contact_method: contactData.phone ? 'phone' : 'email'
      })
      .select(`
        *,
        prospect:prospects(id, company_name, stage)
      `)
      .single();

    if (error) throw error;

    return {
      ...data,
      type: 'crm_contact',
      fullName: contactData.fullName,
      source: contactData.source
    };
  }

  /**
   * Save as customer
   */
  async saveAsCustomer(contactData, association) {
    const { data, error } = await supabase
      .from('customers')
      .insert({
        name: contactData.fullName,
        email: contactData.email,
        phone: contactData.phone,
        preferred_contact_method: contactData.phone ? 'phone' : 'email',
        notes: contactData.notes,
        total_visits: 0,
        lifetime_value: 0
      })
      .select()
      .single();

    if (error) throw error;

    return {
      ...data,
      type: 'customer',
      fullName: contactData.fullName,
      source: contactData.source
    };
  }

  /**
   * Save as event contact (for event locations)
   */
  async saveAsEventContact(contactData, association) {
    // For now, save as customer with event location reference
    const customer = await this.saveAsCustomer(contactData, association);
    
    // Add event location reference in metadata
    await supabase
      .from('customers')
      .update({
        notes: `${customer.notes}\n\nEvent Location: ${association.eventLocationId}`.trim()
      })
      .eq('id', customer.id);

    return {
      ...customer,
      eventLocationId: association.eventLocationId
    };
  }

  /**
   * Find existing client by name
   */
  async findClientByName(companyName) {
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('id, name, display_name')
        .or(`name.ilike.%${companyName}%, display_name.ilike.%${companyName}%`)
        .eq('active', true)
        .limit(1)
        .single();

      return error ? null : data;
    } catch (error) {
      return null;
    }
  }

  /**
   * Find existing prospect by name
   */
  async findProspectByName(companyName) {
    try {
      const { data, error } = await supabase
        .from('prospects')
        .select('id, company_name')
        .ilike('company_name', `%${companyName}%`)
        .limit(1)
        .single();

      return error ? null : data;
    } catch (error) {
      return null;
    }
  }

  /**
   * Create new client
   */
  async createNewClient(companyName, clientData = {}) {
    const { data, error } = await supabase
      .from('clients')
      .insert({
        name: companyName,
        display_name: companyName,
        type: clientData.type || 'standard',
        active: true,
        ...clientData
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Create new prospect
   */
  async createNewProspect(companyName) {
    const { data, error } = await supabase
      .from('prospects')
      .insert({
        company_name: companyName,
        stage: 'lead',
        status: 'active',
        estimated_value: 0
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Log contact activity
   */
  async logContactActivity(contact, action) {
    try {
      await supabase
        .from('contact_activities')
        .insert({
          contact_id: contact.id,
          contact_type: contact.type,
          action,
          details: {
            source: contact.source,
            timestamp: new Date().toISOString()
          }
        });
    } catch (error) {
      logger.warn('Failed to log contact activity:', error);
    }
  }

  /**
   * Update existing contact
   */
  async updateContact(contactId, contactType, updates) {
    try {
      let table;
      switch (contactType) {
        case 'client_contact':
          table = 'client_contacts';
          break;
        case 'crm_contact':
          table = 'contacts';
          break;
        case 'customer':
          table = 'customers';
          break;
        default:
          throw new Error(`Unknown contact type: ${contactType}`);
      }

      const { data, error } = await supabase
        .from(table)
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('id', contactId)
        .select()
        .single();

      if (error) throw error;

      await this.logContactActivity({ id: contactId, type: contactType }, 'updated');
      return data;

    } catch (error) {
      logger.error('Error updating contact:', error);
      throw error;
    }
  }
}

export default new ContactSaveService();
