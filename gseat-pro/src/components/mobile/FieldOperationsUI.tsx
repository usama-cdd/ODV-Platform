import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Platform,
  Dimensions,
} from 'react-native';
import {
  QrCode,
  Car,
  DollarSign,
  MapPin,
  Clock,
  Users,
  Bell,
  Settings,
  WiFiOff,
  WiFi,
  AlertCircle,
  CheckCircle,
  Camera,
  Menu,
  X,
  Sync,
} from 'lucide-react-native';
import {format} from 'date-fns';

import {MobileTicketScanner} from './MobileTicketScanner';
import {VehicleQuickEntry} from './VehicleQuickEntry';
import {MobilePay} from './MobilePay';
import {OfflineTicketManager} from './OfflineTicketManager';
import {SyncCoordinator} from './SyncCoordinator';
import {NotificationHandler} from './NotificationHandler';

const {width, height} = Dimensions.get('window');

interface FieldOperationsData {
  valetInfo: {
    id: string;
    name: string;
    avatar?: string;
    shift: {
      startTime: string;
      endTime: string;
      lotId: string;
      lotName: string;
    };
    stats: {
      ticketsProcessed: number;
      paymentsCollected: number;
      totalRevenue: number;
    };
  };
  currentTickets: any[];
  recentActivities: any[];
  syncStatus: any;
  networkStatus: boolean;
  notifications: any[];
}

interface FieldOperationsUIProps {
  valetId: string;
  onLogout: () => void;
}

