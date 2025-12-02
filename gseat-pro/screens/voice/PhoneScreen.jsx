import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  StyleSheet,
  SafeAreaView,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
  TextInput,
  Vibration,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import PhoneService from '../../services/PhoneService';
import PhoneMonitoringService from '../../services/PhoneMonitoringService';
import DTMFSoundService from '../../services/DTMFSoundService';
import ContactSearchService from '../../services/ContactSearchService';
import logger from '../../utils/logger/LoggerService.js';

const VEGAS_GOLD = '#AEA36D';
const PRODUCT_NAME = 'GSeat Line';

const formatTimestamp = timestamp => {
  if (!timestamp) {
    return 'Unknown time';
  }

  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown time';
  }

  return date.toLocaleTimeString();
};

const PhoneScreen = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  // State management
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('dialer');
  const [phoneLines, setPhoneLines] = useState([]);
  const [recentMessages, setRecentMessages] = useState([]);
  const [recentCalls, setRecentCalls] = useState([]);
  const [systemHealth, setSystemHealth] = useState('healthy');
  const [monitoringActive, setMonitoringActive] = useState(false);
  const [stats, setStats] = useState({
    totalLines: 0,
    activeLines: 0,
    todayMessages: 0,
    todayCalls: 0,
  });
  const [showSMSModal, setShowSMSModal] = useState(false);
  const [showCallModal, setShowCallModal] = useState(false);
  const [selectedLine, setSelectedLine] = useState(null);

  const checkBadgeAccess = useCallback(async () => {
    try {
      setLoading(true);

      const badgeAccess = await PhoneService.checkAccess();
      setHasAccess(badgeAccess);

      if (!badgeAccess) {
        Alert.alert(
          'Access Denied',
          'You need the odv-phone badge to access the phone system.',
          [{text: 'OK', onPress: () => navigation.goBack()}],
        );
      }
    } catch (error) {
      logger.error('Error checking badge access:', error);
      Alert.alert('Error', 'Failed to verify access permissions.');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  }, [navigation]);

  const loadPhoneData = useCallback(async () => {
    try {
      setRefreshing(true);

      const [lines, messages, calls, statsResult] = await Promise.all([
        PhoneService.getPhoneLines(),
        PhoneService.getRecentMessages(20),
        PhoneService.getRecentCalls(20),
        PhoneService.getStats(),
      ]);

      setPhoneLines(lines);
      setRecentMessages(messages);
      setRecentCalls(calls);
      setStats(statsResult);

      // Auto-select first phone line if none selected
      if (lines.length > 0 && !selectedLine) {
        setSelectedLine(lines[0]);
      }
    } catch (error) {
      logger.error('Error loading phone data:', error);
      Alert.alert('Error', 'Failed to load communication data.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  const initializeMonitoring = useCallback(async () => {
    try {
      await PhoneMonitoringService.startMonitoring();
      setMonitoringActive(true);

      setSystemHealth('healthy');
      logger.debug('📞 Phone monitoring initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize monitoring:', error);
      setMonitoringActive(false);
      setSystemHealth('degraded');
    }
  }, []);

  const handleSendSMS = useCallback(
    async (to, body) => {
      try {
        if (!selectedLine) {
          Alert.alert('Error', 'Please select a phone line first.');
          return;
        }

        await PhoneService.sendSMS(to, selectedLine.id, body);
        Alert.alert('Success', 'SMS sent successfully!');
        setShowSMSModal(false);

        // Refresh data to show new message
        loadPhoneData();
      } catch (error) {
        logger.error('Error sending SMS:', error);
        Alert.alert('Error', 'Failed to send SMS: ' + error.message);
      }
    },
    [selectedLine, loadPhoneData],
  );

  const handleInitiateCall = useCallback(
    async to => {
      try {
        if (!selectedLine) {
          Alert.alert('Error', 'Please select a phone line first.');
          return;
        }

        await PhoneService.initiateCall(to, selectedLine.id);
        Alert.alert('Success', 'Call initiated successfully!');
        setShowCallModal(false);

        // Refresh data to show new call
        loadPhoneData();
      } catch (error) {
        logger.error('Error initiating call:', error);
        Alert.alert('Error', 'Failed to initiate call: ' + error.message);
      }
    },
    [selectedLine, loadPhoneData],
  );

  const openSMSModal = useCallback(line => {
    setSelectedLine(line);
    setShowSMSModal(true);
  }, []);

  const openCallModal = useCallback(line => {
    setSelectedLine(line);
    setShowCallModal(true);
  }, []);

  const onRefresh = useCallback(() => {
    if (hasAccess) {
      loadPhoneData();
    }
  }, [hasAccess, loadPhoneData]);

  useEffect(() => {
    checkBadgeAccess();
  }, [checkBadgeAccess]);

  useEffect(() => {
    if (hasAccess) {
      loadPhoneData();
      initializeMonitoring();

      // Initialize DTMF sounds for phone dialer
      DTMFSoundService.initialize().catch(error => {
        logger.debug('DTMF initialization failed (non-critical):', error);
      });
    }
  }, [hasAccess, loadPhoneData, initializeMonitoring]);

  useEffect(() => {
    return () => {
      if (monitoringActive) {
        PhoneMonitoringService.stopMonitoring();
      }
    };
  }, [monitoringActive]);

  // Loading screen
  if (loading) {
    return (
      <SafeAreaView style={[styles.container, {paddingTop: insets.top}]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={VEGAS_GOLD} />
          <Text style={styles.loadingText}>Checking access permissions...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Access denied screen
  if (!hasAccess) {
    return (
      <SafeAreaView style={[styles.container, {paddingTop: insets.top}]}>
        <View style={styles.accessDeniedContainer}>
          <Icon name="shield-lock" size={80} color="#666" />
          <Text style={styles.accessDeniedTitle}>Access Restricted</Text>
          <Text style={styles.accessDeniedText}>
            {PRODUCT_NAME} access requires the odv-phone badge.
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}>
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, {paddingTop: insets.top}]}>
      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        {[
          {id: 'dialer', label: 'Dialer', icon: 'dialpad'},
          {id: 'lines', label: 'Lines', icon: 'phone'},
          {id: 'activity', label: 'Activity', icon: 'history'},
          {id: 'settings', label: 'Settings', icon: 'cog'},
        ].map(tab => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.tab, activeTab === tab.id && styles.activeTab]}
            onPress={() => setActiveTab(tab.id)}>
            <Icon
              name={tab.icon}
              size={20}
              color={activeTab === tab.id ? VEGAS_GOLD : '#666'}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === tab.id && styles.activeTabText,
              ]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Content */}
      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={VEGAS_GOLD}
          />
        }>
        {activeTab === 'dialer' && (
          <DialerView
            phoneLines={phoneLines}
            selectedLine={selectedLine}
            onLineSelect={setSelectedLine}
            onInitiateCall={openCallModal}
            onSendSMS={openSMSModal}
            onSwitchToLinesTab={() => setActiveTab('lines')}
          />
        )}
        {activeTab === 'lines' && (
          <LinesView
            phoneLines={phoneLines}
            selectedLine={selectedLine}
            onLineSelect={setSelectedLine}
            onInitiateCall={openCallModal}
            onSendSMS={openSMSModal}
          />
        )}
        {activeTab === 'activity' && (
          <ActivityView
            recentMessages={recentMessages}
            recentCalls={recentCalls}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsView
            phoneLines={phoneLines}
            systemHealth={systemHealth}
            monitoringActive={monitoringActive}
            stats={stats}
          />
        )}
      </ScrollView>

      <SMSModal
        visible={showSMSModal}
        onClose={() => setShowSMSModal(false)}
        onSend={handleSendSMS}
        selectedLine={selectedLine}
      />

      <CallModal
        visible={showCallModal}
        onClose={() => setShowCallModal(false)}
        onCall={handleInitiateCall}
        selectedLine={selectedLine}
      />
    </SafeAreaView>
  );
};

