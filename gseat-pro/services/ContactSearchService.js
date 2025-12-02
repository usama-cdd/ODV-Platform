/**
 * ContactSearchService - Unified contact and client search for phone system
 * Searches across contacts, client_contacts, customers, and CRM prospects
 */

import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

class ContactSearchService {
  constructor() {
    this.searchCache = new Map();
    this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
  }

  /**
   * Unified search across all contact types
   * @param {string} query - Search query (name, phone, email)
   * @param {Object} options - Search options
   * @returns {Promise<Array>} Unified search results
   */
  async searchAll(query, options = {}) {
    try {
      const { limit = 20, includeInactive = false } = options;
      
      if (!query || query.trim().length < 2) {
        return [];
      }

      const searchQuery = query.trim();
      const cacheKey = `search_${searchQuery}_${JSON.stringify(options)}`;
      
      // Check cache
      if (this.searchCache.has(cacheKey)) {
        const cached = this.searchCache.get(cacheKey);
        if (Date.now() - cached.timestamp < this.cacheTimeout) {
          return cached.results;
        }
      }

      // Search all contact sources in parallel
      const [
        clientContacts,
        crmContacts, 
        customers,
        clients
      ] = await Promise.all([
        this.searchClientContacts(searchQuery, { limit, includeInactive }),
        this.searchCRMContacts(searchQuery, { limit }),
        this.searchCustomers(searchQuery, { limit }),
        this.searchClients(searchQuery, { limit, includeInactive })
      ]);

      // Combine and deduplicate results
      const allResults = [
        ...clientContacts,
        ...crmContacts,
        ...customers,
        ...clients
      ];

      // Sort by relevance (exact matches first, then partial)
      const sortedResults = this.sortByRelevance(allResults, searchQuery);
      const limitedResults = sortedResults.slice(0, limit);

      // Cache results
      this.searchCache.set(cacheKey, {
        results: limitedResults,
        timestamp: Date.now()
      });

      return limitedResults;

    } catch (error) {
      logger.error('Error in unified contact search:', error);
      return [];
    }
  }

  /**
   * Search client contacts (existing client contacts)
   */
  async searchClientContacts(query, options = {}) {
    try {
      const { limit = 10, includeInactive = false } = options;

      let supabaseQuery = supabase
        .from('client_contacts')
        .select(`
          *,
          client:clients(id, name, display_name, type, location)
        `)
        .or(`first_name.ilike.%${query}%,last_name.ilike.%${query}%,email.ilike.%${query}%,cell_phone.ilike.%${query}%,position.ilike.%${query}%`)
        .limit(limit);

      if (!includeInactive) {
        supabaseQuery = supabaseQuery.eq('active', true);
      }

      const { data, error } = await supabaseQuery;

      if (error) throw error;

      return (data || []).map(contact => ({
        id: contact.id,
        type: 'client_contact',
        name: `${contact.first_name} ${contact.last_name}`.trim(),
        firstName: contact.first_name,
        lastName: contact.last_name,
        email: contact.email,
        phone: contact.cell_phone,
        title: contact.position,
        company: contact.client?.display_name || contact.client?.name,
        companyType: contact.client?.type,
        location: contact.client?.location,
        isPrimary: contact.primary_contact,
        photoUrl: contact.photo_url,
        vehicleInfo: contact.vehicle_make ? {
          make: contact.vehicle_make,
          model: contact.vehicle_model,
          color: contact.vehicle_color,
          plate: contact.vehicle_plate
        } : null,
        clientId: contact.client_id,
        notes: contact.notes,
        active: contact.active,
        lastContact: null,
        source: 'Client Contact',
        searchScore: this.calculateSearchScore(query, contact)
      }));

    } catch (error) {
      logger.error('Error searching client contacts:', error);
      return [];
    }
  }

  /**
   * Search CRM contacts (prospects)
   */
  async searchCRMContacts(query, options = {}) {
    try {
      const { limit = 10 } = options;

      const { data, error } = await supabase
        .from('contacts')
        .select(`
          *,
          prospect:prospects(id, company_name, industry, stage, estimated_annual_value)
        `)
        .or(`first_name.ilike.%${query}%,last_name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%,mobile.ilike.%${query}%,title.ilike.%${query}%`)
        .limit(limit);

      if (error) throw error;

      return (data || []).map(contact => ({
        id: contact.id,
        type: 'crm_contact',
        name: `${contact.first_name} ${contact.last_name}`.trim(),
        firstName: contact.first_name,
        lastName: contact.last_name,
        email: contact.email,
        phone: contact.phone || contact.mobile,
        mobile: contact.mobile,
        title: contact.title,
        department: contact.department,
        company: contact.prospect?.company_name,
        companyType: 'prospect',
        industry: contact.prospect?.industry,
        salesStage: contact.prospect?.stage,
        estimatedValue: contact.prospect?.estimated_annual_value,
        decisionRole: contact.decision_role,
        isPrimary: contact.is_primary,
        preferredContactMethod: contact.preferred_contact_method,
        bestTimeToContact: contact.best_time_to_contact,
        linkedinUrl: contact.linkedin_url,
        prospectId: contact.prospect_id,
        notes: contact.notes,
        lastContact: null,
        source: 'CRM Prospect',
        searchScore: this.calculateSearchScore(query, contact)
      }));

    } catch (error) {
      logger.error('Error searching CRM contacts:', error);

      // Log specific database column errors for debugging
      if (error.code === '42703') {
        logger.error('Database column error - check schema:', {
          error: error.message,
          hint: 'Verify column names in prospects table',
          query: 'CRM contact search'
        });
      }

      return [];
    }
  }

