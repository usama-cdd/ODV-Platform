import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Linking,
  ImageBackground,
  Image,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import QRCode from 'react-native-qrcode-svg';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {supabase} from '../../utils/supabase.js';
import {getTicketById, updateTicketStatus} from '../../services/TicketService';
import TicketRoleService from '../../services/TicketRoleService';
import TicketRoleTracker from '../../components/tickets/TicketRoleTracker';
import ParkingLocationInput from '../../components/parking/ParkingLocationInput';
import NativeSMSService from '../../services/NativeSMSService';
import logger from '../../utils/logger/LoggerService.js';
import AuthDiagnostics from '../../utils/AuthDiagnostics';

/**
 * TicketDetailScreen - Full ticket view with role tracking
 *
 * Shows complete ticket information including:
 * - Vehicle details
 * - Customer information
 * - Parking location
 * - Role tracking (who did what)
 * - Status updates
 * - Action buttons based on current status
 */
const TicketDetailScreen = ({navigation, route}) => {
  const {ticketId} = route.params;
  const [ticket, setTicket] = useState(null);
  const [customerVehicles, setCustomerVehicles] = useState([]);
  const [parkingInfo, setParkingInfo] = useState(null);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [showParkingInput, setShowParkingInput] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [activeTab, setActiveTab] = useState('Customer');
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const messagesScrollRef = useRef(null);
  const [currentValet, setCurrentValet] = useState(null);

  useEffect(() => {
    loadCurrentValet();
    loadTicket();
    loadMessages();
    // Set up real-time listeners
    const ticketUnsubscribe = subscribeToTicket();
    const messagesUnsubscribe = subscribeToMessages();
    return () => {
      ticketUnsubscribe && ticketUnsubscribe();
      messagesUnsubscribe && messagesUnsubscribe();
    };
  }, [ticketId]);

  useEffect(() => {
    // Load messages when switching to Messages tab
    if (activeTab === 'Messages') {
      loadMessages();
      markMessagesAsRead();
    }
  }, [activeTab]);

  const loadCurrentValet = async () => {
    try {
      // CRITICAL: Use Supabase Auth user ID, not AsyncStorage (RLS policy requires auth.uid())
      const {data: {user: authUser}} = await supabase.auth.getUser();

      if (authUser) {
        // Get additional profile data from AsyncStorage if available
        const userData = await AsyncStorage.getItem('user');
        const profileData = userData ? JSON.parse(userData) : {};

        const valetData = {
          id: authUser.id,  // Use auth.uid() for RLS compliance
          email: authUser.email,
          name: profileData.name || authUser.user_metadata?.name || 'Valet',
        };

        setCurrentValet(valetData);
        logger.debug('✓ Current valet loaded from auth:', valetData.id);
      } else {
        logger.error('❌ No authenticated user found');
        setCurrentValet(null);
      }
    } catch (error) {
      logger.error('❌ Error loading current valet:', error);
      setCurrentValet(null);
    }
  };

  const loadMessages = async () => {
    if (!ticketId) return;

    try {
      setMessagesLoading(true);
      const {data: messagesData, error: messagesError} = await supabase
        .from('ticket_messages')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at', {ascending: true});

      if (messagesError) {
        throw messagesError;
      }

      setMessages(messagesData || []);

      // Count unread messages from customers
      const unread = (messagesData || []).filter(
        m => m.sender_type === 'customer' && !m.read_at
      ).length;
      setUnreadCount(unread);

      logger.debug('📨 Loaded ticket messages:', messagesData?.length || 0);
    } catch (error) {
      logger.error('Error loading messages:', error);
    } finally {
      setMessagesLoading(false);
    }
  };

  const subscribeToMessages = () => {
    if (!ticketId) return;

    logger.info('🔔 Setting up real-time listener for messages on ticket:', ticketId);

    const subscription = supabase
      .channel(`ticket-messages-${ticketId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'ticket_messages',
          filter: `ticket_id=eq.${ticketId}`,
        },
        (payload) => {
          logger.info('📡 Message update received:', payload);
          if (payload.eventType === 'INSERT' && payload.new) {
            // Add new message to list
            setMessages(prev => [...prev, payload.new]);
            // Update unread count if from customer
            if (payload.new.sender_type === 'customer' && !payload.new.read_at) {
              setUnreadCount(prev => prev + 1);
            }
            // Auto-scroll to bottom
            setTimeout(() => {
              messagesScrollRef.current?.scrollToEnd({animated: true});
            }, 100);
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            // Update existing message (e.g., marked as read)
            setMessages(prev =>
              prev.map(m => (m.id === payload.new.id ? payload.new : m))
            );
          }
        }
      )
      .subscribe((status) => {
        logger.info('Messages subscription status:', status);
      });

    return () => {
      logger.info('🔇 Unsubscribing from messages');
      subscription.unsubscribe();
    };
  };

  const markMessagesAsRead = async () => {
    if (!ticketId || unreadCount === 0) return;

    try {
      // Mark all customer messages as read
      const {error} = await supabase
        .from('ticket_messages')
        .update({read_at: new Date().toISOString()})
        .eq('ticket_id', ticketId)
        .eq('sender_type', 'customer')
        .is('read_at', null);

      if (error) {
        logger.warn('Error marking messages as read:', error);
      } else {
        setUnreadCount(0);
        logger.debug('✓ Marked messages as read');
      }
    } catch (error) {
      logger.error('Error marking messages as read:', error);
    }
  };

  const handleSendMessage = async () => {
    // Validate message content
    if (!newMessage.trim()) {
      logger.warn('⚠️ Cannot send empty message');
      return;
    }

    // Check if already sending
    if (sendingMessage) {
      logger.warn('⚠️ Message already sending');
      return;
    }

    // Check if valet is loaded
    if (!currentValet) {
      logger.error('❌ Current valet not loaded - attempting to reload...');
      await loadCurrentValet();

      // Check again after reload
      if (!currentValet) {
        Alert.alert(
          'Cannot Send Message',
          'Your valet profile failed to load. Please close and reopen this ticket.',
          [{text: 'OK'}]
        );
        return;
      }
    }

    try {
      setSendingMessage(true);
      logger.info('📤 Sending message from valet:', newMessage.trim());

      const {data, error} = await supabase
        .from('ticket_messages')
        .insert([
          {
            ticket_id: ticketId,
            sender_type: 'valet',
            sender_id: currentValet.id,
            message: newMessage.trim(),
          },
        ])
        .select()
        .single();

      if (error) {
        throw error;
      }

      logger.debug('✓ Message sent successfully');
      setNewMessage('');

      // Real-time subscription will add the message, but add it immediately for instant feedback
      setMessages(prev => [...prev, data]);

      // Show success feedback
      Alert.alert('Sent', 'Message sent to customer', [{text: 'OK'}], {cancelable: true});

      // Auto-scroll to bottom
      setTimeout(() => {
        messagesScrollRef.current?.scrollToEnd({animated: true});
      }, 100);
    } catch (error) {
      logger.error('❌ Error sending message:', error);
      logger.error('❌ Error details:', JSON.stringify(error, null, 2));
      Alert.alert(
        'Error Sending Message',
        `Failed to send message: ${error.message || 'Unknown error'}\n\nPlease check logs for details.`,
        [{text: 'OK'}]
      );
    } finally {
      setSendingMessage(false);
    }
  };

  const subscribeToTicket = () => {
    if (!ticketId) {
      return;
    }

    // Set up Supabase realtime subscription for this specific ticket
    const subscription = supabase
      .channel(`ticket_${ticketId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tickets',
          filter: `id=eq.${ticketId}`,
        },
        (payload) => {
          logger.debug('🔔 Ticket updated in real-time:', payload);
          if (payload.new) {
            // Real-time updates don't include joins, so reload the full ticket with role data
            loadTicket();
          }
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  };

  const loadTicket = async () => {
    try {
      // Load ticket with valet role information
      const {data: ticketData, error: ticketError} = await supabase
        .from('tickets')
        .select(`
          *,
          greeter:greeted_by(id, name, display_name),
          parker:parked_by(id, name, display_name),
          retriever:retrieving_by(id, name, display_name),
          deliverer:delivered_by(id, name, display_name),
          ready_marker:marked_ready_by(id, name, display_name),
          ticketer:ticketed_by(id, name, display_name)
        `)
        .eq('id', ticketId)
        .single();

      if (ticketError) {
        throw ticketError;
      }

      logger.debug('📋 Loaded ticket with role tracking:', ticketData);
      setTicket(ticketData);

      // Load customer's other vehicles if we have a customer
      if (ticketData?.customer_id) {
        await loadCustomerVehicles(ticketData.customer_id);
      }

      // Extract parking and payment info from ticket data
      extractParkingAndPaymentInfo(ticketData);

    } catch (error) {
      logger.error('Error loading ticket:', error);
      Alert.alert('Error', 'Failed to load ticket details');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadCustomerVehicles = async (customerId) => {
    try {
      const {data: vehicles, error: vehiclesError} = await supabase
        .from('vehicles')
        .select('*')
        .eq('owner_id', customerId);

      if (!vehiclesError && vehicles) {
        setCustomerVehicles(vehicles);
      }
    } catch (error) {
      logger.error('Error loading customer vehicles:', error);
    }
  };

  const extractParkingAndPaymentInfo = (ticketData) => {
    if (!ticketData) return;

    // Extract parking info
    setParkingInfo({
      location: ticketData.parking_location?.location_name || ticketData.parking_location_name || 'Unknown',
      locationCode: ticketData.parking_location?.location_code || ticketData.parking_spot || '-',
      parkedBy: ticketData.parked_by_valet?.full_name || 'Unknown Valet',
      parkedByPhone: ticketData.parked_by_valet?.phone_number,
      timestamp: ticketData.parked_at || ticketData.created_at,
    });

    // Extract payment info
    setPaymentInfo({
      amount: ticketData.charge_amount || ticketData.service_amount || 0,
      paymentMethod: ticketData.payment_method || 'pending',
      isPaid: ticketData.is_paid || false,
      paidCash: ticketData.payment_method === 'cash',
      paidAt: ticketData.paid_at,
      tip: ticketData.tip_amount || 0,
      total: (ticketData.charge_amount || 0) + (ticketData.tip_amount || 0),
    });
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadTicket();
  };

  const handleCallCustomer = () => {
    if (ticket?.customerPhone) {
      Linking.openURL(`tel:${ticket.customerPhone}`);
    }
  };

  const handleTextCustomer = () => {
    if (ticket?.customerPhone) {
      Linking.openURL(`sms:${ticket.customerPhone}`);
    }
  };

  const handleSendTicketLink = () => {
    if (!ticket) {
      Alert.alert('Error', 'Ticket not loaded');
      return;
    }

    // Show SMS method selection
    Alert.alert(
      '📱 Send Ticket Link',
      `Send ticket link to ${ticket.customerPhone || 'customer'}`,
      [
        {
          text: 'Twilio (844-ODV)',
          onPress: async () => {
            try {
              // TODO: Implement Twilio SMS send
              Alert.alert('Coming Soon', 'Twilio SMS integration');
            } catch (error) {
              Alert.alert('Error', 'Failed to send SMS via Twilio');
            }
          }
        },
        {
          text: 'My Phone 📱',
          onPress: async () => {
            try {
              const currentUser = await AsyncStorage.getItem('user');
              const user = currentUser ? JSON.parse(currentUser) : {};

              const result = await NativeSMSService.sendTicketLink(
                ticket,
                ticket.customerPhone,
                user.name || 'Valet',
                user.id
              );

              if (result.success) {
                Alert.alert('SMS App Opened', 'Review and send the ticket link');
              }
            } catch (error) {
              logger.error('Error sending native SMS:', error);
              Alert.alert('Error', 'Could not open SMS app');
            }
          }
        },
        {
          text: 'Cancel',
          style: 'cancel'
        }
      ]
    );
  };

  const handleReportIssue = (issueType) => {
    setShowOptionsMenu(false);

    Alert.alert(
      'Report Issue',
      `What type of issue would you like to report?`,
      [
        {
          text: 'Vehicle Damage',
          onPress: () => navigation.navigate('CreateClaim', { ticketId })
        },
        {
          text: 'Missing Item',
          onPress: () => handleMissingItem()
        },
        {
          text: 'Cancel',
          style: 'cancel'
        }
      ]
    );
  };

  const handleMissingItem = () => {
    Alert.alert(
      'Missing Item',
      'What item is missing?',
      [
        {
          text: 'Key',
          onPress: () => confirmMissingKey(),
          style: 'destructive'
        },
        {
          text: 'Other Item',
          onPress: () => Alert.alert('Other Item', 'Please describe the missing item in notes')
        },
        {
          text: 'Cancel',
          style: 'cancel'
        }
      ]
    );
  };

  const confirmMissingKey = () => {
    Alert.alert(
      'Missing Key Protocol',
      'This will activate incident response and notify management. Continue?',
      [
        {
          text: 'Yes, Report Missing Key',
          onPress: async () => {
            try {
              // TODO: Re-enable once KeyLossIncidentService is mobile-compatible
              // Temporarily disabled to fix build issues (Oct 10, 2025)
              Alert.alert(
                'Feature Coming Soon',
                'Automated key loss incident reporting will be available in the next update. Please contact management directly.',
                [{ text: 'OK' }]
              );

              /* DISABLED FOR BUILD FIX
              const { default: KeyLossIncidentService } = await import(
                '../../../odv-truest/src/lots/incidents/services/KeyLossIncidentService'
              );

              const result = await KeyLossIncidentService.reportMissingKey(ticketId, {
                incidentTime: ticket.receivedAt || new Date().toISOString(),
                reportedBy: 'valet_app',
                notes: 'Reported via GSeat-Pro mobile app'
              });

              if (result.success) {
                Alert.alert(
                  'Incident Reported',
                  `Missing key protocol activated. ${result.contacts?.immediate?.length || 0} vehicles identified for checking.`,
                  [{ text: 'OK' }]
                );
              } else {
                throw new Error(result.error);
              }
              */
            } catch (error) {
              logger.error('Error reporting missing key:', error);
              Alert.alert('Error', 'Failed to report missing key. Please notify manager directly.');
            }
          },
          style: 'destructive'
        },
        {
          text: 'Cancel',
          style: 'cancel'
        }
      ]
    );
  };

  const handleUpdateParkingLocation = async location => {
    setUpdating(true);
    try {
      await updateTicketStatus(ticketId, ticket.status, {
        parking_location_name: location.formatted,
        parking_details: location,
      });

      // If status is 'created', also mark as parked
      if (ticket.status === 'created' || ticket.status === 'intake') {
        await TicketRoleService.recordParker(ticketId, location);
      }

      // No alert needed - just close and reload
      setShowParkingInput(false);
      loadTicket(); // Reload to show updated info
    } catch (error) {
      logger.error('Error updating parking location:', error);
      Alert.alert('Error', 'Failed to update parking location');
    } finally {
      setUpdating(false);
    }
  };

  const handleMarkPaid = async () => {
    try {
      setUpdating(true);
      await updateTicketStatus(ticketId, ticket.status, {
        is_paid: true,
        paid_at: new Date().toISOString(),
        payment_method: 'cash',
      });

      Alert.alert('Success', 'Ticket marked as paid (cash)\n💵 Amount added to valet\'s til for reconciliation');
      loadTicket(); // Reload to show updated payment info
    } catch (error) {
      Alert.alert('Error', 'Failed to mark ticket as paid');
      logger.error('Error marking ticket as paid:', error);
    } finally {
      setUpdating(false);
    }
  };

  const handleMarkAsParked = async () => {
    Alert.alert(
      'Mark as Parked',
      'Are you sure you want to mark this vehicle as parked? This will change the status back to "parked".',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Mark as Parked',
          onPress: async () => {
            try {
              setUpdating(true);
              const {error} = await supabase
                .from('tickets')
                .update({
                  status: 'parked',
                  updated_at: new Date().toISOString(),
                })
                .eq('id', ticketId);

              if (error) throw error;

              logger.info('✅ Ticket marked as parked');
              Alert.alert('Success', 'Vehicle marked as parked');
              loadTicket(); // Reload to show updated status
            } catch (error) {
              logger.error('Error marking as parked:', error);
              Alert.alert('Error', 'Failed to mark vehicle as parked');
            } finally {
              setUpdating(false);
            }
          },
        },
      ]
    );
  };

  const handleRoleUpdate = (role, roleData) => {
    // Refresh ticket data when role is updated
    loadTicket();
  };

  const handleStatusChange = async (newStatus) => {
    try {
      setUpdating(true);
      setShowStatusDropdown(false);

      // Confirm status change
      Alert.alert(
        'Change Status',
        `Change ticket status from "${ticket.status}" to "${newStatus}"?`,
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => setUpdating(false)
          },
          {
            text: 'Change',
            onPress: async () => {
              try {
                await updateTicketStatus(ticketId, newStatus);
                Alert.alert('Success', `Status changed to ${newStatus}`);
                loadTicket(); // Reload to show updated status
              } catch (error) {
                logger.error('Error changing status:', error);
                
                // If it's an auth error, run diagnostics
                if (error.message?.includes('sign in') || error.message?.includes('Authentication') || error.message?.includes('Permission denied')) {
                  logger.info('Running auth diagnostics...');
                  const diagnostics = await AuthDiagnostics.diagnoseAuth();
                  logger.info('Diagnostics result:', diagnostics.summary);
                  
                  // Show specific error with troubleshooting option
                  Alert.alert(
                    'Authentication Error',
                    error.message,
                    [
                      {
                        text: 'View Details',
                        onPress: () => {
                          const details = `
Session: ${diagnostics.summary.hasSupabaseSession ? '✅' : '❌'}
Profile: ${diagnostics.summary.hasValetProfile ? '✅' : '❌'}
Auth: ${diagnostics.summary.isAuthenticated ? '✅' : '❌'}

${!diagnostics.summary.allChecksPass ? 'Try logging out and back in.' : 'Contact support if issue persists.'}`;
                          Alert.alert('Auth Diagnostics', details);
                        }
                      },
                      { text: 'OK' }
                    ]
                  );
                } else {
                  // Show the actual error message
                  const errorMessage = error.message || 'Failed to change status';
                  Alert.alert('Error', errorMessage);
                }
              } finally {
                setUpdating(false);
              }
            }
          }
        ]
      );
    } catch (error) {
      logger.error('Error in status change:', error);
      Alert.alert('Error', error.message || 'Failed to change status');
      setUpdating(false);
    }
  };

  // Get icon for each tab
  const getTabIcon = (tab) => {
    switch (tab) {
      case 'Customer':
        return 'person-outline';
      case 'Vehicle':
        return 'car-outline';
      case 'Payment':
        return 'card-outline';
      case 'Messages':
        return 'chatbubble-outline';
      default:
        return 'document-outline';
    }
  };

  const getStatusColor = status => {
    const statusColors = {
      created: COLORS.info,
      intake: COLORS.info,
      parked: COLORS.success,
      requested: COLORS.warning,
      pull: COLORS.warning,
      ready: COLORS.primary,
      delivered: COLORS.success,
    };
    return statusColors[status] || COLORS.textSecondary;
  };

  const getStatusIcon = status => {
    const statusIcons = {
      created: 'time',
      intake: 'create',
      parked: 'car',
      requested: 'notifications',
      pull: 'key',
      ready: 'checkmark-circle',
      delivered: 'checkbox',
    };
    return statusIcons[status] || 'help-circle';
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
      </View>
    );
  }

  if (!ticket) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle" size={48} color={COLORS.error} />
        <Text style={styles.errorText}>Ticket not found</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Fixed Background Logo Watermark */}
      <Image
        source={require('../../assets/images/odv-logo.png')}
        style={styles.backgroundLogo}
        resizeMode="contain"
      />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Ticket #{ticket.id?.slice(-6)}</Text>
          <Text style={styles.headerSubtitle}>
            {ticket.customer_name || 'Guest Customer'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setShowOptionsMenu(!showOptionsMenu)}
          style={styles.headerButton}
        >
          <Ionicons name="ellipsis-vertical" size={24} color={COLORS.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Options Menu - Subtle dropdown */}
      {showOptionsMenu && (
        <View style={styles.optionsMenu}>
          <TouchableOpacity
            style={styles.optionItem}
            onPress={() => {
              setShowOptionsMenu(false);
              navigation.navigate('TicketHistory', { ticketId });
            }}>
            <Ionicons name="time-outline" size={20} color={COLORS.textSecondary} />
            <Text style={styles.optionText}>View History</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.optionItem}
            onPress={() => {
              setShowOptionsMenu(false);
              navigation.navigate('TicketNotes', { ticketId });
            }}>
            <Ionicons name="document-text-outline" size={20} color={COLORS.textSecondary} />
            <Text style={styles.optionText}>Add Notes</Text>
          </TouchableOpacity>

          <View style={styles.optionDivider} />

          <TouchableOpacity
            style={styles.optionItem}
            onPress={() => {
              setShowOptionsMenu(false);
              handleSendTicketLink();
            }}>
            <Ionicons name="link-outline" size={20} color={COLORS.vegasGold} />
            <Text style={[styles.optionText, {color: COLORS.vegasGold}]}>Send Ticket Link</Text>
          </TouchableOpacity>

          <View style={styles.optionDivider} />

          <TouchableOpacity
            style={styles.optionItem}
            onPress={handleReportIssue}>
            <Ionicons name="alert-circle-outline" size={20} color={COLORS.textSecondary} />
            <Text style={styles.optionText}>Report Issue</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Enhanced Tab Bar */}
      <View style={styles.tabBar}>
        <View style={styles.tabContainer}>
          {['Customer', 'Vehicle', 'Payment', 'Messages'].map((tab, index) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.activeTab]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.7}
            >
              <View style={styles.tabContent}>
                <View>
                  <Ionicons
                    name={getTabIcon(tab)}
                    size={18}
                    color={activeTab === tab ? COLORS.vegasGold : COLORS.textSecondary}
                    style={styles.tabIcon}
                  />
                  {tab === 'Messages' && unreadCount > 0 && (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadBadgeText}>{unreadCount}</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
                  {tab}
                </Text>
              </View>
              {activeTab === tab && <View style={styles.tabIndicator} />}
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }>
        {/* Enhanced Status Card - Always visible */}
        <View style={styles.statusCardContainer}>
          <TouchableOpacity
            style={[
              styles.statusCard,
              {backgroundColor: getStatusColor(ticket.status) + '15'},
              {borderLeftColor: getStatusColor(ticket.status)},
            ]}
            onPress={() => setShowStatusDropdown(true)}
            activeOpacity={0.7}>
            <View style={styles.statusIconContainer}>
              <Ionicons
                name={getStatusIcon(ticket.status)}
                size={28}
                color={getStatusColor(ticket.status)}
              />
            </View>
            <View style={styles.statusInfo}>
              <Text
                style={[
                  styles.statusLabel,
                  {color: getStatusColor(ticket.status)},
                ]}>
                {ticket.status?.toUpperCase()}
              </Text>
              <Text style={styles.statusTime}>
                Created: {ticket.createdAt?.toDate().toLocaleString()}
              </Text>
              {ticket.updated_at && (
                <Text style={styles.statusUpdated}>
                  Updated: {new Date(ticket.updated_at).toLocaleString()}
                </Text>
              )}
            </View>
            <View style={styles.statusBadge}>
              <Text style={styles.statusBadgeText}>
                #{ticket.id?.slice(-4)}
              </Text>
            </View>
            <View style={styles.statusDropdownIcon}>
              <Ionicons name="chevron-down" size={20} color={getStatusColor(ticket.status)} />
            </View>
          </TouchableOpacity>
        </View>

        {/* Customer Tab */}
        {activeTab === 'Customer' && (
          <>
            {/* QR Code for Guest Vehicle Request */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Guest QR Code</Text>
              <View style={styles.qrContainer}>
                <View style={styles.qrCodeWrapper}>
                  <QRCode
                    value={`https://park.opendoorvalet.com/ticket/${ticket.id}`}
                    size={200}
                    color="#000"
                    backgroundColor="#fff"
                  />
                </View>
                <Text style={styles.qrInstructions}>
                  Guest scans to request vehicle
                </Text>
                <Text style={styles.qrSubtext}>
                  Ticket #{ticket.ticket_number || ticket.id?.slice(-6)}
                </Text>
              </View>
            </View>

            {/* Customer Information */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Customer Information</Text>
              <View style={styles.customerInfo}>
                <View style={styles.infoRow}>
                  <Ionicons name="call" size={20} color={COLORS.textSecondary} />
                  <Text style={styles.infoText}>
                    {ticket.customerPhone || 'No phone'}
                  </Text>
                </View>
                <View style={styles.customerActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={handleCallCustomer}
                    disabled={!ticket.customerPhone}>
                    <Ionicons name="call" size={18} color={COLORS.vegasGold} />
                    <Text style={styles.actionButtonText}>Call</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={handleTextCustomer}
                    disabled={!ticket.customerPhone}>
                    <Ionicons name="chatbox" size={18} color={COLORS.vegasGold} />
                    <Text style={styles.actionButtonText}>Text</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Customer's Other Vehicles */}
            {customerVehicles.length > 1 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  Customer's Other Vehicles ({customerVehicles.length - 1})
                </Text>
                {customerVehicles
                  .filter(v => v.id !== ticket.vehicle_id)
                  .map((vehicle, index) => (
                    <View key={vehicle.id} style={styles.infoRow}>
                      <Ionicons name="car-outline" size={20} color={COLORS.textSecondary} />
                      <Text style={styles.infoText}>
                        {`${vehicle.color || ''} ${vehicle.make || ''} ${vehicle.model || ''} - ${vehicle.license_plate || 'No Plate'}`.trim()}
                      </Text>
                    </View>
                  ))}
              </View>
            )}
          </>
        )}

        {/* Vehicle Tab */}
        {activeTab === 'Vehicle' && (
          <>
            {/* Vehicle Photo - Hero Image */}
            {(() => {
              // Extract photo URL from object or string (same logic as ActiveTicketCard)
              const rawPhotoData = ticket.photo_url || ticket.photoUrl || ticket.vehicle_photo || ticket.vehiclePhoto || ticket.photo || ticket.image;
              let photoUrl = null;
              if (rawPhotoData) {
                if (typeof rawPhotoData === 'object' && rawPhotoData.url) {
                  photoUrl = rawPhotoData.url;
                } else if (typeof rawPhotoData === 'string' && (rawPhotoData.startsWith('http://') || rawPhotoData.startsWith('https://'))) {
                  photoUrl = rawPhotoData;
                }
              }

              return photoUrl ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Vehicle Photo</Text>
                  <Image
                    source={{uri: photoUrl}}
                    style={styles.vehiclePhoto}
                    resizeMode="cover"
                  />
                </View>
              ) : null;
            })()}

            {/* Vehicle Information */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Vehicle Information</Text>
              <View style={styles.vehicleInfo}>
                <View style={styles.infoRow}>
                  <Ionicons name="car" size={20} color={COLORS.textSecondary} />
                  <Text style={styles.infoText}>
                    {ticket.vehicle_make && ticket.vehicle_model
                      ? `${ticket.vehicle_make} ${ticket.vehicle_model}`
                      : ticket.vehicle || 'Unknown Vehicle'}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Ionicons
                    name="pricetag"
                    size={20}
                    color={COLORS.textSecondary}
                  />
                  <Text style={styles.licensePlate}>
                    {ticket.licensePlate || '---'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Parking Location */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Parking Location</Text>
                <TouchableOpacity onPress={() => setShowParkingInput(true)}>
                  <Ionicons name="pencil" size={20} color={COLORS.vegasGold} />
                </TouchableOpacity>
              </View>
              <View style={styles.parkingInfo}>
                <Ionicons name="location" size={24} color={COLORS.vegasGold} />
                <Text style={styles.parkingLocation}>
                  {ticket.parking_location || ticket.parking_spot || 'Not set'}
                </Text>
              </View>
            </View>

            {/* Detailed Parking Information */}
            {parkingInfo && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Parking Details</Text>
                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Location:</Text>
                  <Text style={styles.tableValue}>{parkingInfo.location}</Text>
                </View>
                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Spot/Zone:</Text>
                  <Text style={styles.tableValue}>{parkingInfo.locationCode}</Text>
                </View>
                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Parked By:</Text>
                  <Text style={styles.tableValue}>{parkingInfo.parkedBy}</Text>
                </View>
                {parkingInfo.parkedByPhone && (
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabel}>Valet Phone:</Text>
                    <Text style={styles.tableValue}>{parkingInfo.parkedByPhone}</Text>
                  </View>
                )}
                <View style={styles.tableRow}>
                  <Text style={styles.tableLabel}>Timestamp:</Text>
                  <Text style={styles.tableValue}>
                    {parkingInfo.timestamp ? new Date(parkingInfo.timestamp).toLocaleString() : '-'}
                  </Text>
                </View>
              </View>
            )}

            {/* Role Tracking */}
            <TicketRoleTracker ticket={ticket} onRoleUpdate={handleRoleUpdate} />

            {/* Return to Parked - Show for requested/pull/ready/delivered statuses */}
            {ticket.status && ['requested', 'pull', 'ready', 'delivered', 'retrieving'].includes(ticket.status) && (
              <TouchableOpacity
                style={styles.returnToParkedButton}
                onPress={handleMarkAsParked}
                disabled={updating}>
                <Ionicons name="chevron-back" size={18} color={COLORS.vegasGold} />
                <Text style={styles.returnToParkedText}>Return to Parked</Text>
              </TouchableOpacity>
            )}

            {/* Service Information */}
            {ticket.rateLabel && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Service Information</Text>
                <View style={styles.infoRow}>
                  <Ionicons
                    name="pricetag"
                    size={20}
                    color={COLORS.textSecondary}
                  />
                  <Text style={styles.infoText}>{ticket.rateLabel}</Text>
                </View>
              </View>
            )}
          </>
        )}

        {/* Payment Tab */}
        {activeTab === 'Payment' && paymentInfo && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Payment Information</Text>
            <View style={styles.tableRow}>
              <Text style={styles.tableLabel}>Service Amount:</Text>
              <Text style={styles.tableValue}>${(paymentInfo.amount || 0).toFixed(2)}</Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={styles.tableLabel}>Tip:</Text>
              <Text style={styles.tableValue}>${(paymentInfo.tip || 0).toFixed(2)}</Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={[styles.tableLabel, styles.tableBold]}>Total:</Text>
              <Text style={[styles.tableValue, styles.tableBold]}>
                ${(paymentInfo.total || 0).toFixed(2)}
              </Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={styles.tableLabel}>Payment Method:</Text>
              <Text style={styles.tableValue}>{paymentInfo.paymentMethod}</Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={styles.tableLabel}>Paid:</Text>
              <Text style={[styles.tableValue, paymentInfo.isPaid ? styles.paidYes : styles.paidNo]}>
                {paymentInfo.isPaid ? 'YES' : 'NO'}
              </Text>
            </View>
            {paymentInfo.paidAt && (
              <View style={styles.tableRow}>
                <Text style={styles.tableLabel}>Paid At:</Text>
                <Text style={styles.tableValue}>
                  {new Date(paymentInfo.paidAt).toLocaleString()}
                </Text>
              </View>
            )}

            {/* Mark Paid Button */}
            {!paymentInfo.isPaid && (
              <TouchableOpacity
                style={styles.payButton}
                onPress={handleMarkPaid}
                disabled={updating}>
                <Ionicons name="cash-outline" size={24} color="#1a1a1a" />
                <View>
                  <Text style={styles.payButtonText}>Mark Paid (Cash)</Text>
                  <Text style={styles.payButtonSubtext}>
                    Goes to valet's til for reconciliation
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            {/* Cash Payment Notice */}
            {paymentInfo.paidCash && paymentInfo.isPaid && (
              <View style={styles.cashNotice}>
                <Ionicons name="cash" size={20} color="#2e7d32" />
                <View style={{flex: 1}}>
                  <Text style={styles.cashNoticeText}>
                    💵 Cash payment recorded - in valet's til
                  </Text>
                  <Text style={styles.cashNoticeSubtext}>
                    Will be reconciled with valet payout
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Messages Tab */}
        {activeTab === 'Messages' && (
          <View style={styles.messagesContainer}>
              {messagesLoading ? (
                <View style={styles.messagesLoadingContainer}>
                  <ActivityIndicator size="large" color={COLORS.vegasGold} />
                  <Text style={styles.messagesLoadingText}>Loading messages...</Text>
                </View>
              ) : messages.length === 0 ? (
                <View style={styles.noMessagesContainer}>
                  <Ionicons name="chatbubbles-outline" size={64} color={COLORS.textSecondary} />
                  <Text style={styles.noMessagesText}>No messages yet</Text>
                  <Text style={styles.noMessagesSubtext}>
                    Customer can send messages from their ticket page
                  </Text>
                </View>
              ) : (
                <ScrollView
                  ref={messagesScrollRef}
                  style={styles.messagesList}
                  contentContainerStyle={styles.messagesListContent}
                  onContentSizeChange={() =>
                    messagesScrollRef.current?.scrollToEnd({animated: true})
                  }>
                  {messages.map((msg, index) => {
                    const isValet = msg.sender_type === 'valet';
                    const isCustomer = msg.sender_type === 'customer';
                    const timestamp = new Date(msg.created_at);

                    return (
                      <View
                        key={msg.id}
                        style={[
                          styles.messageBubble,
                          isValet ? styles.valetBubble : styles.customerBubble,
                        ]}>
                        <View style={styles.messageBubbleHeader}>
                          <View style={styles.messageSender}>
                            <Ionicons
                              name={isValet ? 'person-circle' : 'chatbubble-ellipses'}
                              size={16}
                              color={isValet ? COLORS.vegasGold : '#4caf50'}
                            />
                            <Text style={styles.messageSenderText}>
                              {isValet
                                ? msg.sender_id === currentValet?.id
                                  ? 'You'
                                  : 'Valet'
                                : 'Customer'}
                            </Text>
                          </View>
                          <Text style={styles.messageTime}>
                            {timestamp.toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </Text>
                        </View>
                        <Text style={styles.messageText}>{msg.message}</Text>
                        {isCustomer && msg.read_at && (
                          <Text style={styles.messageReadStatus}>
                            <Ionicons name="checkmark-done" size={12} color="#888" /> Read
                          </Text>
                        )}
                      </View>
                    );
                  })}
                </ScrollView>
              )}

              {/* Message Input */}
              <View style={styles.messageInputContainer}>
                <TextInput
                  style={styles.messageInput}
                  placeholder="Type a message to customer..."
                  placeholderTextColor={COLORS.textSecondary}
                  value={newMessage}
                  onChangeText={setNewMessage}
                  multiline
                  maxLength={500}
                  editable={!sendingMessage}
                />
                <TouchableOpacity
                  style={[
                    styles.sendButton,
                    (!newMessage.trim() || sendingMessage) && styles.sendButtonDisabled,
                  ]}
                  onPress={handleSendMessage}
                  disabled={!newMessage.trim() || sendingMessage}>
                  {sendingMessage ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name="send" size={20} color="#fff" />
                  )}
                </TouchableOpacity>
              </View>
            </View>
        )}
      </ScrollView>

      {/* Parking Location Modal */}
      <ParkingLocationInput
        visible={showParkingInput}
        onClose={() => setShowParkingInput(false)}
        onConfirm={handleUpdateParkingLocation}
        value={ticket.parkingDetails}
      />

      {/* Status Dropdown Modal */}
      <Modal
        visible={showStatusDropdown}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowStatusDropdown(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowStatusDropdown(false)}>
          <View style={styles.statusDropdownModal}>
            <Text style={styles.statusDropdownTitle}>Change Status</Text>

            {/* Status Options */}
            {['parked', 'requested', 'retrieving', 'ready', 'delivered'].map((status) => (
              <TouchableOpacity
                key={status}
                style={[
                  styles.statusOption,
                  ticket.status === status && styles.currentStatusOption
                ]}
                onPress={() => handleStatusChange(status)}
                disabled={ticket.status === status}>
                <View style={styles.statusOptionContent}>
                  <Ionicons
                    name={getStatusIcon(status)}
                    size={20}
                    color={ticket.status === status ? COLORS.textSecondary : getStatusColor(status)}
                  />
                  <Text style={[
                    styles.statusOptionText,
                    ticket.status === status && styles.currentStatusText
                  ]}>
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </Text>
                  {ticket.status === status && (
                    <Text style={styles.currentStatusLabel}>Current</Text>
                  )}
                </View>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setShowStatusDropdown(false)}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    fontFamily: 'Poppins-Medium',
    color: COLORS.error,
    marginTop: 16,
    marginBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.vegasGold + '30',
    backgroundColor: COLORS.cardBg,
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  headerButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Poppins-Bold',
    color: COLORS.vegasGold,
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    fontFamily: 'Poppins-Medium',
    color: COLORS.text,
    marginTop: 2,
  },
  optionsMenu: {
    position: 'absolute',
    top: 72,
    right: 16,
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 10,
    minWidth: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 1000,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 14,
    borderRadius: 8,
  },
  optionText: {
    fontSize: 15,
    fontFamily: 'Poppins-Medium',
    color: COLORS.text,
    letterSpacing: 0.2,
  },
  optionDivider: {
    height: 1,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    marginVertical: 6,
  },
  scrollView: {
    flex: 1,
  },
  backgroundLogo: {
    position: 'absolute',
    width: 280,
    height: 180,
    top: '45%',
    left: '50%',
    transform: [{translateX: -140}, {translateY: -90}],
    opacity: 0.04,
    zIndex: 0,
    pointerEvents: 'none',
  },
  statusCardContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 16,
    borderLeftWidth: 5,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  statusIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  statusInfo: {
    flex: 1,
  },
  statusLabel: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  statusTime: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  statusUpdated: {
    fontSize: 11,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    opacity: 0.8,
  },
  statusBadge: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.4)',
  },
  statusBadgeText: {
    fontSize: 12,
    fontFamily: 'Poppins-Bold',
    letterSpacing: 0.8,
    color: COLORS.vegasGold,
  },
  statusDropdownIcon: {
    marginLeft: 8,
  },
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.15)',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 17,
    fontFamily: 'Poppins-Bold',
    color: COLORS.vegasGold,
    marginBottom: 18,
    letterSpacing: 0.5,
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(174, 163, 109, 0.25)',
    paddingBottom: 10,
    textTransform: 'uppercase',
    fontSize: 14,
  },
  qrContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  qrCodeWrapper: {
    padding: 20,
    backgroundColor: '#fff',
    borderRadius: 16,
    shadowColor: COLORS.vegasGold,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  qrInstructions: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    marginTop: 20,
    textAlign: 'center',
  },
  qrSubtext: {
    fontSize: 13,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
  },
  vehiclePhoto: {
    width: '100%',
    height: 240,
    borderRadius: 12,
    marginTop: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  vehicleInfo: {
    gap: 12,
  },
  customerInfo: {
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoText: {
    fontSize: 16,
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
    flex: 1,
  },
  licensePlate: {
    fontSize: 18,
    fontFamily: 'Poppins-Medium',
    color: COLORS.text,
    letterSpacing: 1,
  },
  customerActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    shadowColor: COLORS.vegasGold,
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  actionButtonText: {
    fontSize: 14,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.vegasGold,
    letterSpacing: 0.3,
  },
  parkingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  parkingLocation: {
    fontSize: 22,
    fontFamily: 'Poppins-Bold',
    color: COLORS.vegasGold,
    letterSpacing: 0.5,
    flex: 1,
  },
  parkingSubtext: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    marginTop: 4,
    marginLeft: 38,
  },
  returnToParkedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginTop: 12,
    marginBottom: 4,
    gap: 6,
  },
  returnToParkedText: {
    fontSize: 16,
    fontFamily: 'Poppins-Medium',
    color: COLORS.vegasGold,
    letterSpacing: 0.3,
  },
  backButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: COLORS.primary,
    borderRadius: 8,
  },
  backButtonText: {
    fontSize: 16,
    fontFamily: 'Poppins-Medium',
    color: '#fff',
  },
  // Table Row Styles
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border + '40',
  },
  tableLabel: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    flex: 1,
  },
  tableValue: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.text,
    flex: 2,
    textAlign: 'right',
  },
  tableBold: {
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    fontSize: 16,
  },
  paidYes: {
    color: '#4caf50',
    fontFamily: 'Poppins-Bold',
  },
  paidNo: {
    color: '#f44336',
    fontFamily: 'Poppins-Bold',
  },
  // Payment Button
  payButton: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderRadius: 12,
    marginTop: 16,
    gap: 14,
    shadowColor: COLORS.vegasGold,
    shadowOpacity: 0.4,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  payButtonText: {
    color: '#1a1a1a',
    fontSize: 17,
    fontFamily: 'Poppins-Bold',
    letterSpacing: 0.5,
  },
  payButtonSubtext: {
    color: '#1a1a1a',
    fontSize: 12,
    fontFamily: 'Poppins-Medium',
    opacity: 0.8,
    marginTop: 2,
  },
  // Cash Payment Notice
  cashNotice: {
    backgroundColor: '#e8f5e9',
    flexDirection: 'row',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#4caf50',
    gap: 12,
  },
  cashNoticeText: {
    fontSize: 14,
    fontFamily: 'Poppins-SemiBold',
    color: '#2e7d32',
  },
  cashNoticeSubtext: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: '#2e7d32',
    marginTop: 4,
  },
  // Enhanced Tab Bar Styles
  tabBar: {
    backgroundColor: COLORS.cardBg,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.vegasGold + '20',
    paddingHorizontal: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  tabContainer: {
    flexDirection: 'row',
    gap: 4,
  },
  tab: {
    flex: 1,
    position: 'relative',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    marginVertical: 6,
  },
  activeTab: {
    backgroundColor: 'rgba(174, 163, 109, 0.12)',
  },
  tabContent: {
    alignItems: 'center',
    gap: 5,
  },
  tabIcon: {
    marginBottom: 2,
  },
  tabText: {
    fontSize: 11,
    fontFamily: 'Poppins-Medium',
    color: COLORS.textSecondary,
    letterSpacing: 0.3,
  },
  activeTabText: {
    color: COLORS.vegasGold,
    fontFamily: 'Poppins-Bold',
    fontSize: 12,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: '20%',
    right: '20%',
    height: 3,
    backgroundColor: COLORS.vegasGold,
    borderRadius: 2,
    shadowColor: COLORS.vegasGold,
    shadowOpacity: 0.6,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
  // Placeholder Styles
  placeholderContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  placeholderText: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    marginTop: 8,
  },
  placeholderSubtext: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  // Status Dropdown Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusDropdownModal: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    padding: 24,
    margin: 20,
    minWidth: 300,
    maxWidth: 340,
    borderWidth: 2,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  statusDropdownTitle: {
    fontSize: 20,
    fontFamily: 'Poppins-Bold',
    color: COLORS.vegasGold,
    textAlign: 'center',
    marginBottom: 24,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  statusOption: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 10,
    marginBottom: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  currentStatusOption: {
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderColor: 'rgba(174, 163, 109, 0.4)',
    borderWidth: 2,
  },
  statusOptionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusOptionText: {
    fontSize: 16,
    fontFamily: 'Poppins-Medium',
    color: COLORS.text,
    flex: 1,
  },
  currentStatusText: {
    color: COLORS.textSecondary,
  },
  currentStatusLabel: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  cancelButton: {
    marginTop: 16,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  cancelButtonText: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.vegasGold,
    letterSpacing: 0.3,
  },
  // Unread Badge Styles
  unreadBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#f44336',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: COLORS.cardBg,
  },
  unreadBadgeText: {
    fontSize: 10,
    fontFamily: 'Poppins-Bold',
    color: '#fff',
  },
  // Messaging Styles
  messagesContainer: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.15)',
  },
  messagesLoadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  messagesLoadingText: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.textSecondary,
    marginTop: 12,
  },
  noMessagesContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  noMessagesText: {
    fontSize: 18,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    marginTop: 16,
  },
  noMessagesSubtext: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
  },
  messagesList: {
    flex: 1,
    paddingHorizontal: 16,
  },
  messagesListContent: {
    paddingTop: 16,
    paddingBottom: 16,
  },
  messageBubble: {
    marginBottom: 16,
    padding: 12,
    borderRadius: 12,
    maxWidth: '80%',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  valetBubble: {
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  customerBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#e8f5e9',
    borderWidth: 1,
    borderColor: '#4caf50',
  },
  messageBubbleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  messageSender: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  messageSenderText: {
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
  },
  messageTime: {
    fontSize: 11,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
  },
  messageText: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
    lineHeight: 20,
  },
  messageReadStatus: {
    fontSize: 10,
    fontFamily: 'Poppins-Regular',
    color: '#888',
    marginTop: 4,
    textAlign: 'right',
  },
  messageInputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
    backgroundColor: COLORS.cardBg,
    gap: 10,
  },
  messageInput: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.vegasGold,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.vegasGold,
    shadowOpacity: 0.4,
    shadowRadius: 6,
    shadowOffset: {width: 0, height: 3},
    elevation: 4,
  },
  sendButtonDisabled: {
    backgroundColor: COLORS.textSecondary,
    opacity: 0.5,
  },
});

export default TicketDetailScreen;