export const FieldOperationsUI: React.FC<FieldOperationsUIProps> = ({
  valetId,
  onLogout,
}) => {
  const [data, setData] = useState<FieldOperationsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal states
  const [showScanner, setShowScanner] = useState(false);
  const [showVehicleEntry, setShowVehicleEntry] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  // Selected data for modals
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [paymentAmount, setPaymentAmount] = useState(0);

  // Service references
  const offlineManager = useRef(new OfflineTicketManager()).current;
  const syncCoordinator = useRef(SyncCoordinator.getInstance()).current;
  const notificationHandler = useRef(NotificationHandler.getInstance()).current;

  useEffect(() => {
    initializeServices();
    loadFieldData();
    setupListeners();

    return () => {
      cleanup();
    };
  }, []);

  const initializeServices = async () => {
    try {
      await notificationHandler.initializeNotifications();
      console.log('Field operations services initialized');
    } catch (error) {
      console.error('Service initialization error:', error);
    }
  };

  const loadFieldData = async () => {
    try {
      setLoading(true);

      // Load valet information
      const valetInfo = await loadValetInfo();

      // Load current tickets
      const currentTickets = await offlineManager.getTickets({
        valetId,
        status: 'scanned',
      });

      // Load recent activities
      const recentActivities = await loadRecentActivities();

      // Get sync status
      const syncStatus = await syncCoordinator.getSyncStatus();

      // Get notifications
      const notifications = notificationHandler.getNotifications({
        unreadOnly: true,
        limit: 5,
      });

      setData({
        valetInfo,
        currentTickets: currentTickets.slice(0, 10),
        recentActivities,
        syncStatus,
        networkStatus: syncStatus.isOnline,
        notifications,
      });

    } catch (error) {
      console.error('Failed to load field data:', error);
      Alert.alert('Error', 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const setupListeners = () => {
    // Sync status listener
    syncCoordinator.addStatusListener(status => {
      if (data) {
        setData(prev =>
          prev
            ? {...prev, syncStatus: status, networkStatus: status.isOnline}
            : null,
        );
      }
    });

    // Notification listener
    notificationHandler.addListener(notifications => {
      if (data) {
        setData(prev =>
          prev
            ? {
                ...prev,
                notifications: notifications.filter(n => !n.read).slice(0, 5),
              }
            : null,
        );
      }
    });
  };

  const cleanup = () => {
    // Remove listeners
    syncCoordinator.removeStatusListener(() => {});
    notificationHandler.removeListener(() => {});
  };

  const loadValetInfo = async () => {
    // This would load from your user service
    return {
      id: valetId,
      name: 'John Doe',
      shift: {
        startTime: '08:00',
        endTime: '17:00',
        lotId: 'LOT_001',
        lotName: 'Main Parking',
      },
      stats: {
        ticketsProcessed: 23,
        paymentsCollected: 18,
        totalRevenue: 450.75,
      },
    };
  };

  const loadRecentActivities = async () => {
    // This would load recent activities from your service
    return [
      {
        id: '1',
        type: 'ticket_scanned',
        title: 'Ticket Scanned',
        description: 'BMW X5 - Blue',
        timestamp: Date.now() - 300000,
        status: 'completed',
      },
      {
        id: '2',
        type: 'payment_processed',
        title: 'Payment Processed',
        description: '$15.00 - Cash',
        timestamp: Date.now() - 600000,
        status: 'completed',
      },
      {
        id: '3',
        type: 'vehicle_registered',
        title: 'Vehicle Registered',
        description: 'Honda Civic - White',
        timestamp: Date.now() - 900000,
        status: 'completed',
      },
    ];
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadFieldData();
    setRefreshing(false);
  };

  const handleTicketScanned = async (ticket: any) => {
    try {
      // Add to recent activities
      if (data) {
        const newActivity = {
          id: ticket.id,
          type: 'ticket_scanned',
          title: 'Ticket Scanned',
          description: `${ticket.vehicleInfo?.make || 'Vehicle'} - ${
            ticket.vehicleInfo?.color || 'Unknown'
          }`,
          timestamp: ticket.timestamp,
          status: 'completed',
        };

        setData(prev =>
          prev
            ? {
                ...prev,
                recentActivities: [
                  newActivity,
                  ...prev.recentActivities.slice(0, 9),
                ],
                valetInfo: {
                  ...prev.valetInfo,
                  stats: {
                    ...prev.valetInfo.stats,
                    ticketsProcessed: prev.valetInfo.stats.ticketsProcessed + 1,
                  },
                },
              }
            : null,
        );

      setShowScanner(false);

      // Show payment option
      setTimeout(() => {
        setSelectedTicket(ticket);
        setPaymentAmount(15.0); // Default parking fee
        setShowPayment(true);
      }, 1000);
    } catch (error) {
      console.error('Error handling scanned ticket:', error);
    }
  };

  const handleVehicleSaved = async (vehicle: any) => {
    try {
      // Add to recent activities
      if (data) {
        const newActivity = {
          id: vehicle.id,
          type: 'vehicle_registered',
          title: 'Vehicle Registered',
          description: `${vehicle.make} ${vehicle.model} - ${vehicle.color}`,
          timestamp: vehicle.timestamp,
          status: 'completed',
        };

        setData(prev =>
          prev
            ? {
                ...prev,
                recentActivities: [
                  newActivity,
                  ...prev.recentActivities.slice(0, 9),
                ],
              }
            : null,
        );
      }

      setShowVehicleEntry(false);

      // Send notification
      await notificationHandler.sendNotification(
        'Vehicle Registered',
        `${vehicle.make} ${vehicle.model} registered successfully`,
        'system',
      );
    } catch (error) {
      console.error('Error handling vehicle save:', error);
    }
  };

  const handlePaymentComplete = async (payment: any) => {
    try {
      // Update stats
      if (data) {
        setData(prev =>
          prev
            ? {
                ...prev,
                valetInfo: {
                  ...prev.valetInfo,
                  stats: {
                    ...prev.valetInfo.stats,
                    paymentsCollected:
                      prev.valetInfo.stats.paymentsCollected + 1,
                    totalRevenue:
                      prev.valetInfo.stats.totalRevenue + payment.amount,
                  },
                },
              }
            : null,
        );

      setShowPayment(false);
      setSelectedTicket(null);

      // Send notification
      await notificationHandler.sendNotification(
        'Payment Processed',
        `$${payment.amount.toFixed(2)} payment completed`,
        'payment',
        'normal',
      );
    } catch (error) {
      console.error('Error handling payment completion:', error);
    }
  };

  const handleForceSync = async () => {
    try {
      const result = await syncCoordinator.forceSyncAll();
      Alert.alert(
        'Sync Complete',
        `${result.success} items synced successfully${
          result.failed > 0 ? `, ${result.failed} failed` : ''
        }`,
      );
      await loadFieldData();
    } catch (error: any) {
      Alert.alert('Sync Error', error.message || 'Failed to sync data');
    }
  };

  const formatCurrency = (amount: number): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'ticket_scanned':
        return QrCode;
      case 'payment_processed':
        return DollarSign;
      case 'vehicle_registered':
        return Car;
      default:
        return Clock;
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading Field Operations...</Text>
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.errorContainer}>
        <AlertCircle size={48} color="#FF3B30" />
        <Text style={styles.errorText}>Failed to load field data</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadFieldData}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => setShowMenu(true)}>
            <Menu size={24} color="#333" />
          </TouchableOpacity>
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>Field Operations</Text>
            <Text style={styles.headerSubtitle}>
              {data.valetInfo.shift.lotName}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {/* Network Status */}
          <View
            style={[
              styles.statusIndicator,
              {backgroundColor: data.networkStatus ? '#4CAF50' : '#FF9500'},
            ]}>
            {data.networkStatus ? (
              <WiFi size={16} color="#ffffff" />
            ) : (
              <WiFiOff size={16} color="#ffffff" />
            )}
          </View>

          {/* Notifications */}
          <TouchableOpacity
            style={styles.notificationButton}
            onPress={() => setShowNotifications(true)}>
            <Bell size={24} color="#333" />
            {data.notifications.length > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationBadgeText}>
                  {data.notifications.length}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }>
        {/* Sync Status Banner */}
        {data.syncStatus.pendingItems > 0 && (
          <View style={styles.syncBanner}>
            <View style={styles.syncBannerContent}>
              <Sync size={20} color="#007AFF" />
              <Text style={styles.syncBannerText}>
                {data.syncStatus.pendingItems} items pending sync
              </Text>
              <TouchableOpacity onPress={handleForceSync}>
                <Text style={styles.syncBannerAction}>Sync Now</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <QrCode size={24} color="#007AFF" />
            <Text style={styles.statValue}>
              {data.valetInfo.stats.ticketsProcessed}
            </Text>
            <Text style={styles.statLabel}>Tickets</Text>
          </View>

          <View style={styles.statCard}>
            <DollarSign size={24} color="#4CAF50" />
            <Text style={styles.statValue}>
              {data.valetInfo.stats.paymentsCollected}
            </Text>
            <Text style={styles.statLabel}>Payments</Text>
          </View>

          <View style={styles.statCard}>
            <DollarSign size={24} color="#FF9500" />
            <Text style={styles.statValue}>
              {formatCurrency(data.valetInfo.stats.totalRevenue)}
            </Text>
            <Text style={styles.statLabel}>Revenue</Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionGrid}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => setShowScanner(true)}>
              <View style={styles.actionIconContainer}>
                <QrCode size={28} color="#ffffff" />
              </View>
              <Text style={styles.actionButtonText}>Scan Ticket</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => setShowVehicleEntry(true)}>
              <View style={styles.actionIconContainer}>
                <Car size={28} color="#ffffff" />
              </View>
              <Text style={styles.actionButtonText}>Add Vehicle</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => {
                setPaymentAmount(15.0);
                setShowPayment(true);
              }}>
              <View style={styles.actionIconContainer}>
                <DollarSign size={28} color="#ffffff" />
              </View>
              <Text style={styles.actionButtonText}>Quick Pay</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton} onPress={() => {}}>
              <View style={styles.actionIconContainer}>
                <Camera size={28} color="#ffffff" />
              </View>
              <Text style={styles.actionButtonText}>Photo</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Current Tickets */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Active Tickets</Text>
          {data.currentTickets.length === 0 ? (
            <View style={styles.emptyState}>
              <QrCode size={48} color="#ccc" />
              <Text style={styles.emptyStateText}>No active tickets</Text>
              <Text style={styles.emptyStateSubtext}>
                Scan a ticket to get started
              </Text>
            </View>
          ) : (
            <View style={styles.ticketsList}>
              {data.currentTickets.map((ticket, index) => (
                <TouchableOpacity key={ticket.id} style={styles.ticketCard}>
                  <View style={styles.ticketInfo}>
                    <Text style={styles.ticketId}>#{ticket.id.slice(-6)}</Text>
                    <Text style={styles.ticketVehicle}>
                      {ticket.vehicleInfo?.make || 'Unknown'} -{' '}
                      {ticket.vehicleInfo?.color || 'Unknown'}
                    </Text>
                    <Text style={styles.ticketTime}>
                      {format(new Date(ticket.timestamp), 'HH:mm')}
                    </Text>
                  </View>
                  <View style={styles.ticketActions}>
                    <TouchableOpacity
                      style={styles.ticketActionButton}
                      onPress={() => {
                        setSelectedTicket(ticket);
                        setPaymentAmount(15.0);
                        setShowPayment(true);
                      }}>
                      <DollarSign size={16} color="#007AFF" />
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Recent Activities */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Activities</Text>
          <View style={styles.activitiesList}>
            {data.recentActivities.map((activity, index) => {
              const IconComponent = getActivityIcon(activity.type);
              return (
                <View key={activity.id} style={styles.activityCard}>
                  <View style={styles.activityIcon}>
                    <IconComponent size={20} color="#007AFF" />
                  </View>
                  <View style={styles.activityInfo}>
                    <Text style={styles.activityTitle}>{activity.title}</Text>
                    <Text style={styles.activityDescription}>
                      {activity.description}
                    </Text>
                    <Text style={styles.activityTime}>
                      {format(new Date(activity.timestamp), 'HH:mm')}
                    </Text>
                  </View>
                  <CheckCircle size={16} color="#4CAF50" />
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Modals */}
      {showScanner && (
        <MobileTicketScanner
          onTicketScanned={handleTicketScanned}
          onScannerClose={() => setShowScanner(false)}
          valetId={valetId}
          lotId={data.valetInfo.shift.lotId}
        />
      )}

      {showVehicleEntry && (
        <VehicleQuickEntry
          onVehicleSaved={handleVehicleSaved}
          onClose={() => setShowVehicleEntry(false)}
        />
      )}

      {showPayment && (
        <MobilePay
          ticketId={selectedTicket?.id || `quick_pay_${Date.now()}`}
          valetId={valetId}
          lotId={data.valetInfo.shift.lotId}
          onPaymentComplete={handlePaymentComplete}
          onClose={() => {
            setShowPayment(false);
            setSelectedTicket(null);
          }}
          suggestedAmount={paymentAmount}
        />
      )}

      {/* Side Menu Modal */}
      <Modal visible={showMenu} transparent animationType="slide">
        <View style={styles.menuOverlay}>
          <View style={styles.menuContainer}>
            <View style={styles.menuHeader}>
              <Text style={styles.menuTitle}>Field Operations</Text>
              <TouchableOpacity onPress={() => setShowMenu(false)}>
                <X size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.menuContent}>
              <TouchableOpacity
                style={styles.menuItem}
                onPress={handleForceSync}>
                <Sync size={20} color="#007AFF" />
                <Text style={styles.menuItemText}>Force Sync</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.menuItem} onPress={() => {}}>
                <Settings size={20} color="#666" />
                <Text style={styles.menuItemText}>Settings</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.menuItem, styles.logoutItem]}
                onPress={onLogout}>
                <Text style={styles.logoutText}>Logout</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
    marginTop: 15,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    color: '#333',
    marginTop: 15,
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerInfo: {
    marginLeft: 15,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  statusIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationButton: {
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  syncBanner: {
    backgroundColor: '#e3f2fd',
    borderRadius: 8,
    padding: 15,
    marginTop: 15,
  },
  syncBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  syncBannerText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    color: '#007AFF',
  },
  syncBannerAction: {
    fontSize: 14,
    fontWeight: '500',
    color: '#007AFF',
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 15,
    marginTop: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  section: {
    marginTop: 25,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 15,
  },
  actionButton: {
    width: (width - 55) / 2,
    backgroundColor: '#007AFF',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  actionIconContainer: {
    width: 56,
    height: 56,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '500',
    color: '#666',
    marginTop: 15,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 5,
  },
  ticketsList: {
    gap: 10,
  },
  ticketCard: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ticketInfo: {
    flex: 1,
  },
  ticketId: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  ticketVehicle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  ticketTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  ticketActions: {
    flexDirection: 'row',
    gap: 10,
  },
  ticketActionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f0f7ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activitiesList: {
    gap: 10,
  },
  activityCard: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
  },
  activityIcon: {
    width: 40,
    height: 40,
    backgroundColor: '#f0f7ff',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
  },
  activityInfo: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  activityDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  activityTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  // Menu Modal Styles
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  menuContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: width * 0.8,
    backgroundColor: '#ffffff',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
  },
  menuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  menuTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  menuContent: {
    flex: 1,
    paddingTop: 20,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    gap: 15,
  },
  menuItemText: {
    fontSize: 16,
    color: '#333',
  },
  logoutItem: {
    marginTop: 'auto',
    marginBottom: 50,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FF3B30',
  },
});

export default FieldOperationsUI;
