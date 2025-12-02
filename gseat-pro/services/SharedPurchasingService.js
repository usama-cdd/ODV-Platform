/**
 * Shared Purchasing Service Adapter for GSEAT Pro
 * Uses the shared purchasing service logic with mobile-compatible imports
 */

import { supabase } from '../utils/supabase';

export class PurchasingService {
  constructor() {
    this.requestsTable = 'equipment_purchase_requests';
    this.catalogTable = 'equipment_catalog';
  }

  // Purchase Request Status
  static STATUSES = {
    PENDING: 'pending',
    FINANCE_REVIEW: 'finance_review',
    APPROVED: 'approved',
    ORDERED: 'ordered',
    DELIVERED: 'delivered',
    REJECTED: 'rejected'
  };

  // Badge levels for purchasing authority
  static PURCHASE_AUTHORITY = {
    MANAGER: { maxAmount: 500, autoApprove: true, canApprove: true },
    DISTRICT_MANAGER: { maxAmount: 2000, autoApprove: true, canApprove: true },
    REGIONAL_MANAGER: { maxAmount: 5000, autoApprove: true, canApprove: true },
    OPERATIONS: { maxAmount: 10000, autoApprove: false, canApprove: true },
    FINANCE: { maxAmount: Infinity, autoApprove: true, canApprove: true }
  };

  /**
   * Check if user has purchasing authority for amount
   */
  async checkPurchaseAuthority(userId, amount = 0) {
    try {
      const { data: userBadges, error } = await supabase
        .from('badge_assignments')
        .select(`
          badge_type,
          assignment_context,
          badge_definitions (
            name,
            category
          )
        `)
        .eq('user_id', userId)
        .eq('is_active', true);

      if (error) throw error;

      let highestAuthority = { 
        maxAmount: 0, 
        autoApprove: false, 
        canApprove: false,
        limit: 0
      };

      if (userBadges && userBadges.length > 0) {
        userBadges.forEach(badge => {
          const badgeName = badge.badge_definitions?.name || badge.badge_type;
          const authority = PurchasingService.PURCHASE_AUTHORITY[badgeName];
          if (authority && authority.maxAmount > highestAuthority.maxAmount) {
            highestAuthority = {
              maxAmount: authority.maxAmount,
              autoApprove: authority.autoApprove,
              canApprove: authority.canApprove,
              limit: authority.maxAmount,
              requiresFinanceApproval: amount > authority.maxAmount
            };
          }
        });
      }

      return highestAuthority;
    } catch (error) {
      console.error('Error checking purchase authority:', error);
      return { 
        maxAmount: 0, 
        autoApprove: false, 
        canApprove: false,
        limit: 0,
        error: error.message
      };
    }
  }

  /**
   * Create purchase request
   */
  async createPurchaseRequest(requestData) {
    try {
      // Check user's purchase authority
      const authority = await this.checkPurchaseAuthority(
        requestData.requestedBy, 
        requestData.totalAmount
      );

      const request = {
        requested_by: requestData.requestedBy,
        location_id: requestData.locationId,
        client_id: requestData.clientId,
        items: requestData.items,
        total_amount: requestData.totalAmount,
        justification: requestData.justification,
        urgency: requestData.urgency || 'normal',
        status: authority.autoApprove ? PurchasingService.STATUSES.APPROVED : PurchasingService.STATUSES.PENDING,
        requires_finance_approval: authority.requiresFinanceApproval,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from(this.requestsTable)
        .insert(request)
        .select()
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  /**
   * Get purchase requests
   */
  async getPurchaseRequests(filters = {}) {
    try {
      let query = supabase
        .from(this.requestsTable)
        .select(`
          *,
          requester:users(id, display_name, email),
          location:locations(name),
          client:clients(name)
        `);

      if (filters.status) {
        query = query.eq('status', filters.status);
      }

      if (filters.requestedBy) {
        query = query.eq('requested_by', filters.requestedBy);
      }

      if (filters.locationId) {
        query = query.eq('location_id', filters.locationId);
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      return { data: [], error: error.message };
    }
  }

  /**
   * Get purchase request by ID
   */
  async getPurchaseRequestById(requestId) {
    try {
      const { data, error } = await supabase
        .from(this.requestsTable)
        .select(`
          *,
          requester:users(id, display_name, email),
          location:locations(name),
          client:clients(name)
        `)
        .eq('id', requestId)
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  /**
   * Approve purchase request
   */
  async approvePurchaseRequest(requestId, approvedBy, notes = '') {
    try {
      const { data, error } = await supabase
        .from(this.requestsTable)
        .update({
          status: PurchasingService.STATUSES.APPROVED,
          approved_by: approvedBy,
          approved_at: new Date().toISOString(),
          approval_notes: notes,
          updated_at: new Date().toISOString()
        })
        .eq('id', requestId)
        .select()
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  /**
   * Reject purchase request
   */
  async rejectPurchaseRequest(requestId, rejectedBy, reason = '') {
    try {
      const { data, error } = await supabase
        .from(this.requestsTable)
        .update({
          status: PurchasingService.STATUSES.REJECTED,
          rejected_by: rejectedBy,
          rejected_at: new Date().toISOString(),
          rejection_reason: reason,
          updated_at: new Date().toISOString()
        })
        .eq('id', requestId)
        .select()
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  /**
   * Update purchase request status
   */
  async updatePurchaseRequestStatus(requestId, status, notes = '') {
    try {
      const { data, error } = await supabase
        .from(this.requestsTable)
        .update({
          status,
          status_notes: notes,
          updated_at: new Date().toISOString()
        })
        .eq('id', requestId)
        .select()
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  /**
   * Get equipment catalog
   */
  async getEquipmentCatalog(filters = {}) {
    try {
      let query = supabase
        .from(this.catalogTable)
        .select('*');

      if (filters.category) {
        query = query.eq('category', filters.category);
      }

      if (filters.equipment_type) {
        query = query.eq('equipment_type', filters.equipment_type);
      }

      if (filters.is_preferred) {
        query = query.eq('is_preferred', true);
      }

      const { data, error } = await query.order('is_preferred', { ascending: false });

      if (error) throw error;
      return { data: data || [], error: null };
    } catch (error) {
      return { data: [], error: error.message };
    }
  }
}

export default new PurchasingService();
