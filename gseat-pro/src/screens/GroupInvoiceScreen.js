/**
 * Group Invoice Screen
 * Displays detailed invoice for group billing
 * Shows line items, totals, and payment status
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { supabase } from '../services/supabase';
import GroupBillingService from '../services/GroupBillingService';
import InvoiceGeneratorService from '../services/InvoiceGeneratorService';

const GroupInvoiceScreen = ({ navigation, route }) => {
  const { groupId } = route.params;

  const [invoice, setInvoice] = useState(null);
  const [groupHost, setGroupHost] = useState(null);
  const [loading, setLoading] = useState(true);

  const groupBillingService = new GroupBillingService();
  const invoiceService = new InvoiceGeneratorService();

  useEffect(() => {
    loadInvoiceData();
  }, [groupId]);

  const loadInvoiceData = async () => {
    setLoading(true);
    try {
      // Load group host
      const host = await groupBillingService.getGroupHost(groupId);
      setGroupHost(host);

      // Load invoice
      const { data: invoiceData, error } = await supabase
        .from('group_invoices')
        .select('*')
        .eq('group_host_id', groupId)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error) throw error;
      setInvoice(invoiceData);
    } catch (error) {
      console.error('Failed to load invoice:', error);
      Alert.alert('Error', 'Failed to load invoice data');
    } finally {
      setLoading(false);
    }
  };

  const handleShareInvoice = async () => {
    if (!invoice || !groupHost) return;

    try {
      const formattedInvoice = await invoiceService.generateInvoice(invoice, groupHost);
      const html = await invoiceService.generateHTML(formattedInvoice);

      // In a real app, you would:
      // 1. Generate PDF from HTML
      // 2. Share the PDF file
      // For now, share text summary

      const summary = `
Invoice #${invoice.invoice_number}
${groupHost.host_name}

Event Date: ${invoice.event_date}
Vehicles: ${invoice.vehicle_count}

Subtotal: $${invoice.subtotal.toFixed(2)}
Tax: $${invoice.tax_amount.toFixed(2)}
Total: $${invoice.total_amount.toFixed(2)}

Status: ${invoice.status}
      `.trim();

      await Share.share({
        message: summary,
        title: `Invoice ${invoice.invoice_number}`
      });
    } catch (error) {
      console.error('Failed to share invoice:', error);
    }
  };

  const handleEmailInvoice = async () => {
    if (!invoice || !groupHost) return;

    Alert.alert(
      'Email Invoice',
      `Send invoice to ${groupHost.email}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send',
          onPress: async () => {
            try {
              const formattedInvoice = await invoiceService.generateInvoice(invoice, groupHost);
              await invoiceService.sendInvoiceEmail(formattedInvoice, groupHost.email);
              Alert.alert('Success', `Invoice sent to ${groupHost.email}`);
            } catch (error) {
              Alert.alert('Error', 'Failed to send invoice');
            }
          }
        }
      ]
    );
  };

  const handlePrintInvoice = async () => {
    if (!invoice || !groupHost) return;

    try {
      const formattedInvoice = await invoiceService.generateInvoice(invoice, groupHost);
      const pdfResult = await invoiceService.generatePDF(formattedInvoice);

      // In a real app, this would open print dialog
      Alert.alert('Print', 'Invoice ready for printing', [
        { text: 'OK' }
      ]);
    } catch (error) {
      Alert.alert('Error', 'Failed to generate PDF');
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      'building': '#FF9500',
      'ready_for_payment': '#007AFF',
      'paid': '#34C759',
      'failed': '#FF3B30',
      'cancelled': '#999'
    };
    return colors[status] || '#666';
  };

  const getStatusText = (status) => {
    const texts = {
      'building': 'In Progress',
      'ready_for_payment': 'Ready for Payment',
      'paid': 'Paid',
      'failed': 'Payment Failed',
      'cancelled': 'Cancelled'
    };
    return texts[status] || status;
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Loading invoice...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!invoice || !groupHost) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.emptyContainer}>
          <Icon name="receipt" size={64} color="#ccc" />
          <Text style={styles.emptyTitle}>No Invoice Found</Text>
          <Text style={styles.emptySubtitle}>Invoice data could not be loaded</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={loadInvoiceData}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Invoice</Text>
        <TouchableOpacity onPress={handleShareInvoice}>
          <Icon name="share" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {/* Invoice Header */}
        <View style={styles.invoiceHeader}>
          <View style={styles.invoiceHeaderLeft}>
            <Text style={styles.companyName}>OPEN DOOR VALET</Text>
            <Text style={styles.invoiceNumber}>#{invoice.invoice_number}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(invoice.status) }]}>
            <Text style={styles.statusText}>{getStatusText(invoice.status)}</Text>
          </View>
        </View>

        {/* Customer Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Bill To</Text>
          <View style={styles.customerInfo}>
            <Text style={styles.customerName}>{groupHost.host_name}</Text>
            <Text style={styles.customerDetail}>{groupHost.contact_person}</Text>
            {groupHost.email && <Text style={styles.customerDetail}>{groupHost.email}</Text>}
            {groupHost.phone && <Text style={styles.customerDetail}>{groupHost.phone}</Text>}
          </View>
        </View>

        {/* Invoice Details */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Details</Text>
          <View style={styles.detailsGrid}>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Event Date</Text>
              <Text style={styles.detailValue}>{invoice.event_date}</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Vehicles</Text>
              <Text style={styles.detailValue}>{invoice.vehicle_count}</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Rate</Text>
              <Text style={styles.detailValue}>${groupHost.group_rate.toFixed(2)}</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Payment Terms</Text>
              <Text style={styles.detailValue}>{groupHost.payment_terms}</Text>
            </View>
          </View>
        </View>

        {/* Line Items */}
        {invoice.line_items && invoice.line_items.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Vehicles ({invoice.line_items.length})</Text>
            {invoice.line_items.map((item, index) => (
              <View key={index} style={styles.lineItem}>
                <View style={styles.lineItemHeader}>
                  <Text style={styles.licensePlate}>{item.license_plate}</Text>
                  <Text style={styles.lineItemAmount}>${item.rate.toFixed(2)}</Text>
                </View>
                <View style={styles.lineItemDetails}>
                  <Text style={styles.lineItemDetail}>🚗 {item.customer_name}</Text>
                  {item.vehicle_info && (
                    <Text style={styles.lineItemDetail}>📝 {item.vehicle_info}</Text>
                  )}
                  <Text style={styles.lineItemDetail}>⏰ {item.time}</Text>
                  {item.parking_location && (
                    <Text style={styles.lineItemDetail}>📍 {item.parking_location}</Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Totals */}
        <View style={styles.totalsSection}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotal</Text>
            <Text style={styles.totalValue}>${invoice.subtotal.toFixed(2)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Tax ({(invoice.tax_rate * 100).toFixed(0)}%)</Text>
            <Text style={styles.totalValue}>${invoice.tax_amount.toFixed(2)}</Text>
          </View>
          <View style={[styles.totalRow, styles.totalRowFinal]}>
            <Text style={styles.totalLabelFinal}>Total</Text>
            <Text style={styles.totalValueFinal}>${invoice.total_amount.toFixed(2)}</Text>
          </View>
        </View>

        {/* Special Instructions */}
        {groupHost.special_instructions && (
          <View style={styles.notesSection}>
            <Text style={styles.notesTitle}>Special Instructions</Text>
            <Text style={styles.notesText}>{groupHost.special_instructions}</Text>
          </View>
        )}
      </ScrollView>

      {/* Action Buttons */}
      <View style={styles.actionsContainer}>
        <TouchableOpacity
          style={[styles.actionButton, styles.emailButton]}
          onPress={handleEmailInvoice}
        >
          <Icon name="email" size={20} color="#fff" />
          <Text style={styles.actionButtonText}>Email</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.printButton]}
          onPress={handlePrintInvoice}
        >
          <Icon name="print" size={20} color="#fff" />
          <Text style={styles.actionButtonText}>Print</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa'
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666'
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
    marginBottom: 8
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center'
  },
  retryButton: {
    marginTop: 24,
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600'
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e1e5e9'
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333'
  },
  content: {
    flex: 1
  },
  invoiceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 3,
    borderBottomColor: '#AEA36D'
  },
  invoiceHeaderLeft: {
    flex: 1
  },
  companyName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 4
  },
  invoiceNumber: {
    fontSize: 16,
    color: '#666'
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase'
  },
  section: {
    backgroundColor: '#fff',
    padding: 16,
    marginTop: 12
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#AEA36D',
    textTransform: 'uppercase',
    marginBottom: 12
  },
  customerInfo: {
    paddingLeft: 8
  },
  customerName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4
  },
  customerDetail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -8
  },
  detailItem: {
    width: '50%',
    paddingHorizontal: 8,
    marginBottom: 12
  },
  detailLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4
  },
  detailValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333'
  },
  lineItem: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8
  },
  lineItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  licensePlate: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333'
  },
  lineItemAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#34C759'
  },
  lineItemDetails: {
    paddingLeft: 4
  },
  lineItemDetail: {
    fontSize: 13,
    color: '#666',
    marginBottom: 2
  },
  totalsSection: {
    backgroundColor: '#fff',
    padding: 16,
    marginTop: 12
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e1e5e9'
  },
  totalRowFinal: {
    borderTopWidth: 2,
    borderTopColor: '#AEA36D',
    borderBottomWidth: 0,
    marginTop: 8,
    paddingTop: 12
  },
  totalLabel: {
    fontSize: 14,
    color: '#666'
  },
  totalValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333'
  },
  totalLabelFinal: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333'
  },
  totalValueFinal: {
    fontSize: 20,
    fontWeight: '700',
    color: '#AEA36D'
  },
  notesSection: {
    backgroundColor: '#f8f9fa',
    padding: 16,
    marginTop: 12,
    marginBottom: 80
  },
  notesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8
  },
  notesText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20
  },
  actionsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e1e5e9',
    gap: 12
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8
  },
  emailButton: {
    backgroundColor: '#007AFF'
  },
  printButton: {
    backgroundColor: '#34C759'
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600'
  }
});

export default GroupInvoiceScreen;
