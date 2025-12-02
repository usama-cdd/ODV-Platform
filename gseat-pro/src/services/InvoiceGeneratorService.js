/**
 * Invoice Generator Service for GSeat Pro
 * Handles invoice formatting, PDF generation, and email delivery
 * Supports group billing invoices with detailed line items
 */

export class InvoiceGeneratorService {
  constructor() {
    this.companyInfo = {
      name: 'Open Door Valet',
      address: '123 Main St',
      city: 'City, State 12345',
      phone: '(555) 123-4567',
      email: 'billing@opendoorvalet.com',
      website: 'www.opendoorvalet.com'
    };
  }

  /**
   * Generate formatted invoice object
   */
  async generateInvoice(invoiceData, groupHost) {
    const invoice = {
      // Header
      invoice_number: invoiceData.invoice_number,
      invoice_date: new Date().toLocaleDateString(),
      due_date: this.calculateDueDate(groupHost.payment_terms),

      // Company info
      company: this.companyInfo,

      // Customer info
      customer: {
        name: groupHost.host_name,
        contact_person: groupHost.contact_person,
        email: groupHost.email,
        phone: groupHost.phone,
        address: groupHost.billing_address || ''
      },

      // Invoice details
      line_items: invoiceData.line_items || [],

      // Totals
      subtotal: invoiceData.subtotal,
      tax_rate: invoiceData.tax_rate,
      tax_amount: invoiceData.tax_amount,
      total_amount: invoiceData.total_amount,

      // Payment info
      payment_method: groupHost.billing_method,
      payment_terms: groupHost.payment_terms,

      // Metadata
      event_date: invoiceData.event_date,
      location: invoiceData.location_name || '',
      vehicle_count: invoiceData.vehicle_count,

      // Notes
      notes: groupHost.special_instructions || '',
      payment_instructions: this.getPaymentInstructions(groupHost.billing_method)
    };

    return invoice;
  }

