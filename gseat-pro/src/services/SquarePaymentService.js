// Migrated from Firebase to pure Supabase
/**
 * Square Payment Service for GSeat Pro
 * Handles in-person and mobile payment processing for valet operations
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import supabaseService from '../../services/supabase/SupabaseService';
import { NativeModules, Platform, Alert } from 'react-native';

// Square Reader SDK (needs native module setup)
const { SquareReaderSDK } = NativeModules;

class SquarePaymentService {
  constructor() {
    this.isInitialized = false;
    this.authToken = null;
    this.locationId = null;
    this.isProduction = false;
    
    // Square API endpoints
    this.baseURL = 'https://connect.squareup.com/v2';
    this.sandboxURL = 'https://connect.squareupsandbox.com/v2';
  }

  /**
   * Initialize Square SDK with credentials
   */
  async initialize() {
    try {
      // Get stored credentials
      const credentials = await AsyncStorage.getItem('square_credentials');
      if (!credentials) {
        throw new Error('Square credentials not configured');
      }

      const { accessToken, locationId, environment } = JSON.parse(credentials);
      
      this.authToken = accessToken;
      this.locationId = locationId;
      this.isProduction = environment === 'production';

      // Initialize Square Reader SDK for card present payments
      if (SquareReaderSDK) {
        await SquareReaderSDK.initialize({
          applicationId: this.isProduction ? 
            'sq0idp-YOUR_PRODUCTION_APP_ID' : 
            'sandbox-sq0idb-YOUR_SANDBOX_APP_ID'
        });
        
        // Authorize with access token
        await SquareReaderSDK.authorize({
          authCode: accessToken
        });
        
        this.isInitialized = true;
        console.log('✅ Square SDK initialized successfully');
      } else {
        console.warn('Square Reader SDK not available - card present payments disabled');
      }

      return true;
    } catch (error) {
      console.error('Failed to initialize Square:', error);
      return false;
    }
  }

  /**
   * Process payment for valet service
   */
  async processPayment(paymentData) {
    try {
      const {
        amount,
        currency = 'USD',
        clientId,
        assignmentId,
        paymentMethod = 'card_present',
        tipAmount = 0,
        note = ''
      } = paymentData;

      if (!this.isInitialized && paymentMethod === 'card_present') {
        await this.initialize();
      }

      let result;
      
      switch (paymentMethod) {
        case 'card_present':
          result = await this.processCardPresentPayment(amount, tipAmount, note);
          break;
        case 'manual':
          result = await this.processManualCardEntry(amount, tipAmount, note);
          break;
        case 'cash':
          result = await this.processCashPayment(amount, tipAmount, note);
          break;
        case 'invoice':
          result = await this.createInvoicePayment(amount, clientId, note);
          break;
        default:
          throw new Error('Unsupported payment method');
      }

      // Record payment in Firestore
      await this.recordPayment({
        ...result,
        clientId,
        assignmentId,
        paymentMethod,
        processedAt: new Date().toISOString()
      });

      return result;
    } catch (error) {
      console.error('Payment processing failed:', error);
      throw error;
    }
  }

  /**
   * Process card present payment using Square Reader
   */
  async processCardPresentPayment(amount, tipAmount, note) {
    try {
      if (!SquareReaderSDK) {
        throw new Error('Square Reader not available');
      }

      // Start checkout flow
      const checkoutParams = {
        amountMoney: {
          amount: Math.round((amount + tipAmount) * 100), // Convert to cents
          currency: 'USD'
        },
        skipReceipt: false,
        collectSignature: amount > 25.00,
        allowSplitTender: false,
        note: note || 'Valet service payment',
        tipSettings: {
          showCustomTipField: true,
          showSeparateTipScreen: tipAmount === 0,
          tipPercentages: [15, 18, 20, 25]
        }
      };

      const result = await SquareReaderSDK.startCheckout(checkoutParams);
      
      return {
        success: true,
        transactionId: result.transactionId,
        amount: amount,
        tipAmount: result.tipMoney?.amount / 100 || tipAmount,
        totalAmount: result.totalMoney.amount / 100,
        cardDetails: result.cardDetails,
        receiptUrl: result.receiptUrl
      };
    } catch (error) {
      if (error.code === 'CANCELED') {
        throw new Error('Payment canceled by customer');
      }
      throw error;
    }
  }

  /**
   * Process manual card entry payment
   */
  async processManualCardEntry(amount, tipAmount, note) {
    try {
      const apiURL = this.isProduction ? this.baseURL : this.sandboxURL;
      
      // This would integrate with Square's Card-Not-Present API
      // Requires PCI compliance for handling card data
      const response = await fetch(`${apiURL}/payments`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
          'Content-Type': 'application/json',
          'Square-Version': '2024-01-17'
        },
        body: JSON.stringify({
          source_id: 'cnon:card-nonce-from-square-form',
          amount_money: {
            amount: Math.round((amount + tipAmount) * 100),
            currency: 'USD'
          },
          location_id: this.locationId,
          note: note || 'Valet service payment'
        })
      });

      const data = await response.json();
      
      if (data.errors) {
        throw new Error(data.errors[0].detail);
      }

      return {
        success: true,
        transactionId: data.payment.id,
        amount: amount,
        tipAmount: tipAmount,
        totalAmount: (amount + tipAmount),
        status: data.payment.status,
        receiptUrl: data.payment.receipt_url
      };
    } catch (error) {
      console.error('Manual card entry failed:', error);
      throw error;
    }
  }

  /**
   * Process cash payment
   */
  async processCashPayment(amount, tipAmount, note) {
    try {
      // Cash payments are recorded but not processed through Square
      const cashPayment = {
        success: true,
        transactionId: `CASH_${Date.now()}`,
        amount: amount,
        tipAmount: tipAmount,
        totalAmount: (amount + tipAmount),
        paymentMethod: 'cash',
        note: note || 'Cash payment for valet service'
      };

      // Record in Square for reporting (optional)
      if (this.authToken) {
        await this.recordCashSale(cashPayment);
      }

      return cashPayment;
    } catch (error) {
      console.error('Cash payment recording failed:', error);
      throw error;
    }
  }

  /**
   * Create invoice for deferred payment
   */
  async createInvoicePayment(amount, clientId, note) {
    try {
      const apiURL = this.isProduction ? this.baseURL : this.sandboxURL;
      
      // Get client details from Firestore
      const clientDoc = await firestore
        .collection('clients')
        .doc(clientId)
        .get();
      
      if (!clientDoc.exists) {
        throw new Error('Client not found');
      }

      const clientData = clientDoc.data;

      // Create invoice via Square API
      const response = await fetch(`${apiURL}/invoices`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
          'Content-Type': 'application/json',
          'Square-Version': '2024-01-17'
        },
        body: JSON.stringify({
          invoice: {
            location_id: this.locationId,
            delivery_method: 'EMAIL',
            payment_requests: [{
              request_method: 'EMAIL',
              request_type: 'BALANCE'
            }],
            invoice_number: `INV-${Date.now()}`,
            title: 'Valet Service Invoice',
            description: note || 'Professional valet parking services',
            primary_recipient: {
              customer_id: clientData.squareCustomerId || null,
              given_name: clientData.contactFirstName,
              family_name: clientData.contactLastName,
              email_address: clientData.email,
              phone_number: clientData.phone
            },
            payment_requests: [{
              request_type: 'BALANCE',
              due_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
            }],
            accepted_payment_methods: {
              card: true,
              square_gift_card: false,
              bank_account: true,
              buy_now_pay_later: false
            }
          }
        })
      });

      const data = await response.json();
      
      if (data.errors) {
        throw new Error(data.errors[0].detail);
      }

      // Send the invoice
      await this.sendInvoice(data.invoice.id);

      return {
        success: true,
        invoiceId: data.invoice.id,
        invoiceNumber: data.invoice.invoice_number,
        amount: amount,
        status: 'invoice_sent',
        publicUrl: data.invoice.public_url,
        paymentMethod: 'invoice'
      };
    } catch (error) {
      console.error('Invoice creation failed:', error);
      throw error;
    }
  }

  /**
   * Send invoice to customer
   */
  async sendInvoice(invoiceId) {
    try {
      const apiURL = this.isProduction ? this.baseURL : this.sandboxURL;
      
      const response = await fetch(`${apiURL}/invoices/${invoiceId}/send`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
          'Content-Type': 'application/json',
          'Square-Version': '2024-01-17'
        },
        body: JSON.stringify({
          request_method: 'EMAIL'
        })
      });

      const data = await response.json();
      
      if (data.errors) {
        console.error('Failed to send invoice:', data.errors);
      }

      return data.invoice;
    } catch (error) {
      console.error('Invoice sending failed:', error);
      throw error;
    }
  }

  /**
   * Record cash sale in Square for reporting
   */
  async recordCashSale(cashPayment) {
    try {
      const apiURL = this.isProduction ? this.baseURL : this.sandboxURL;
      
      const response = await fetch(`${apiURL}/cash-drawers/shifts/current/cash-payments`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
          'Content-Type': 'application/json',
          'Square-Version': '2024-01-17'
        },
        body: JSON.stringify({
          amount_money: {
            amount: Math.round(cashPayment.totalAmount * 100),
            currency: 'USD'
          },
          note: cashPayment.note
        })
      });

      return response.json();
    } catch (error) {
      console.error('Cash recording failed:', error);
      // Non-critical error, continue
    }
  }

  /**
   * Record payment in Supabase and aggregate sales in assignments table
   * Replaces old Firebase implementation
   */
  async recordPayment(paymentData) {
    try {
      const { assignmentId, amount, tipAmount = 0, paymentMethod, transactionId, ticketId } = paymentData;
      const totalAmount = amount + tipAmount;

      console.log(`[Payment] Recording: $${totalAmount} (${paymentMethod}) for assignment ${assignmentId}`);

      // Get current sales totals from assignment
      const { data: assignment, error: fetchError } = await supabaseService.client
        .from('assignments')
        .select('sales_amount, cash_sales, credit_sales')
        .eq('id', assignmentId)
        .single();

      if (fetchError) {
        console.error('[Payment] Failed to fetch assignment:', fetchError);
        // Queue for offline sync
        await this.queueOfflinePayment(paymentData);
        throw fetchError;
      }

      // Calculate new sales totals
      const currentSales = parseFloat(assignment?.sales_amount || 0);
      const currentCash = parseFloat(assignment?.cash_sales || 0);
      const currentCredit = parseFloat(assignment?.credit_sales || 0);

      const updates = {
        sales_amount: currentSales + totalAmount,
        updated_at: new Date().toISOString()
      };

      // Track cash vs credit separately
      if (paymentMethod === 'cash') {
        updates.cash_sales = currentCash + totalAmount;
      } else if (paymentMethod === 'card_present' || paymentMethod === 'manual') {
        updates.credit_sales = currentCredit + totalAmount;
      }

      console.log(`[Payment] Aggregating: $${currentSales} + $${totalAmount} = $${updates.sales_amount}`);

      // Update assignment sales totals
      const { error: updateError } = await supabaseService.client
        .from('assignments')
        .update(updates)
        .eq('id', assignmentId);

      if (updateError) {
        console.error('[Payment] Failed to update assignment sales:', updateError);
        // Queue for offline sync
        await this.queueOfflinePayment(paymentData);
        throw updateError;
      }

      // Create audit record in ticket_payments table
      const { data: paymentRecord, error: paymentError } = await supabaseService.client
        .from('ticket_payments')
        .insert({
          assignment_id: assignmentId,
          ticket_id: ticketId || null,
          amount: amount,
          tip_amount: tipAmount,
          payment_method: paymentMethod,
          square_transaction_id: transactionId || null,
          square_response: paymentData.cardDetails || null,
          created_at: new Date().toISOString(),
          synced_at: new Date().toISOString()
        })
        .select()
        .single();

      if (paymentError) {
        console.warn('[Payment] Audit record failed (non-blocking):', paymentError);
      }

      console.log(`✅ [Payment] Recorded: $${totalAmount}, New sales total: $${updates.sales_amount}`);

      return {
        success: true,
        payment_id: paymentRecord?.id || transactionId,
        assignment_id: assignmentId,
        new_sales_total: updates.sales_amount,
        cash_total: updates.cash_sales || currentCash,
        credit_total: updates.credit_sales || currentCredit
      };

    } catch (error) {
      console.error('❌ [Payment] Failed to record payment:', error);

      // Queue for retry when back online
      await this.queueOfflinePayment(paymentData);

      throw error;
    }
  }

  /**
   * Queue payment for sync when back online
   * Handles offline mode gracefully
   */
  async queueOfflinePayment(paymentData) {
    try {
      const queue = await AsyncStorage.getItem('offline_payment_queue');
      const payments = queue ? JSON.parse(queue) : [];

      payments.push({
        ...paymentData,
        queued_at: new Date().toISOString(),
        retry_count: 0
      });

      await AsyncStorage.setItem('offline_payment_queue', JSON.stringify(payments));
      console.log('💾 [Payment] Queued for offline sync:', paymentData.assignmentId);

      return true;
    } catch (error) {
      console.error('❌ [Payment] Failed to queue offline payment:', error);
      return false;
    }
  }

  /**
   * Process queued payments when back online
   * Call this on app resume or network reconnect
   */
  async processOfflineQueue() {
    try {
      const queue = await AsyncStorage.getItem('offline_payment_queue');
      if (!queue) return { processed: 0, failed: 0 };

      const payments = JSON.parse(queue);
      console.log(`📤 [Payment] Processing ${payments.length} offline payments...`);

      let processed = 0;
      let failed = 0;
      const failedPayments = [];

      for (const payment of payments) {
        try {
          await this.recordPayment(payment);
          processed++;
          console.log(`✅ [Payment] Synced offline payment: ${payment.assignmentId}`);
        } catch (error) {
          console.error(`❌ [Payment] Failed to sync:`, error);
          failed++;

          // Keep for retry if not too many attempts
          if ((payment.retry_count || 0) < 3) {
            failedPayments.push({
              ...payment,
              retry_count: (payment.retry_count || 0) + 1
            });
          } else {
            console.error(`❌ [Payment] Max retries reached, dropping:`, payment.assignmentId);
          }
        }
      }

      // Update queue with only failed payments
      if (failedPayments.length > 0) {
        await AsyncStorage.setItem('offline_payment_queue', JSON.stringify(failedPayments));
      } else {
        await AsyncStorage.removeItem('offline_payment_queue');
      }

      console.log(`✅ [Payment] Queue processed: ${processed} synced, ${failed} failed`);

      return { processed, failed, remaining: failedPayments.length };

    } catch (error) {
      console.error('❌ [Payment] Failed to process offline queue:', error);
      return { processed: 0, failed: 0, error: error.message };
    }
  }

  /**
   * Get offline queue status (for UI display)
   */
  async getOfflineQueueStatus() {
    try {
      const queue = await AsyncStorage.getItem('offline_payment_queue');
      if (!queue) return { count: 0, total_amount: 0 };

      const payments = JSON.parse(queue);
      const totalAmount = payments.reduce((sum, p) => sum + (p.amount + (p.tipAmount || 0)), 0);

      return {
        count: payments.length,
        total_amount: totalAmount,
        payments: payments.map(p => ({
          assignment_id: p.assignmentId,
          amount: p.amount + (p.tipAmount || 0),
          method: p.paymentMethod,
          queued_at: p.queued_at
        }))
      };
    } catch (error) {
      console.error('[Payment] Failed to get queue status:', error);
      return { count: 0, total_amount: 0 };
    }
  }

  /**
   * Get payment history for an assignment or client
   * Migrated to Supabase
   */
  async getPaymentHistory(assignmentId = null, clientId = null, limit = 20) {
    try {
      let query = supabaseService.client
        .from('ticket_payments')
        .select(`
          *,
          assignments!inner(
            id,
            client_id,
            valet_id,
            date,
            clients(name),
            valets(name)
          ),
          tickets(
            ticket_number,
            vehicle_make,
            vehicle_model
          )
        `)
        .order('created_at', { ascending: false })
        .limit(limit);

      // Filter by assignment or client
      if (assignmentId) {
        query = query.eq('assignment_id', assignmentId);
      } else if (clientId) {
        query = query.eq('assignments.client_id', clientId);
      }

      const { data, error } = await query;

      if (error) {
        throw error;
      }

      return data.map(payment => ({
        id: payment.id,
        assignment_id: payment.assignment_id,
        ticket_id: payment.ticket_id,
        ticket_number: payment.tickets?.ticket_number,
        amount: payment.amount,
        tip_amount: payment.tip_amount,
        total_amount: payment.total_amount,
        payment_method: payment.paymentMethod,
        square_transaction_id: payment.square_transaction_id,
        client_name: payment.assignments?.clients?.name,
        valet_name: payment.assignments?.valets?.name,
        vehicle: payment.tickets ? `${payment.tickets.vehicle_make} ${payment.tickets.vehicle_model}` : null,
        created_at: payment.created_at,
        synced_at: payment.synced_at
      }));

    } catch (error) {
      console.error('[Payment] Failed to get payment history:', error);
      throw error;
    }
  }

  /**
   * Process refund
   * Migrated to Supabase
   */
  async processRefund(paymentId, amount, reason) {
    try {
      const apiURL = this.isProduction ? this.baseURL : this.sandboxURL;

      console.log(`[Refund] Processing refund: $${amount} for payment ${paymentId}`);

      // Get original payment from Supabase
      const { data: payment, error: fetchError } = await supabaseService.client
        .from('ticket_payments')
        .select('*, assignments!inner(id, sales_amount, cash_sales, credit_sales)')
        .eq('id', paymentId)
        .single();

      if (fetchError || !payment) {
        throw new Error('Payment not found');
      }

      const assignment = payment.assignments;

      // Process refund through Square
      const response = await fetch(`${apiURL}/refunds`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
          'Content-Type': 'application/json',
          'Square-Version': '2024-01-17'
        },
        body: JSON.stringify({
          payment_id: payment.square_transaction_id,
          amount_money: {
            amount: Math.round(amount * 100),
            currency: 'USD'
          },
          reason: reason || 'Customer requested refund'
        })
      });

      const data = await response.json();

      if (data.errors) {
        throw new Error(data.errors[0].detail);
      }

      console.log(`[Refund] Square refund processed: ${data.refund.id}`);

      // Update assignment sales totals (subtract refund)
      const salesUpdates = {
        sales_amount: parseFloat(assignment.sales_amount || 0) - amount,
        updated_at: new Date().toISOString()
      };

      // Subtract from correct payment type
      if (payment.payment_method === 'cash') {
        salesUpdates.cash_sales = parseFloat(assignment.cash_sales || 0) - amount;
      } else {
        salesUpdates.credit_sales = parseFloat(assignment.credit_sales || 0) - amount;
      }

      const { error: assignmentError } = await supabaseService.client
        .from('assignments')
        .update(salesUpdates)
        .eq('id', assignment.id);

      if (assignmentError) {
        console.error('[Refund] Failed to update assignment sales:', assignmentError);
      }

      // Create refund audit record
      const { error: refundError } = await supabaseService.client
        .from('ticket_payments')
        .insert({
          assignment_id: assignment.id,
          ticket_id: payment.ticket_id,
          amount: -amount, // Negative for refund
          tip_amount: 0,
          payment_method: payment.payment_method,
          square_transaction_id: data.refund.id,
          square_response: {
            refund: data.refund,
            original_payment_id: payment.id,
            reason: reason
          },
          created_at: new Date().toISOString(),
          synced_at: new Date().toISOString()
        });

      if (refundError) {
        console.error('[Refund] Failed to create refund record:', refundError);
      }

      console.log(`✅ [Refund] Complete: $${amount}, New sales total: $${salesUpdates.sales_amount}`);

      return {
        success: true,
        refund_id: data.refund.id,
        amount: amount,
        status: data.refund.status,
        new_sales_total: salesUpdates.sales_amount
      };
    } catch (error) {
      console.error('❌ [Refund] Processing failed:', error);
      throw error;
    }
  }

  /**
   * Setup Square Reader hardware
   */
  async setupReader() {
    try {
      if (!SquareReaderSDK) {
        Alert.alert(
          'Reader Not Available',
          'Square Reader SDK is not installed. Please contact support.'
        );
        return false;
      }

      // Start reader setup flow
      const result = await SquareReaderSDK.startReaderSettings();
      
      return result.success;
    } catch (error) {
      console.error('Reader setup failed:', error);
      Alert.alert(
        'Setup Failed',
        'Failed to setup Square Reader. Please try again.'
      );
      return false;
    }
  }

  /**
   * Check reader connection status
   */
  async checkReaderStatus() {
    try {
      if (!SquareReaderSDK) {
        return { connected: false, batteryLevel: null };
      }

      const status = await SquareReaderSDK.getReaderStatus();
      
      return {
        connected: status.isConnected,
        batteryLevel: status.batteryLevel,
        readerType: status.readerType
      };
    } catch (error) {
      console.error('Failed to check reader status:', error);
      return { connected: false, batteryLevel: null };
    }
  }
}

export default new SquarePaymentService();