  /**
   * Search customers (end users)
   */
  async searchCustomers(query, options = {}) {
    try {
      const { limit = 10 } = options;

      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .or(`name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`)
        .limit(limit);

      if (error) throw error;

      return (data || []).map(customer => ({
        id: customer.id,
        type: 'customer',
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        preferredContactMethod: customer.preferred_contact_method,
        totalVisits: customer.total_visits,
        lifetimeValue: customer.lifetime_value,
        averageTip: customer.average_tip,
        lastVisit: customer.last_visit_at,
        notes: customer.notes,
        lastContact: customer.last_visit_at,
        source: 'Customer',
        searchScore: this.calculateSearchScore(query, customer)
      }));

    } catch (error) {
      logger.error('Error searching customers:', error);
      return [];
    }
  }

  /**
   * Search clients (companies)
   */
  async searchClients(query, options = {}) {
    try {
      const { limit = 10, includeInactive = false } = options;

      let supabaseQuery = supabase
        .from('clients')
        .select('*')
        .or(`name.ilike.%${query}%,display_name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`)
        .limit(limit);

      if (!includeInactive) {
        supabaseQuery = supabaseQuery.eq('active', true);
      }

      const { data, error } = await supabaseQuery;

      if (error) throw error;

      return (data || []).map(client => ({
        id: client.id,
        type: 'client',
        name: client.display_name || client.name,
        company: client.display_name || client.name,
        companyType: client.type,
        email: client.email,
        phone: client.phone,
        website: client.website,
        location: client.location,
        serviceTypes: client.service_types,
        active: client.active,
        lastEvent: client.last_event_at,
        notes: client.attributes?.notes,
        lastContact: client.last_event_at,
        source: 'Client Company',
        searchScore: this.calculateSearchScore(query, client)
      }));

    } catch (error) {
      logger.error('Error searching clients:', error);
      return [];
    }
  }

  /**
   * Calculate search relevance score
   */
  calculateSearchScore(query, record) {
    const searchTerm = query.toLowerCase();
    let score = 0;

    // Exact matches get highest score
    const fields = [
      record.name || '',
      record.first_name || '',
      record.last_name || '',
      record.email || '',
      record.phone || '',
      record.cell_phone || '',
      record.display_name || ''
    ];

    fields.forEach(field => {
      const fieldValue = (field || '').toLowerCase();
      if (fieldValue === searchTerm) {
        score += 100;
      } else if (fieldValue.startsWith(searchTerm)) {
        score += 50;
      } else if (fieldValue.includes(searchTerm)) {
        score += 25;
      }
    });

    return score;
  }

  /**
   * Sort results by relevance
   */
  sortByRelevance(results, query) {
    return results.sort((a, b) => {
      // Primary sort by search score
      if (b.searchScore !== a.searchScore) {
        return b.searchScore - a.searchScore;
      }

      // Secondary sort by type priority
      const typePriority = {
        'client_contact': 4,
        'customer': 3,
        'client': 2,
        'crm_contact': 1
      };

      const aPriority = typePriority[a.type] || 0;
      const bPriority = typePriority[b.type] || 0;

      if (bPriority !== aPriority) {
        return bPriority - aPriority;
      }

      // Tertiary sort by name
      return (a.name || '').localeCompare(b.name || '');
    });
  }

  /**
   * Clear search cache
   */
  clearCache() {
    this.searchCache.clear();
  }

  /**
   * Get contact by ID and type
   */
  async getContactById(id, type) {
    try {
      let table, select;

      switch (type) {
        case 'client_contact':
          table = 'client_contacts';
          select = `*, client:clients(*)`;
          break;
        case 'crm_contact':
          table = 'contacts';
          select = `*, prospect:prospects(*)`;
          break;
        case 'customer':
          table = 'customers';
          select = '*';
          break;
        case 'client':
          table = 'clients';
          select = '*';
          break;
        default:
          throw new Error(`Unknown contact type: ${type}`);
      }

      const { data, error } = await supabase
        .from(table)
        .select(select)
        .eq('id', id)
        .single();

      if (error) throw error;
      return data;

    } catch (error) {
      logger.error('Error getting contact by ID:', error);
      return null;
    }
  }
}

export default new ContactSearchService();