  /**
   * Generate HTML invoice for display or PDF
   */
  async generateHTML(invoice) {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #333; line-height: 1.6; padding: 20px; }
    .container { max-width: 800px; margin: 0 auto; background: white; }
    .header { display: flex; justify-content: space-between; align-items: start; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 3px solid #AEA36D; }
    .logo { font-size: 24px; font-weight: bold; color: #AEA36D; }
    .invoice-title { font-size: 32px; font-weight: bold; color: #333; }
    .info-section { display: flex; justify-content: space-between; margin-bottom: 30px; }
    .info-block { flex: 1; }
    .info-block h3 { color: #AEA36D; margin-bottom: 10px; font-size: 14px; text-transform: uppercase; }
    .info-block p { margin: 5px 0; font-size: 14px; }
    .line-items { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    .line-items th { background: #AEA36D; color: white; padding: 12px; text-align: left; font-size: 12px; text-transform: uppercase; }
    .line-items td { padding: 10px 12px; border-bottom: 1px solid #e1e5e9; font-size: 14px; }
    .line-items tr:hover { background: #f8f9fa; }
    .totals { margin-left: auto; width: 300px; }
    .totals-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 14px; }
    .totals-row.subtotal { border-top: 1px solid #e1e5e9; padding-top: 12px; }
    .totals-row.total { border-top: 2px solid #AEA36D; padding-top: 12px; margin-top: 8px; font-size: 18px; font-weight: bold; color: #AEA36D; }
    .payment-info { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-top: 30px; }
    .payment-info h3 { color: #333; margin-bottom: 10px; }
    .footer { text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #e1e5e9; color: #666; font-size: 12px; }
    @media print { body { padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <div>
        <div class="logo">OPEN DOOR VALET</div>
        <p style="color: #666; margin-top: 5px;">Professional Valet Services</p>
      </div>
      <div style="text-align: right;">
        <div class="invoice-title">INVOICE</div>
        <p style="margin-top: 10px; font-size: 14px; color: #666;">#${invoice.invoice_number}</p>
      </div>
    </div>

    <!-- Info Section -->
    <div class="info-section">
      <div class="info-block">
        <h3>Bill To</h3>
        <p><strong>${invoice.customer.name}</strong></p>
        <p>${invoice.customer.contact_person}</p>
        <p>${invoice.customer.email}</p>
        <p>${invoice.customer.phone}</p>
        ${invoice.customer.address ? `<p>${invoice.customer.address}</p>` : ''}
      </div>
      <div class="info-block" style="text-align: right;">
        <h3>Invoice Details</h3>
        <p><strong>Invoice Date:</strong> ${invoice.invoice_date}</p>
        <p><strong>Event Date:</strong> ${invoice.event_date}</p>
        <p><strong>Location:</strong> ${invoice.location}</p>
        <p><strong>Payment Terms:</strong> ${invoice.payment_terms}</p>
        ${invoice.due_date ? `<p><strong>Due Date:</strong> ${invoice.due_date}</p>` : ''}
      </div>
    </div>

    <!-- Line Items -->
    <table class="line-items">
      <thead>
        <tr>
          <th>Time</th>
          <th>License Plate</th>
          <th>Customer</th>
          <th>Vehicle</th>
          <th>Valet</th>
          <th>Location</th>
          <th style="text-align: right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${invoice.line_items.map(item => `
          <tr>
            <td>${item.time}</td>
            <td><strong>${item.license_plate}</strong></td>
            <td>${item.customer_name}</td>
            <td>${item.vehicle_info || '-'}</td>
            <td>${item.valet}</td>
            <td>${item.parking_location || '-'}</td>
            <td style="text-align: right;">$${item.rate.toFixed(2)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <!-- Totals -->
    <div class="totals">
      <div class="totals-row subtotal">
        <span>Subtotal (${invoice.vehicle_count} vehicles):</span>
        <span>$${invoice.subtotal.toFixed(2)}</span>
      </div>
      <div class="totals-row">
        <span>Tax (${(invoice.tax_rate * 100).toFixed(0)}%):</span>
        <span>$${invoice.tax_amount.toFixed(2)}</span>
      </div>
      <div class="totals-row total">
        <span>Total:</span>
        <span>$${invoice.total_amount.toFixed(2)}</span>
      </div>
    </div>

    <!-- Payment Instructions -->
    <div class="payment-info">
      <h3>Payment Information</h3>
      <p>${invoice.payment_instructions}</p>
      ${invoice.notes ? `<p style="margin-top: 10px;"><strong>Special Instructions:</strong> ${invoice.notes}</p>` : ''}
    </div>

    <!-- Footer -->
    <div class="footer">
      <p><strong>${invoice.company.name}</strong></p>
      <p>${invoice.company.address} • ${invoice.company.city}</p>
      <p>${invoice.company.phone} • ${invoice.company.email}</p>
      <p style="margin-top: 10px; color: #AEA36D;">Thank you for your business!</p>
    </div>
  </div>
</body>
</html>
    `.trim();
  }

  /**
   * Generate invoice summary for quick view
   */
  generateSummary(invoice) {
    return {
      invoice_number: invoice.invoice_number,
      customer_name: invoice.customer.name,
      total_amount: invoice.total_amount,
      vehicle_count: invoice.vehicle_count,
      event_date: invoice.event_date,
      status: 'generated'
    };
  }

  /**
   * Calculate due date based on payment terms
   */
  calculateDueDate(paymentTerms) {
    if (paymentTerms === 'immediate') {
      return 'Due on receipt';
    }

    const daysMap = {
      'net_7': 7,
      'net_15': 15,
      'net_30': 30
    };

    const days = daysMap[paymentTerms] || 0;
    if (days === 0) return 'Due on receipt';

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + days);
    return dueDate.toLocaleDateString();
  }

  /**
   * Get payment instructions based on billing method
   */
  getPaymentInstructions(billingMethod) {
    const instructions = {
      'card_on_file': 'Payment will be automatically charged to the card on file. You will receive a receipt via email once the payment is processed.',
      'invoice_later': 'Please remit payment by check or wire transfer within the payment terms specified. Contact our billing department for payment details.',
      'cash': 'Payment can be made via cash at the time of service.',
      'check': 'Please make checks payable to Open Door Valet and mail to the address listed below.'
    };

    return instructions[billingMethod] || 'Please contact billing for payment instructions.';
  }

  /**
   * Send invoice via email (stub for now)
   */
  async sendInvoiceEmail(invoice, recipientEmail) {
    console.log(`📧 Sending invoice ${invoice.invoice_number} to ${recipientEmail}`);

    // TODO: Integrate with email service (SendGrid, AWS SES, etc.)
    // For now, just log the action

    return {
      success: true,
      message: `Invoice sent to ${recipientEmail}`,
      invoice_number: invoice.invoice_number
    };
  }

  /**
   * Generate PDF (stub for now - would use jsPDF or similar)
   */
  async generatePDF(invoice) {
    console.log(`📄 Generating PDF for invoice ${invoice.invoice_number}`);

    // TODO: Integrate with PDF generation library
    // For now, return HTML that can be printed

    const html = await this.generateHTML(invoice);

    return {
      success: true,
      html: html,
      message: 'PDF ready for download'
    };
  }
}

export default InvoiceGeneratorService;
