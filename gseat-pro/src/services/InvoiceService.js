/**
 * Invoice Service for GSEAT Pro
 * Handles invoice creation and email delivery
 *
 * Flow:
 * 1. Check badge permissions (via BadgeAuthService)
 * 2. Create invoice in client_invoices table
 * 3. Link to service_weeks table
 * 4. Send email via Edge Function
 */

import { supabase } from '../../utils/supabase';

class InvoiceService {
  /**
   * Create and send invoice for a client's service week
   * @param {Object} params - Invoice parameters
   * @param {string} params.clientId - Client UUID
   * @param {number} params.weekNumber - Week number (1-52)
   * @param {number} params.year - Year (2024, 2025, etc.)
   * @param {string} params.weekStartDate - ISO date string
   * @param {string} params.weekEndDate - ISO date string
   * @param {number} params.totalAmount - Total invoice amount
   * @param {number} params.assignmentCount - Number of assignments
   * @param {number} params.totalHours - Total hours worked
   * @param {string} params.sentBy - Valet ID who sent the invoice
   * @param {string[]} params.assignmentIds - Array of assignment UUIDs
   * @returns {Promise<Object>} Created invoice with email status
   */
  static async createAndSendInvoice({
    clientId,
    weekNumber,
    year,
    weekStartDate,
    weekEndDate,
    totalAmount,
    assignmentCount,
    totalHours,
    sentBy,
    assignmentIds = []
  }) {
    try {
      // Step 1: Create invoice record
      const { data: invoice, error: invoiceError } = await supabase
        .from('client_invoices')
        .insert({
          client_id: clientId,
          week_number: weekNumber,
          year: year,
          week_start_date: weekStartDate,
          week_end_date: weekEndDate,
          total_amount: totalAmount,
          assignment_count: assignmentCount,
          total_hours: totalHours,
          status: 'sent',
          sent_at: new Date().toISOString(),
          sent_by: sentBy,
          metadata: {
            created_from: 'mobile',
            assignment_ids: assignmentIds,
            device: 'gseat-pro'
          }
        })
        .select()
        .single();

      if (invoiceError) throw invoiceError;

      console.log('✅ Invoice created:', invoice.id);

      // Step 2: Link invoice to service_weeks
      const serviceWeekId = `${clientId}-${year}-W${String(weekNumber).padStart(2, '0')}`;

      const { error: updateError } = await supabase
        .from('service_weeks')
        .update({
          invoice_id: invoice.id,
          invoice_status: 'sent',
          invoice_sent_date: new Date().toISOString().split('T')[0]
        })
        .eq('id', serviceWeekId);

      if (updateError) {
        console.warn('Could not link to service_weeks:', updateError);
        // Don't fail - service_week might not exist yet
      }

      // Step 3: Send email via Edge Function
      const emailResult = await this.sendInvoiceEmail(invoice.id);

      return {
        invoice,
        emailSent: emailResult.success,
        emailError: emailResult.error || null
      };

    } catch (error) {
      console.error('Error creating and sending invoice:', error);
      throw error;
    }
  }

  /**
   * Send invoice email via Edge Function
   * @param {string} invoiceId - Invoice UUID
   * @returns {Promise<Object>} Email send result
   */
  static async sendInvoiceEmail(invoiceId) {
    try {
      const { data, error } = await supabase.functions.invoke(
        'send-invoice-email',
        {
          body: { invoiceId }
        }
      );

      if (error) {
        console.error('Failed to send invoice email:', error);
        return { success: false, error: error.message };
      }

      console.log('✅ Invoice email sent:', data);
      return { success: true, data };

    } catch (error) {
      console.error('Error sending invoice email:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get invoice with full details (client, assignments)
   * @param {string} invoiceId - Invoice UUID
   * @returns {Promise<Object>} Invoice details
   */
  static async getInvoiceDetails(invoiceId) {
    try {
      const { data, error } = await supabase
        .from('client_invoices')
        .select(`
          *,
          client:clients(display_name, name, billing_email, billing_model)
        `)
        .eq('id', invoiceId)
        .single();

      if (error) throw error;

      // Fetch assignments if we have IDs in metadata
      const assignmentIds = data.metadata?.assignment_ids || [];
      if (assignmentIds.length > 0) {
        const { data: assignments } = await supabase
          .from('assignments')
          .select(`
            *,
            valet:valets!assignments_valet_id_fkey(display_name, first_name, last_name)
          `)
          .in('id', assignmentIds)
          .order('shift_date', { ascending: true });

        data.assignments = assignments || [];
      }

      return data;

    } catch (error) {
      console.error('Error fetching invoice details:', error);
      throw error;
    }
  }

  /**
   * Get all invoices for a client
   * @param {string} clientId - Client UUID
   * @param {Object} options - Query options
   * @param {number} options.limit - Max results (default 50)
   * @param {string} options.status - Filter by status
   * @returns {Promise<Array>} List of invoices
   */
  static async getClientInvoices(clientId, { limit = 50, status = null } = {}) {
    try {
      let query = supabase
        .from('client_invoices')
        .select('*')
        .eq('client_id', clientId)
        .order('sent_at', { ascending: false })
        .limit(limit);

      if (status) {
        query = query.eq('status', status);
      }

      const { data, error } = await query;
      if (error) throw error;

      return data || [];

    } catch (error) {
      console.error('Error fetching client invoices:', error);
      throw error;
    }
  }

  /**
   * Resend an existing invoice email
   * @param {string} invoiceId - Invoice UUID
   * @returns {Promise<Object>} Email send result
   */
  static async resendInvoice(invoiceId) {
    try {
      // Verify invoice exists
      const { data: invoice, error } = await supabase
        .from('client_invoices')
        .select('id, client_id')
        .eq('id', invoiceId)
        .single();

      if (error) throw error;

      // Send email
      const emailResult = await this.sendInvoiceEmail(invoiceId);

      // Update resent timestamp if successful
      if (emailResult.success) {
        await supabase
          .from('client_invoices')
          .update({
            email_sent_at: new Date().toISOString(),
            metadata: {
              ...invoice.metadata,
              last_resent_at: new Date().toISOString()
            }
          })
          .eq('id', invoiceId);
      }

      return emailResult;

    } catch (error) {
      console.error('Error resending invoice:', error);
      throw error;
    }
  }
}

export default InvoiceService;
