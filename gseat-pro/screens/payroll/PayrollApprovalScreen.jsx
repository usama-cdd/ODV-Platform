/**
 * PAYROLL APPROVAL SCREEN - GSeat Pro Native
 * For payroll managers to approve/reject early cashout requests
 * Push notifications alert managers when new requests arrive
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Image
} from 'react-native';
import {
  DollarSign,
  Clock,
  CheckCircle,
  XCircle,
  Calendar,
  User,
  TrendingUp,
  AlertCircle,
  ChevronRight,
  MessageSquare,
  Zap
} from 'lucide-react-native';
import { format, formatDistanceToNow } from 'date-fns';

import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

const VEGAS_GOLD = '#AEA36D';

const CASHOUT_TIER_CONFIG = {
  instant: { label: 'Instant', time: '2 minutes', fee: 22, color: '#FF3B30' },
  express: { label: 'Express', time: '2 hours', fee: 15, color: '#FF9500' },
  standard: { label: 'Standard', time: '24 hours', fee: 8, color: '#007AFF' },
  weekly: { label: 'Weekly', time: 'Next Friday', fee: 0, color: '#4CAF50' }
};

const PayrollApprovalScreen = ({ navigation, route }) => {
  const { user } = route.params || {};

  // State
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showRejectionModal, setShowRejectionModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processing, setProcessing] = useState(false);
  const [stats, setStats] = useState({
    pendingCount: 0,
    pendingTotal: 0,
    approvedToday: 0,
    rejectedToday: 0
  });

  // Load data on mount
  useEffect(() => {
    loadRequests();
    loadStats();
    subscribeToRequests();
  }, [user?.id]);

  // Load all cashout requests
  const loadRequests = async () => {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('cashout_requests')
        .select(`
          *,
          valet:valets!valet_id (
            id,
            first_name,
            last_name,
            phone,
            email,
            photo_url
          ),
          approver:valets!approved_by (
            first_name,
            last_name
          )
        `)
        .order('requested_at', { ascending: false })
        .limit(50);

      if (error) throw error;

      setRequests(data || []);

      // Update pending stats
      const pending = data?.filter(r => r.status === 'pending') || [];
      const pendingTotal = pending.reduce((sum, r) => sum + parseFloat(r.amount), 0);

      setStats(prev => ({
        ...prev,
        pendingCount: pending.length,
        pendingTotal
      }));
    } catch (error) {
      logger.error('Failed to load cashout requests:', error);
      Alert.alert('Error', 'Failed to load cashout requests');
    } finally {
      setLoading(false);
    }
  };

  // Load statistics
  const loadStats = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data, error } = await supabase
        .from('cashout_requests')
        .select('status, amount')
        .gte('approved_at', today.toISOString());

      if (error) throw error;

      const approvedToday = data?.filter(r => r.status === 'approved').length || 0;
      const rejectedToday = data?.filter(r => r.status === 'rejected').length || 0;

      setStats(prev => ({
        ...prev,
        approvedToday,
        rejectedToday
      }));
    } catch (error) {
      logger.error('Failed to load stats:', error);
    }
  };

  // Subscribe to real-time updates
  const subscribeToRequests = () => {
    const subscription = supabase
      .channel('cashout_requests')
      .on('postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'cashout_requests'
        },
        payload => {
          logger.info('Cashout request update:', payload);
          loadRequests();
          loadStats();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  };

  // Handle refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await loadRequests();
    await loadStats();
    setRefreshing(false);
  };

  // Approve cashout request
  const approveRequest = async (request) => {
    try {
      setProcessing(true);

      const { error: updateError } = await supabase
        .from('cashout_requests')
        .update({
          status: 'approved',
          approved_by: user.id,
          approved_at: new Date().toISOString()
        })
        .eq('id', request.id);

      if (updateError) throw updateError;

      // Send notification to valet
      await sendNotificationToValet(request.valet_id, {
        title: 'Cashout Approved ✅',
        body: `Your $${parseFloat(request.net_amount).toFixed(2)} cashout has been approved`,
        data: {
          type: 'cashout_approved',
          request_id: request.id
        }
      });

      Alert.alert(
        'Request Approved',
        `${request.valet.first_name}'s cashout of $${parseFloat(request.net_amount).toFixed(2)} has been approved`,
        [{ text: 'OK', onPress: () => {
          setShowApprovalModal(false);
          setSelectedRequest(null);
          loadRequests();
          loadStats();
        }}]
      );
    } catch (error) {
      logger.error('Failed to approve request:', error);
      Alert.alert('Error', 'Failed to approve cashout request');
    } finally {
      setProcessing(false);
    }
  };

  // Reject cashout request
  const rejectRequest = async (request, reason) => {
    if (!reason || reason.trim().length === 0) {
      Alert.alert('Reason Required', 'Please provide a reason for rejection');
      return;
    }

    try {
      setProcessing(true);

      const { error: updateError } = await supabase
        .from('cashout_requests')
        .update({
          status: 'rejected',
          approved_by: user.id,
          approved_at: new Date().toISOString(),
          rejection_reason: reason
        })
        .eq('id', request.id);

      if (updateError) throw updateError;

      // Return funds to available balance
      const { error: earningsError } = await supabase
        .from('valet_earnings')
        .update({
          available_balance: supabase.rpc('increment_balance', {
            valet_id: request.valet_id,
            amount: parseFloat(request.amount)
          }),
          processing_balance: supabase.rpc('decrement_balance', {
            valet_id: request.valet_id,
            amount: parseFloat(request.amount)
          })
        })
        .eq('valet_id', request.valet_id);

      if (earningsError) logger.error('Failed to return funds:', earningsError);

      // Send notification to valet
      await sendNotificationToValet(request.valet_id, {
        title: 'Cashout Request Declined',
        body: `Your cashout request was declined: ${reason}`,
        data: {
          type: 'cashout_rejected',
          request_id: request.id
        }
      });

      Alert.alert(
        'Request Rejected',
        'The valet has been notified',
        [{ text: 'OK', onPress: () => {
          setShowRejectionModal(false);
          setSelectedRequest(null);
          setRejectionReason('');
          loadRequests();
          loadStats();
        }}]
      );
    } catch (error) {
      logger.error('Failed to reject request:', error);
      Alert.alert('Error', 'Failed to reject cashout request');
    } finally {
      setProcessing(false);
    }
  };

  // Send push notification to valet
  const sendNotificationToValet = async (valetId, notification) => {
    try {
      // TODO: Integrate with push notification service (FCM/APNS)
      // For now, just log
      logger.info('Sending notification to valet:', valetId, notification);

      // You'll need to implement actual push notification sending
      // using Firebase Cloud Messaging or similar service
    } catch (error) {
      logger.error('Failed to send notification:', error);
    }
  };

  // Get status badge style
  const getStatusStyle = (status) => {
    switch (status) {
      case 'pending':
        return { bg: '#FF950020', border: '#FF9500', text: '#FF9500' };
      case 'approved':
        return { bg: '#4CAF5020', border: '#4CAF50', text: '#4CAF50' };
      case 'processing':
        return { bg: '#007AFF20', border: '#007AFF', text: '#007AFF' };
      case 'completed':
        return { bg: VEGAS_GOLD + '20', border: VEGAS_GOLD, text: VEGAS_GOLD };
      case 'rejected':
        return { bg: '#FF3B3020', border: '#FF3B30', text: '#FF3B30' };
      default:
        return { bg: '#66666620', border: '#666', text: '#666' };
    }
  };

  // Render stats header
  const renderStats = () => (
    <View style={styles.statsContainer}>
      <View style={styles.statCard}>
        <View style={styles.statHeader}>
          <Clock size={20} color="#FF9500" />
          <Text style={styles.statLabel}>Pending</Text>
        </View>
        <Text style={styles.statValue}>{stats.pendingCount}</Text>
        <Text style={styles.statSubtext}>${stats.pendingTotal.toFixed(2)}</Text>
      </View>

      <View style={styles.statCard}>
        <View style={styles.statHeader}>
          <CheckCircle size={20} color="#4CAF50" />
          <Text style={styles.statLabel}>Approved Today</Text>
        </View>
        <Text style={styles.statValue}>{stats.approvedToday}</Text>
      </View>

      <View style={styles.statCard}>
        <View style={styles.statHeader}>
          <XCircle size={20} color="#FF3B30" />
          <Text style={styles.statLabel}>Rejected Today</Text>
        </View>
        <Text style={styles.statValue}>{stats.rejectedToday}</Text>
      </View>
    </View>
  );

  // Render request card
  const renderRequestCard = (request) => {
    const statusStyle = getStatusStyle(request.status);
    const tierConfig = CASHOUT_TIER_CONFIG[request.cashout_tier] || {};
    const isPending = request.status === 'pending';

    return (
      <TouchableOpacity
        key={request.id}
        style={[styles.requestCard, isPending && styles.requestCardPending]}
        onPress={() => {
          setSelectedRequest(request);
          if (isPending) {
            setShowApprovalModal(true);
          }
        }}
        activeOpacity={0.7}
      >
        <View style={styles.requestHeader}>
          <View style={styles.valetInfo}>
            {request.valet?.photo_url ? (
              <Image
                source={{ uri: request.valet.photo_url }}
                style={styles.valetPhoto}
              />
            ) : (
              <View style={[styles.valetPhoto, styles.valetPhotoPlaceholder]}>
                <User size={24} color="#666" />
              </View>
            )}
            <View style={styles.valetDetails}>
              <Text style={styles.valetName}>
                {request.valet?.first_name} {request.valet?.last_name}
              </Text>
              <Text style={styles.requestTime}>
                {formatDistanceToNow(new Date(request.requested_at), { addSuffix: true })}
              </Text>
            </View>
          </View>

          <View style={[styles.statusBadge, {
            backgroundColor: statusStyle.bg,
            borderColor: statusStyle.border
          }]}>
            <Text style={[styles.statusText, { color: statusStyle.text }]}>
              {request.status.toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.requestBody}>
          <View style={styles.amountSection}>
            <Text style={styles.amountLabel}>Cash Out Amount</Text>
            <Text style={styles.amountValue}>${parseFloat(request.amount).toFixed(2)}</Text>
          </View>

          <View style={styles.requestDetails}>
            <View style={styles.detailRow}>
              <View style={styles.detailLeft}>
                <Zap size={16} color={tierConfig.color} />
                <Text style={styles.detailLabel}>Speed Tier</Text>
              </View>
              <Text style={styles.detailValue}>
                {tierConfig.label} - {tierConfig.time}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <View style={styles.detailLeft}>
                <DollarSign size={16} color="#666" />
                <Text style={styles.detailLabel}>Fee ({tierConfig.fee}%)</Text>
              </View>
              <Text style={styles.detailValue}>
                ${parseFloat(request.fee || 0).toFixed(2)}
              </Text>
            </View>

            <View style={[styles.detailRow, styles.netAmountRow]}>
              <View style={styles.detailLeft}>
                <TrendingUp size={16} color={VEGAS_GOLD} />
                <Text style={[styles.detailLabel, styles.netLabel]}>Valet Receives</Text>
              </View>
              <Text style={[styles.detailValue, styles.netValue]}>
                ${parseFloat(request.net_amount).toFixed(2)}
              </Text>
            </View>

            {request.expected_pay_date && (
              <View style={styles.detailRow}>
                <View style={styles.detailLeft}>
                  <Calendar size={16} color="#666" />
                  <Text style={styles.detailLabel}>Expected Pay Date</Text>
                </View>
                <Text style={styles.detailValue}>
                  {format(new Date(request.expected_pay_date), 'MMM dd, yyyy')}
                </Text>
              </View>
            )}

            {request.estimated_arrival && (
              <View style={styles.detailRow}>
                <View style={styles.detailLeft}>
                  <Clock size={16} color="#666" />
                  <Text style={styles.detailLabel}>Estimated Arrival</Text>
                </View>
                <Text style={styles.detailValue}>
                  {format(new Date(request.estimated_arrival), 'MMM dd, h:mm a')}
                </Text>
              </View>
            )}
          </View>
        </View>

        {isPending && (
          <View style={styles.requestFooter}>
            <TouchableOpacity
              style={styles.rejectButton}
              onPress={() => {
                setSelectedRequest(request);
                setShowRejectionModal(true);
              }}
            >
              <XCircle size={20} color="#FF3B30" />
              <Text style={styles.rejectButtonText}>Reject</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.approveButton}
              onPress={() => {
                setSelectedRequest(request);
                setShowApprovalModal(true);
              }}
            >
              <CheckCircle size={20} color="#000" />
              <Text style={styles.approveButtonText}>Approve</Text>
            </TouchableOpacity>
          </View>
        )}

        {request.status === 'rejected' && request.rejection_reason && (
          <View style={styles.rejectionReason}>
            <AlertCircle size={16} color="#FF3B30" />
            <Text style={styles.rejectionReasonText}>{request.rejection_reason}</Text>
          </View>
        )}

        {request.status === 'approved' && request.approver && (
          <View style={styles.approverInfo}>
            <Text style={styles.approverText}>
              Approved by {request.approver.first_name} {request.approver.last_name}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  // Render approval modal
  const renderApprovalModal = () => {
    if (!selectedRequest) return null;

    const tierConfig = CASHOUT_TIER_CONFIG[selectedRequest.cashout_tier] || {};

    return (
      <Modal
        visible={showApprovalModal}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Approve Cash Out?</Text>
              <TouchableOpacity onPress={() => setShowApprovalModal(false)}>
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.confirmCard}>
                <Text style={styles.confirmLabel}>Valet</Text>
                <Text style={styles.confirmValue}>
                  {selectedRequest.valet?.first_name} {selectedRequest.valet?.last_name}
                </Text>
              </View>

              <View style={styles.confirmCard}>
                <Text style={styles.confirmLabel}>Amount</Text>
                <Text style={styles.confirmValue}>
                  ${parseFloat(selectedRequest.amount).toFixed(2)}
                </Text>
              </View>

              <View style={styles.confirmCard}>
                <Text style={styles.confirmLabel}>Fee ({tierConfig.fee}%)</Text>
                <Text style={styles.confirmValue}>
                  -${parseFloat(selectedRequest.fee || 0).toFixed(2)}
                </Text>
              </View>

              <View style={[styles.confirmCard, styles.confirmCardHighlight]}>
                <Text style={styles.confirmLabel}>Valet Will Receive</Text>
                <Text style={[styles.confirmValue, styles.confirmValueHighlight]}>
                  ${parseFloat(selectedRequest.net_amount).toFixed(2)}
                </Text>
              </View>

              <View style={styles.confirmCard}>
                <Text style={styles.confirmLabel}>Delivery Time</Text>
                <Text style={styles.confirmValue}>{tierConfig.time}</Text>
              </View>

              <View style={styles.warningBox}>
                <AlertCircle size={20} color="#FF9500" />
                <Text style={styles.warningText}>
                  This action will immediately process the cashout request and notify the valet.
                </Text>
              </View>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowApprovalModal(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalApproveButton}
                onPress={() => approveRequest(selectedRequest)}
                disabled={processing}
              >
                {processing ? (
                  <ActivityIndicator size="small" color="#000" />
                ) : (
                  <>
                    <CheckCircle size={20} color="#000" />
                    <Text style={styles.modalApproveText}>Approve</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  // Render rejection modal
  const renderRejectionModal = () => {
    if (!selectedRequest) return null;

    return (
      <Modal
        visible={showRejectionModal}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Reject Cash Out Request</Text>
              <TouchableOpacity onPress={() => {
                setShowRejectionModal(false);
                setRejectionReason('');
              }}>
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <View style={styles.confirmCard}>
                <Text style={styles.confirmLabel}>Valet</Text>
                <Text style={styles.confirmValue}>
                  {selectedRequest.valet?.first_name} {selectedRequest.valet?.last_name}
                </Text>
              </View>

              <View style={styles.confirmCard}>
                <Text style={styles.confirmLabel}>Requested Amount</Text>
                <Text style={styles.confirmValue}>
                  ${parseFloat(selectedRequest.net_amount).toFixed(2)}
                </Text>
              </View>

              <View style={styles.reasonSection}>
                <Text style={styles.reasonLabel}>Reason for Rejection *</Text>
                <TextInput
                  style={styles.reasonInput}
                  placeholder="Enter reason (required)"
                  placeholderTextColor="#666"
                  value={rejectionReason}
                  onChangeText={setRejectionReason}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
                <Text style={styles.reasonHint}>
                  The valet will see this reason. Be clear and professional.
                </Text>
              </View>

              <View style={styles.warningBox}>
                <AlertCircle size={20} color="#FF3B30" />
                <Text style={styles.warningText}>
                  The funds will be returned to the valet's available balance.
                </Text>
              </View>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => {
                  setShowRejectionModal(false);
                  setRejectionReason('');
                }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalRejectButton}
                onPress={() => rejectRequest(selectedRequest, rejectionReason)}
                disabled={processing || !rejectionReason.trim()}
              >
                {processing ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <XCircle size={20} color="#fff" />
                    <Text style={styles.modalRejectText}>Reject Request</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  if (loading && requests.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={VEGAS_GOLD} />
        <Text style={styles.loadingText}>Loading cashout requests...</Text>
      </View>
    );
  }

  const pendingRequests = requests.filter(r => r.status === 'pending');
  const processedRequests = requests.filter(r => r.status !== 'pending');

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Payroll Approvals</Text>
        <TouchableOpacity onPress={handleRefresh}>
          <DollarSign size={24} color={VEGAS_GOLD} />
        </TouchableOpacity>
      </View>

      {renderStats()}

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {pendingRequests.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Pending Requests</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{pendingRequests.length}</Text>
              </View>
            </View>
            {pendingRequests.map(renderRequestCard)}
          </View>
        )}

        {processedRequests.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Activity</Text>
            {processedRequests.map(renderRequestCard)}
          </View>
        )}

        {requests.length === 0 && !loading && (
          <View style={styles.emptyState}>
            <DollarSign size={48} color="#666" />
            <Text style={styles.emptyText}>No cashout requests</Text>
            <Text style={styles.emptySubtext}>
              Requests will appear here when valets request early cashouts
            </Text>
          </View>
        )}
      </ScrollView>

      {renderApprovalModal()}
      {renderRejectionModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000'
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000'
  },
  loadingText: {
    color: VEGAS_GOLD,
    marginTop: 10,
    fontSize: 16
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: '#111',
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: VEGAS_GOLD
  },
  content: {
    flex: 1
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 15,
    gap: 10
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#333'
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8
  },
  statLabel: {
    fontSize: 11,
    color: '#666'
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff'
  },
  statSubtext: {
    fontSize: 12,
    color: '#666',
    marginTop: 2
  },
  section: {
    paddingHorizontal: 20,
    paddingVertical: 15
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    gap: 10
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff'
  },
  badge: {
    backgroundColor: VEGAS_GOLD,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10
  },
  badgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#000'
  },
  requestCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333'
  },
  requestCardPending: {
    borderColor: '#FF9500'
  },
  requestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15
  },
  valetInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1
  },
  valetPhoto: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: VEGAS_GOLD
  },
  valetPhotoPlaceholder: {
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center'
  },
  valetDetails: {
    flex: 1
  },
  valetName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 2
  },
  requestTime: {
    fontSize: 12,
    color: '#666'
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600'
  },
  requestBody: {
    gap: 15
  },
  amountSection: {
    alignItems: 'center',
    paddingVertical: 15,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#333'
  },
  amountLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5
  },
  amountValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: VEGAS_GOLD
  },
  requestDetails: {
    gap: 10
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  detailLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  detailLabel: {
    fontSize: 14,
    color: '#666'
  },
  detailValue: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '500'
  },
  netAmountRow: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: '#333'
  },
  netLabel: {
    color: '#fff',
    fontWeight: '500'
  },
  netValue: {
    fontSize: 16,
    color: VEGAS_GOLD,
    fontWeight: 'bold'
  },
  requestFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 1,
    borderColor: '#333'
  },
  rejectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: '#FF3B3020',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FF3B30'
  },
  rejectButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FF3B30'
  },
  approveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: VEGAS_GOLD,
    borderRadius: 8
  },
  approveButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000'
  },
  rejectionReason: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 15,
    padding: 12,
    backgroundColor: '#FF3B3020',
    borderRadius: 8
  },
  rejectionReasonText: {
    flex: 1,
    fontSize: 13,
    color: '#FF3B30',
    lineHeight: 18
  },
  approverInfo: {
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 1,
    borderColor: '#333'
  },
  approverText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic'
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60
  },
  emptyText: {
    fontSize: 18,
    color: '#666',
    marginTop: 15,
    fontWeight: '500'
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 40
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end'
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%'
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff'
  },
  closeButton: {
    fontSize: 24,
    color: '#666'
  },
  modalBody: {
    padding: 20,
    gap: 15
  },
  confirmCard: {
    backgroundColor: '#111',
    padding: 15,
    borderRadius: 10
  },
  confirmCardHighlight: {
    backgroundColor: VEGAS_GOLD + '20',
    borderWidth: 1,
    borderColor: VEGAS_GOLD
  },
  confirmLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5
  },
  confirmValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff'
  },
  confirmValueHighlight: {
    fontSize: 24,
    color: VEGAS_GOLD,
    fontWeight: 'bold'
  },
  reasonSection: {
    gap: 10
  },
  reasonLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#fff'
  },
  reasonInput: {
    backgroundColor: '#111',
    borderRadius: 10,
    padding: 15,
    color: '#fff',
    fontSize: 14,
    minHeight: 100,
    borderWidth: 1,
    borderColor: '#333'
  },
  reasonHint: {
    fontSize: 12,
    color: '#666'
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    backgroundColor: '#FF950020',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FF9500'
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    color: '#FF9500',
    lineHeight: 16
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#333'
  },
  modalCancelButton: {
    flex: 1,
    padding: 15,
    backgroundColor: '#333',
    borderRadius: 10,
    alignItems: 'center'
  },
  modalCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff'
  },
  modalApproveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 15,
    backgroundColor: VEGAS_GOLD,
    borderRadius: 10
  },
  modalApproveText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000'
  },
  modalRejectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 15,
    backgroundColor: '#FF3B30',
    borderRadius: 10
  },
  modalRejectText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff'
  }
});

export default PayrollApprovalScreen;