// Helper functions for contact display
const getContactTypeColor = (type) => {
  const colors = {
    'client_contact': '#4CAF50',
    'crm_contact': '#2196F3',
    'customer': '#FF9800',
    'client': '#9C27B0'
  };
  return colors[type] || '#666';
};

const getContactTypeLabel = (type) => {
  const labels = {
    'client_contact': 'Contact',
    'crm_contact': 'CRM',
    'customer': 'Customer',
    'client': 'Client'
  };
  return labels[type] || 'Contact';
};

// Lines View Component
const LinesView = ({phoneLines, selectedLine, onLineSelect, onInitiateCall, onSendSMS}) => (
  <View style={styles.linesContainer}>
    <Text style={styles.sectionTitle}>Phone Lines</Text>

    {phoneLines.length === 0 ? (
      <View style={styles.noLinesContainer}>
        <Icon name="phone-off" size={48} color="#666" />
        <Text style={styles.noLinesText}>No phone lines available</Text>
        <Text style={styles.noLinesSubtext}>Contact your administrator to set up phone access.</Text>
      </View>
    ) : (
      <View style={styles.linesList}>
        {phoneLines.map((line) => (
          <TouchableOpacity
            key={line.id}
            style={[
              styles.lineCard,
              selectedLine?.id === line.id && styles.selectedLineCard
            ]}
            onPress={() => onLineSelect(line)}
          >
            <View style={styles.lineHeader}>
              <View style={styles.lineInfo}>
                <Icon
                  name="phone"
                  size={20}
                  color={selectedLine?.id === line.id ? '#000' : VEGAS_GOLD}
                />
                <Text style={[
                  styles.lineName,
                  selectedLine?.id === line.id && styles.selectedLineName
                ]}>
                  {line.displayName || line.twilioNumber}
                </Text>
              </View>
              {selectedLine?.id === line.id && (
                <View style={styles.selectedBadge}>
                  <Text style={styles.selectedBadgeText}>SELECTED</Text>
                </View>
              )}
            </View>

            <Text style={[
              styles.lineNumber,
              selectedLine?.id === line.id && styles.selectedLineNumber
            ]}>
              {line.twilioNumber}
            </Text>

            <View style={styles.lineActions}>
              <TouchableOpacity
                style={styles.lineActionButton}
                onPress={() => {
                  onLineSelect(line);
                  onInitiateCall();
                }}
              >
                <Icon name="phone" size={16} color={VEGAS_GOLD} />
                <Text style={styles.lineActionText}>Call</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.lineActionButton}
                onPress={() => {
                  onLineSelect(line);
                  onSendSMS();
                }}
              >
                <Icon name="message" size={16} color={VEGAS_GOLD} />
                <Text style={styles.lineActionText}>SMS</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    )}
  </View>
);

// Dashboard View Component
// Dialer View - Phone number input with client search and dial
const DialerView = ({phoneLines, selectedLine, onLineSelect, onInitiateCall, onSendSMS, onSwitchToLinesTab}) => {
  const [phoneNumber, setPhoneNumber] = React.useState('');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [searchResults, setSearchResults] = React.useState([]);
  const [searching, setSearching] = React.useState(false);
  const [showSearchResults, setShowSearchResults] = React.useState(false);

  // Search functionality
  React.useEffect(() => {
    if (searchQuery.length >= 2) {
      performSearch();
    } else {
      setSearchResults([]);
      setShowSearchResults(false);
    }
  }, [searchQuery]);

  const performSearch = async () => {
    try {
      setSearching(true);
      const results = await ContactSearchService.searchAll(searchQuery, { limit: 10 });
      setSearchResults(results);
      setShowSearchResults(results.length > 0);
    } catch (error) {
      logger.error('Error searching contacts:', error);
      setSearchResults([]);
      setShowSearchResults(false);
    } finally {
      setSearching(false);
    }
  };

  const handleContactSelect = (contact) => {
    const phoneToUse = contact.phone || contact.mobile || '';
    if (phoneToUse) {
      setPhoneNumber(formatPhoneNumber(phoneToUse.replace(/\D/g, '')));
      setSearchQuery('');
      setShowSearchResults(false);
    }
  };

  const formatPhoneNumber = (text) => {
    const cleaned = text.replace(/\D/g, '');
    const match = cleaned.match(/^(\d{0,3})(\d{0,3})(\d{0,4})$/);
    if (match) {
      return !match[2] ? match[1] : `(${match[1]}) ${match[2]}${match[3] ? `-${match[3]}` : ''}`;
    }
    return text;
  };

  const handleNumberPress = async (digit) => {
    // Add haptic feedback for better touch experience
    Vibration.vibrate(50);

    // Play DTMF sound for authentic phone experience
    try {
      await DTMFSoundService.playTone(digit);
    } catch (error) {
      logger.debug('DTMF sound failed (non-critical):', error);
    }

    const newNumber = phoneNumber.replace(/\D/g, '') + digit;
    setPhoneNumber(formatPhoneNumber(newNumber));
  };

  const handleBackspace = () => {
    // Add haptic feedback for backspace
    Vibration.vibrate(30);
    const cleaned = phoneNumber.replace(/\D/g, '').slice(0, -1);
    setPhoneNumber(formatPhoneNumber(cleaned));
  };

  const handleCall = async () => {
    if (!selectedLine) {
      Alert.alert('Error', 'No phone line selected.');
      return;
    }

    const cleanNumber = phoneNumber.replace(/\D/g, '');
    if (cleanNumber.length < 10) {
      Alert.alert('Error', 'Please enter a valid phone number.');
      return;
    }

    try {
      // Add haptic feedback for call initiation
      Vibration.vibrate(100);

      // Use the selected phone line
      await PhoneService.initiateCall(cleanNumber, selectedLine.id);

      Alert.alert('Success', `Call initiated from ${selectedLine.displayName || selectedLine.twilioNumber}`);
      setPhoneNumber('');
    } catch (error) {
      logger.error('Error initiating call:', error);
      Alert.alert('Error', 'Failed to initiate call: ' + error.message);
    }
  };

  return (
    <View style={styles.dialerContainer}>
      {/* Current Line Display */}
      {selectedLine && (
        <TouchableOpacity
          style={styles.currentLineDisplay}
          onPress={onSwitchToLinesTab}
        >
          <Icon name="phone" size={14} color={VEGAS_GOLD} />
          <Text style={styles.currentLineText}>
            {selectedLine.twilioNumber}
          </Text>
          <Icon name="chevron-right" size={14} color="#666" />
        </TouchableOpacity>
      )}

      {!selectedLine && (
        <TouchableOpacity
          style={styles.noLineSelected}
          onPress={onSwitchToLinesTab}
        >
          <Icon name="phone-off" size={16} color="#666" />
          <Text style={styles.noLineText}>Tap to select line</Text>
        </TouchableOpacity>
      )}

      {/* Client Search */}
      <View style={styles.searchSection}>
        <Icon name="magnify" size={16} color={VEGAS_GOLD} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search clients..."
          placeholderTextColor="#555"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searching && (
          <ActivityIndicator size="small" color={VEGAS_GOLD} style={styles.searchSpinner} />
        )}
      </View>

      {/* Search Results */}
      {showSearchResults && (
        <View style={styles.searchResults}>
          <ScrollView style={styles.searchResultsList} keyboardShouldPersistTaps="handled">
            {searchResults.map((contact, index) => (
              <TouchableOpacity
                key={`${contact.type}_${contact.id}_${index}`}
                style={styles.searchResultItem}
                onPress={() => handleContactSelect(contact)}
              >
                <View style={styles.contactInfo}>
                  <Text style={styles.contactName}>{contact.name}</Text>
                  <Text style={styles.contactPhone}>
                    {contact.phone || contact.mobile || 'No phone'}
                  </Text>
                  {contact.company && (
                    <Text style={styles.contactCompany}>{contact.company}</Text>
                  )}
                </View>
                <View style={[styles.contactTypeBadge, { backgroundColor: getContactTypeColor(contact.type) }]}>
                  <Text style={styles.contactTypeText}>{getContactTypeLabel(contact.type)}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Phone Number Display */}
      <View style={styles.phoneNumberDisplay}>
        <Text style={styles.phoneNumberText}>
          {phoneNumber || 'Enter number'}
        </Text>
        {phoneNumber.length > 0 && (
          <TouchableOpacity onPress={handleBackspace} style={styles.backspaceButton}>
            <Icon name="backspace-outline" size={20} color={VEGAS_GOLD} />
          </TouchableOpacity>
        )}
      </View>

      {/* Dial Pad */}
      <View style={styles.dialPad}>
        {[
          ['1', '2', '3'],
          ['4', '5', '6'],
          ['7', '8', '9'],
          ['*', '0', '#'],
        ].map((row, rowIndex) => (
          <View key={rowIndex} style={styles.dialRow}>
            {row.map(digit => (
              <TouchableOpacity
                key={digit}
                style={styles.dialButton}
                onPress={() => handleNumberPress(digit)}
                activeOpacity={0.7}
                delayPressIn={0}>
                <Text style={styles.dialButtonText}>{digit}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </View>

      {/* Call Button */}
      <TouchableOpacity
        style={[
          styles.callButton,
          phoneNumber.replace(/\D/g, '').length < 10 && styles.callButtonDisabled
        ]}
        onPress={handleCall}
        disabled={phoneNumber.replace(/\D/g, '').length < 10}>
        <Icon name="phone" size={32} color={VEGAS_GOLD} />
      </TouchableOpacity>
    </View>
  );
};

// Settings View - System configuration
const SettingsView = ({phoneLines, systemHealth, monitoringActive, stats}) => (
  <View style={styles.settingsContainer}>
    <Text style={styles.sectionTitle}>Phone Settings</Text>

    {/* Active Phone Lines */}
    <View style={styles.settingSection}>
      <Text style={styles.settingLabel}>Active Lines ({phoneLines.length})</Text>
      {phoneLines.map(line => (
        <View key={line.id} style={styles.lineItem}>
          <Text style={styles.lineName}>{line.name || line.phone_number}</Text>
          <Text style={styles.lineNumber}>{line.phone_number}</Text>
        </View>
      ))}
    </View>

    {/* System Health */}
    <View style={styles.settingSection}>
      <Text style={styles.settingLabel}>System Status</Text>
      <View style={styles.healthIndicator}>
        <Icon
          name={systemHealth === 'healthy' ? 'check-circle' : 'alert-circle'}
          size={20}
          color={systemHealth === 'healthy' ? '#4CAF50' : '#FF9800'}
        />
        <Text style={styles.healthText}>
          {systemHealth === 'healthy' ? 'All Systems Operational' : 'Performance Degraded'}
        </Text>
      </View>
    </View>

    {/* Stats */}
    {stats && (
      <View style={styles.settingSection}>
        <Text style={styles.settingLabel}>Usage Statistics</Text>
        <Text style={styles.statText}>Messages Today: {stats.messagesToday || 0}</Text>
        <Text style={styles.statText}>Calls Today: {stats.callsToday || 0}</Text>
        <Text style={styles.statText}>Active Conversations: {stats.activeConversations || 0}</Text>
      </View>
    )}
  </View>
);

const DashboardView = ({stats, systemHealth, monitoringActive}) => (
  <View style={styles.dashboardContainer}>
    <Text style={styles.sectionTitle}>Communication Overview</Text>

    {/* System Health Status */}
    <View style={styles.healthStatusCard}>
      <View style={styles.healthHeader}>
        <Icon
          name={systemHealth === 'healthy' ? 'check-circle' : 'alert-circle'}
          size={20}
          color={systemHealth === 'healthy' ? '#10B981' : '#F59E0B'}
        />
        <Text style={styles.healthTitle}>System Health</Text>
        <View
          style={[
            styles.healthBadge,
            systemHealth === 'healthy'
              ? styles.healthBadgeHealthy
              : styles.healthBadgeDegraded,
          ]}>
          <Text style={styles.healthBadgeText}>
            {systemHealth.charAt(0).toUpperCase() + systemHealth.slice(1)}
          </Text>
        </View>
      </View>
      <Text style={styles.healthSubtext}>
        Monitoring: {monitoringActive ? 'Active' : 'Inactive'}
      </Text>
    </View>

    <View style={styles.statsGrid}>
      <View style={styles.statCard}>
        <Icon name="phone" size={32} color={VEGAS_GOLD} />
        <Text style={styles.statNumber}>{stats.totalLines}</Text>
        <Text style={styles.statLabel}>Total Lines</Text>
      </View>

      <View style={styles.statCard}>
        <Icon name="phone-check" size={32} color="#4CAF50" />
        <Text style={styles.statNumber}>{stats.activeLines}</Text>
        <Text style={styles.statLabel}>Active Lines</Text>
      </View>

      <View style={styles.statCard}>
        <Icon name="message" size={32} color="#2196F3" />
        <Text style={styles.statNumber}>{stats.todayMessages}</Text>
        <Text style={styles.statLabel}>Today's Messages</Text>
      </View>

      <View style={styles.statCard}>
        <Icon name="phone-outgoing" size={32} color="#FF9800" />
        <Text style={styles.statNumber}>{stats.todayCalls}</Text>
        <Text style={styles.statLabel}>Today's Calls</Text>
      </View>
    </View>
  </View>
);

// Phone Lines View Component
const PhoneLinesView = ({phoneLines, onSendSMS, onInitiateCall}) => (
  <View style={styles.linesContainer}>
    <Text style={styles.sectionTitle}>Phone Lines</Text>

    {phoneLines.length === 0 ? (
      <View style={styles.emptyState}>
        <Icon name="phone-off" size={48} color="#666" />
        <Text style={styles.emptyStateText}>No phone lines configured</Text>
      </View>
    ) : (
      phoneLines.map(line => (
        <View key={line.id} style={styles.lineCard}>
          <View style={styles.lineHeader}>
            <View style={styles.lineInfo}>
              <Text style={styles.lineName}>
                {line.displayName || line.twilioNumber}
              </Text>
              <Text style={styles.lineNumber}>{line.twilioNumber}</Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                line.status === 'active'
                  ? styles.statusBadgeActive
                  : styles.statusBadgeInactive,
              ]}>
              <Text style={styles.statusText}>{line.status}</Text>
            </View>
          </View>

          <View style={styles.lineDetails}>
            <View style={styles.lineDetail}>
              <Icon name="account-group" size={16} color="#ccc" />
              <Text style={styles.lineDetailText}>
                {line.type === 'shared' ? 'Shared Line' : 'Client Line'}
              </Text>
            </View>

            {line.clientId && (
              <View style={styles.lineDetail}>
                <Icon name="building" size={16} color="#ccc" />
                <Text style={styles.lineDetailText}>
                  Client: {line.clientId}
                </Text>
              </View>
            )}
          </View>

          {/* Action Buttons */}
          <View style={styles.lineActions}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => onSendSMS(line)}>
              <Icon name="message" size={20} color={VEGAS_GOLD} />
              <Text style={styles.actionButtonText}>SMS</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => onInitiateCall(line)}>
              <Icon name="phone" size={20} color={VEGAS_GOLD} />
              <Text style={styles.actionButtonText}>Call</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))
    )}
  </View>
);

// Activity View Component
const ActivityView = ({recentMessages, recentCalls}) => (
  <View style={styles.activityContainer}>
    <Text style={styles.sectionTitle}>Recent Activity</Text>

    {/* Messages Section */}
    <View style={styles.activitySection}>
      <Text style={styles.activitySectionTitle}>Recent Messages</Text>
      {recentMessages.length === 0 ? (
        <Text style={styles.noActivityText}>No recent messages</Text>
      ) : (
        recentMessages.slice(0, 5).map(message => (
          <View key={message.id} style={styles.activityItem}>
            <Icon name="message" size={20} color="#2196F3" />
            <View style={styles.activityContent}>
              <Text style={styles.activityText} numberOfLines={1}>
                {message.body || 'Message content'}
              </Text>
              <Text style={styles.activityTime}>
                {formatTimestamp(message.createdAt)}
              </Text>
            </View>
          </View>
        ))
      )}
    </View>

    {/* Calls Section */}
    <View style={styles.activitySection}>
      <Text style={styles.activitySectionTitle}>Recent Calls</Text>
      {recentCalls.length === 0 ? (
        <Text style={styles.noActivityText}>No recent calls</Text>
      ) : (
        recentCalls.slice(0, 5).map(call => (
          <View key={call.id} style={styles.activityItem}>
            <Icon name="phone" size={20} color="#FF9800" />
            <View style={styles.activityContent}>
              <Text style={styles.activityText}>
                {call.direction === 'inbound' ? 'Incoming' : 'Outgoing'} call
              </Text>
              <Text style={styles.activityTime}>
                {formatTimestamp(call.startTime)}
              </Text>
            </View>
          </View>
        ))
      )}

    </View>
  </View>
);

// SMS Modal Component
const SMSModal = ({visible, onClose, onSend, selectedLine}) => {
  const [recipient, setRecipient] = React.useState('');
  const [message, setMessage] = React.useState('');

  const handleSend = () => {
    if (!recipient.trim() || !message.trim()) {
      Alert.alert('Error', 'Please enter both recipient and message.');
      return;
    }
    onSend(recipient.trim(), message.trim());
    setRecipient('');
    setMessage('');
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Send SMS</Text>
            <TouchableOpacity onPress={onClose}>
              <Icon name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          <Text style={styles.modalSubtitle}>
            From: {selectedLine?.displayName || selectedLine?.twilioNumber}
          </Text>

          <TextInput
            style={styles.modalInput}
            placeholder="Recipient phone number"
            placeholderTextColor="#666"
            value={recipient}
            onChangeText={setRecipient}
            keyboardType="phone-pad"
          />

          <TextInput
            style={[styles.modalInput, styles.messageInput]}
            placeholder="Message"
            placeholderTextColor="#666"
            value={message}
            onChangeText={setMessage}
            multiline
            numberOfLines={4}
          />

          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.modalButton} onPress={onClose}>
              <Text style={styles.modalButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalButton, styles.primaryButton]}
              onPress={handleSend}>
              <Text style={[styles.modalButtonText, styles.primaryButtonText]}>
                Send
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// Call Modal Component
const CallModal = ({visible, onClose, onCall, selectedLine}) => {
  const [recipient, setRecipient] = React.useState('');

  const handleCall = () => {
    if (!recipient.trim()) {
      Alert.alert('Error', 'Please enter a phone number.');
      return;
    }
    onCall(recipient.trim());
    setRecipient('');
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Initiate Call</Text>
            <TouchableOpacity onPress={onClose}>
              <Icon name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          <Text style={styles.modalSubtitle}>
            From: {selectedLine?.displayName || selectedLine?.twilioNumber}
          </Text>

          <TextInput
            style={styles.modalInput}
            placeholder="Recipient phone number"
            placeholderTextColor="#666"
            value={recipient}
            onChangeText={setRecipient}
            keyboardType="phone-pad"
          />

          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.modalButton} onPress={onClose}>
              <Text style={styles.modalButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalButton, styles.primaryButton]}
              onPress={handleCall}>
              <Text style={[styles.modalButtonText, styles.primaryButtonText]}>
                Call
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#ccc',
    marginTop: 16,
    fontSize: 16,
  },
  accessDeniedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  accessDeniedTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  accessDeniedText: {
    color: '#ccc',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  refreshButton: {
    padding: 8,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#111',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: VEGAS_GOLD,
  },
  tabText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '500',
  },
  activeTabText: {
    color: VEGAS_GOLD,
  },
  content: {
    flex: 1,
  },
  dashboardContainer: {
    padding: 16,
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#111',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  statNumber: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 8,
  },
  statLabel: {
    color: '#ccc',
    fontSize: 12,
    marginTop: 4,
  },
  linesContainer: {
    padding: 16,
  },
  emptyState: {
    alignItems: 'center',
    padding: 32,
  },
  emptyStateText: {
    color: '#666',
    fontSize: 16,
    marginTop: 16,
  },
  lineCard: {
    backgroundColor: '#111',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  lineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  lineInfo: {
    flex: 1,
  },
  lineName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  lineNumber: {
    color: '#ccc',
    fontSize: 14,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeActive: {
    backgroundColor: '#4CAF50',
  },
  statusBadgeInactive: {
    backgroundColor: '#666',
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  lineDetails: {
    gap: 8,
  },
  lineDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lineDetailText: {
    color: '#ccc',
    fontSize: 14,
  },
  lineActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#222',
    borderRadius: 8,
    gap: 8,
  },
  actionButtonText: {
    color: VEGAS_GOLD,
    fontSize: 14,
    fontWeight: '500',
  },
  activityContainer: {
    padding: 16,
  },
  activitySection: {
    marginBottom: 24,
  },
  activitySectionTitle: {
    color: VEGAS_GOLD,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  noActivityText: {
    color: '#666',
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
    padding: 16,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#111',
    borderRadius: 8,
    marginBottom: 8,
    gap: 12,
  },
  activityContent: {
    flex: 1,
  },
  activityText: {
    color: '#fff',
    fontSize: 14,
  },
  activityTime: {
    color: '#666',
    fontSize: 12,
    marginTop: 2,
  },
  backButtonText: {
    color: VEGAS_GOLD,
    fontSize: 16,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#111',
    borderRadius: 12,
    padding: 24,
    width: '90%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  modalSubtitle: {
    color: VEGAS_GOLD,
    fontSize: 14,
    marginBottom: 16,
  },
  modalInput: {
    backgroundColor: '#222',
    borderRadius: 8,
    padding: 12,
    color: '#fff',
    fontSize: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  messageInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#333',
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: VEGAS_GOLD,
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  primaryButtonText: {
    color: '#000',
  },
  healthStatusCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#333',
  },
  healthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  healthTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  healthBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  healthBadgeHealthy: {
    backgroundColor: '#10B981',
  },
  healthBadgeDegraded: {
    backgroundColor: '#F59E0B',
  },
  healthBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  healthSubtext: {
    color: '#888',
    fontSize: 14,
  },
  // Dialer styles
  dialerContainer: {
    padding: 16,
  },
  searchSection: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: VEGAS_GOLD,
    fontSize: 14,
  },
  searchSpinner: {
    marginLeft: 8,
  },
  searchResults: {
    backgroundColor: '#1a1a1a',
    borderRadius: 6,
    marginBottom: 8,
    maxHeight: 150,
    borderWidth: 1,
    borderColor: '#333',
  },
  searchResultsList: {
    maxHeight: 150,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  contactInfo: {
    flex: 1,
  },
  contactName: {
    color: VEGAS_GOLD,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  contactPhone: {
    color: '#ccc',
    fontSize: 14,
    marginBottom: 2,
  },
  contactCompany: {
    color: '#999',
    fontSize: 12,
  },
  contactTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 8,
  },
  contactTypeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  phoneNumberDisplay: {
    backgroundColor: '#0f0f0f',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#1a1a1a',
  },
  phoneNumberText: {
    fontSize: 18,
    color: VEGAS_GOLD,
    fontWeight: '300',
    letterSpacing: 1,
  },
  backspaceButton: {
    padding: 8,
  },
  dialPad: {
    marginBottom: 20,
    paddingHorizontal: 30, // Reduced from original 20 to bring columns closer
  },
  dialRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8, // Back to original spacing
  },
  dialButton: {
    width: 75, // Back to original size
    height: 75, // Back to original size
    borderRadius: 4, // Back to original rounded corners
    backgroundColor: 'transparent', // Back to original transparent
    borderWidth: 1, // Back to original border
    borderColor: '#2a2a2a', // Back to original border color
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialButtonText: {
    color: VEGAS_GOLD, // Back to original Vegas Gold
    fontSize: 24, // Back to original size
    fontWeight: '300', // Back to original weight
  },
  callButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 40,
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
  },
  callButtonDisabled: {
    backgroundColor: '#333',
    opacity: 0.5,
  },
  // Settings styles
  settingsContainer: {
    padding: 20,
  },
  settingSection: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  settingLabel: {
    color: VEGAS_GOLD,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  lineItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  lineName: {
    color: '#fff',
    fontSize: 14,
  },
  lineNumber: {
    color: '#888',
    fontSize: 14,
  },
  healthIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  healthText: {
    color: '#fff',
    fontSize: 14,
    marginLeft: 10,
  },
  statText: {
    color: '#ccc',
    fontSize: 14,
    marginVertical: 4,
  },
  // Line Selector Styles
  lineSelector: {
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  lineSelectorLabel: {
    color: VEGAS_GOLD,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  lineScrollView: {
    flexGrow: 0,
  },
  lineOption: {
    backgroundColor: '#222',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#333',
  },
  selectedLineOption: {
    backgroundColor: VEGAS_GOLD,
    borderColor: VEGAS_GOLD,
  },
  lineOptionText: {
    color: '#ccc',
    fontSize: 14,
    fontWeight: '500',
  },
  selectedLineOptionText: {
    color: '#000',
    fontWeight: '600',
  },
  currentLineDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginBottom: 8,
    backgroundColor: '#1a1a1a',
    borderRadius: 6,
    marginHorizontal: 16,
  },
  currentLineText: {
    color: VEGAS_GOLD,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 6,
    flex: 1,
  },
  noLineSelected: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    backgroundColor: '#1a1a1a',
    borderRadius: 6,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  noLineText: {
    color: '#666',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  // Lines View Styles
  linesContainer: {
    flex: 1,
    padding: 16,
  },
  sectionTitle: {
    color: VEGAS_GOLD,
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 16,
  },
  noLinesContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  noLinesText: {
    color: '#666',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  noLinesSubtext: {
    color: '#888',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  linesList: {
    flex: 1,
  },
  lineCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  selectedLineCard: {
    backgroundColor: VEGAS_GOLD,
    borderColor: VEGAS_GOLD,
  },
  lineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  lineInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lineName: {
    color: VEGAS_GOLD,
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 12,
  },
  selectedLineName: {
    color: '#000',
  },
  selectedBadge: {
    backgroundColor: '#000',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  selectedBadgeText: {
    color: VEGAS_GOLD,
    fontSize: 10,
    fontWeight: '700',
  },
  lineNumber: {
    color: '#ccc',
    fontSize: 16,
    marginBottom: 12,
    marginLeft: 32,
  },
  selectedLineNumber: {
    color: '#333',
  },
  lineActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 8,
  },
  lineActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#333',
    borderRadius: 8,
  },
  lineActionText: {
    color: VEGAS_GOLD,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
});

export default PhoneScreen;
