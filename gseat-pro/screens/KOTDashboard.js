import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  Modal,
  TextInput,
  Alert,
  RefreshControl
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { supabase } from '../utils/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

// KOT Dashboard - Guarantors of GSeat
// Multi-location management, roster control, quality assurance
const KOTDashboard = ({ navigation, route }) => {
  const { user, locations: initialLocations } = route.params;
  const [activeTab, setActiveTab] = useState('overview');
  const [locations, setLocations] = useState(initialLocations || []);
  const [assignments, setAssignments] = useState([]);
  const [valets, setValets] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [metrics, setMetrics] = useState({
    activeValets: 0,
    todayAssignments: 0,
    openIssues: 0,
    satisfaction: 0
  });

  useEffect(() => {
    loadDashboardData();
    setupRealtimeSubscriptions();
  }, []);

  const loadDashboardData = async () => {
    try {
      // Load all managed locations
      const { data: locData } = await supabase
        .from('location_managers')
        .select(`
          location:location_id(
            *,
            assignments:assignments(
              *,
              valet:user_id(id, name, email)
            )
          )
        `)
        .eq('user_id', user.id);

      setLocations(locData?.map(l => l.location) || []);

      // Load today's assignments across all locations
      const today = new Date().toISOString().split('T')[0];
      const locationIds = locData?.map(l => l.location.id) || [];
      
      const { data: assignData } = await supabase
        .from('assignments')
        .select(`
          *,
          valet:user_id(id, name, email, power_score),
          location:location_id(name, address)
        `)
        .in('location_id', locationIds)
        .gte('shift_date', today)
        .lte('shift_date', today + 'T23:59:59')
        .order('shift_start', { ascending: true });

      setAssignments(assignData || []);

      // Load roster of valets
      const { data: valetData } = await supabase
        .from('users')
        .select(`
          *,
          badges:badge_assignments(badge_definitions(*)),
          current_assignment:assignments!user_id(
            id,
            client_name,
            location:location_id(name)
          )
        `)
        .in('role', ['valet', 'captain'])
        .order('power_score', { ascending: false });

      setValets(valetData || []);

      // Calculate metrics
      calculateMetrics(assignData, valetData);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    }
  };

  const calculateMetrics = (assignments, valets) => {
    const activeValets = valets.filter(v => 
      v.current_assignment?.length > 0
    ).length;

    const todayAssignments = assignments.length;
    
    // Mock data for now - would come from tickets/issues table
    const openIssues = 3;
    const satisfaction = 97.5;

    setMetrics({
      activeValets,
      todayAssignments,
      openIssues,
      satisfaction
    });
  };

  const setupRealtimeSubscriptions = () => {
    const subscription = supabase
      .channel('kot_updates')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'assignments'
      }, handleAssignmentChange)
      .subscribe();

    return () => subscription.unsubscribe();
  };

  const handleAssignmentChange = (payload) => {
    loadDashboardData();
  };

  const handleCreateAssignment = async () => {
    // Navigate to assignment creation with KOT permissions
    navigation.navigate('CreateAssignment', {
      user,
      locations,
      onSuccess: () => {
        setShowCreateModal(false);
        loadDashboardData();
      }
    });
  };

  const handleCancelAssignment = async (assignment) => {
    Alert.alert(
      'Cancel Assignment',
      `Cancel assignment for ${assignment.valet?.name} at ${assignment.location?.name}?`,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              await supabase
                .from('assignments')
                .update({ 
                  status: 'cancelled',
                  cancelled_by: user.id,
                  cancelled_at: new Date().toISOString()
                })
                .eq('id', assignment.id);

              Alert.alert('Success', 'Assignment cancelled');
              loadDashboardData();
            } catch (error) {
              Alert.alert('Error', 'Failed to cancel assignment');
            }
          }
        }
      ]
    );
  };

  const handleEditSchedule = (location) => {
    navigation.navigate('ScheduleEditor', {
      location,
      user,
      onSave: loadDashboardData
    });
  };

  const handleAdvanceRecruit = (recruit) => {
    navigation.navigate('RecruitAdvancement', {
      recruit,
      approver: user,
      onSuccess: loadDashboardData
    });
  };

  const handleSendAgreement = (recruit) => {
    navigation.navigate('ServiceAgreement', {
      recruit,
      sender: user,
      onSent: () => Alert.alert('Success', 'Agreement sent to recruit')
    });
  };

  const handleRosterChange = (location) => {
    navigation.navigate('RosterManagement', {
      location,
      user,
      onUpdate: loadDashboardData
    });
  };

  const handleRateValet = (valet) => {
    navigation.navigate('ValetRating', {
      valet,
      rater: user,
      onRated: loadDashboardData
    });
  };

  const handleVoicePrompt = () => {
    navigation.navigate('VoiceAssistant', {
      user,
      context: 'kot_dashboard',
      permissions: ['schedule', 'roster', 'assignments', 'ratings']
    });
  };

  const renderMetricsCard = () => (
    <View style={styles.metricsContainer}>
      <View style={styles.metricCard}>
        <Icon name="people" size={24} color="#4CAF50" />
        <Text style={styles.metricValue}>{metrics.activeValets}</Text>
        <Text style={styles.metricLabel}>Active Valets</Text>
      </View>
      <View style={styles.metricCard}>
        <Icon name="assignment" size={24} color="#2196F3" />
        <Text style={styles.metricValue}>{metrics.todayAssignments}</Text>
        <Text style={styles.metricLabel}>Today's Shifts</Text>
      </View>
      <View style={styles.metricCard}>
        <Icon name="warning" size={24} color="#FF9800" />
        <Text style={styles.metricValue}>{metrics.openIssues}</Text>
        <Text style={styles.metricLabel}>Open Issues</Text>
      </View>
      <View style={styles.metricCard}>
        <Icon name="star" size={24} color="#FFD700" />
        <Text style={styles.metricValue}>{metrics.satisfaction}%</Text>
        <Text style={styles.metricLabel}>Satisfaction</Text>
      </View>
    </View>
  );

  const renderLocationCard = ({ item: location }) => {
    const locationAssignments = assignments.filter(a => 
      a.location_id === location.id
    );
    const activeCount = locationAssignments.filter(a => 
      a.status === 'in_progress'
    ).length;

    return (
      <TouchableOpacity 
        style={styles.locationCard}
        onPress={() => setSelectedLocation(location)}
      >
        <View style={styles.locationHeader}>
          <View>
            <Text style={styles.locationName}>{location.name}</Text>
            <Text style={styles.locationAddress}>{location.address}</Text>
          </View>
          <View style={styles.locationStats}>
            <Text style={styles.activeCount}>{activeCount} active</Text>
          </View>
        </View>
        
        <View style={styles.locationActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleEditSchedule(location)}
          >
            <Icon name="schedule" size={20} color="#4CAF50" />
            <Text style={styles.actionText}>Schedule</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleRosterChange(location)}
          >
            <Icon name="group" size={20} color="#2196F3" />
            <Text style={styles.actionText}>Roster</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => navigation.navigate('LocationTicketDashboard', { location })}
          >
            <Icon name="local-parking" size={20} color="#FF9800" />
            <Text style={styles.actionText}>Tickets</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  const renderAssignmentRow = ({ item: assignment }) => (
    <View style={styles.assignmentRow}>
      <View style={styles.assignmentInfo}>
        <Text style={styles.valetName}>{assignment.valet?.name}</Text>
        <Text style={styles.assignmentLocation}>{assignment.location?.name}</Text>
        <Text style={styles.assignmentTime}>
          {new Date(assignment.shift_start).toLocaleTimeString()} - 
          {new Date(assignment.shift_end).toLocaleTimeString()}
        </Text>
      </View>
      
      <View style={styles.assignmentActions}>
        <TouchableOpacity
          style={[styles.statusBadge, styles[`status_${assignment.status}`]]}
          onPress={() => {}}
        >
          <Text style={styles.statusText}>{assignment.status}</Text>
        </TouchableOpacity>
        
        <TouchableOpacity onPress={() => handleCancelAssignment(assignment)}>
          <Icon name="cancel" size={24} color="#F44336" />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderValetCard = ({ item: valet }) => {
    const isRecruit = valet.role === 'recruit';
    const powerScore = valet.power_score || 0;
    const hasBadges = valet.badges?.length > 0;

    return (
      <View style={styles.valetCard}>
        <View style={styles.valetHeader}>
          <View>
            <Text style={styles.valetName}>{valet.name || valet.email}</Text>
            <Text style={styles.valetRole}>{valet.role?.toUpperCase()}</Text>
            {valet.current_assignment && (
              <Text style={styles.currentAssignment}>
                @ {valet.current_assignment[0]?.location?.name}
              </Text>
            )}
          </View>
          <View style={styles.valetScore}>
            <Text style={styles.powerScore}>{powerScore}</Text>
            <Text style={styles.powerLabel}>Power</Text>
          </View>
        </View>
        
        <View style={styles.valetActions}>
          {isRecruit ? (
            <>
              <TouchableOpacity
                style={styles.valetActionButton}
                onPress={() => handleAdvanceRecruit(valet)}
              >
                <Icon name="trending-up" size={18} color="#4CAF50" />
                <Text style={styles.valetActionText}>Advance</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.valetActionButton}
                onPress={() => handleSendAgreement(valet)}
              >
                <Icon name="description" size={18} color="#2196F3" />
                <Text style={styles.valetActionText}>Agreement</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity
                style={styles.valetActionButton}
                onPress={() => handleRateValet(valet)}
              >
                <Icon name="star" size={18} color="#FFD700" />
                <Text style={styles.valetActionText}>Rate</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.valetActionButton}
                onPress={() => navigation.navigate('ValetProfile', { valet })}
              >
                <Icon name="person" size={18} color="#666" />
                <Text style={styles.valetActionText}>Profile</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>KOT Command Center</Text>
          <Text style={styles.headerSubtitle}>Guarantor of GSeat</Text>
        </View>
        <TouchableOpacity onPress={handleVoicePrompt} style={styles.voiceButton}>
          <Icon name="mic" size={28} color="#FFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'overview' && styles.activeTab]}
          onPress={() => setActiveTab('overview')}
        >
          <Text style={[styles.tabText, activeTab === 'overview' && styles.activeTabText]}>
            Overview
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'locations' && styles.activeTab]}
          onPress={() => setActiveTab('locations')}
        >
          <Text style={[styles.tabText, activeTab === 'locations' && styles.activeTabText]}>
            Locations
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'roster' && styles.activeTab]}
          onPress={() => setActiveTab('roster')}
        >
          <Text style={[styles.tabText, activeTab === 'roster' && styles.activeTabText]}>
            Roster
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'quality' && styles.activeTab]}
          onPress={() => setActiveTab('quality')}
        >
          <Text style={[styles.tabText, activeTab === 'quality' && styles.activeTabText]}>
            Quality
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadDashboardData} />
        }
      >
        {activeTab === 'overview' && (
          <>
            {renderMetricsCard()}
            
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Today's Assignments</Text>
                <TouchableOpacity onPress={handleCreateAssignment}>
                  <Icon name="add-circle" size={24} color="#4CAF50" />
                </TouchableOpacity>
              </View>
              
              <FlatList
                data={assignments}
                renderItem={renderAssignmentRow}
                keyExtractor={item => item.id}
                scrollEnabled={false}
              />
            </View>
          </>
        )}

        {activeTab === 'locations' && (
          <FlatList
            data={locations}
            renderItem={renderLocationCard}
            keyExtractor={item => item.id}
            scrollEnabled={false}
          />
        )}

        {activeTab === 'roster' && (
          <FlatList
            data={valets}
            renderItem={renderValetCard}
            keyExtractor={item => item.id}
            scrollEnabled={false}
          />
        )}

        {activeTab === 'quality' && (
          <View style={styles.qualitySection}>
            <TouchableOpacity style={styles.qualityCard}>
              <Icon name="assessment" size={32} color="#4CAF50" />
              <Text style={styles.qualityTitle}>Performance Reports</Text>
              <Text style={styles.qualitySubtitle}>View team metrics</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.qualityCard}>
              <Icon name="feedback" size={32} color="#2196F3" />
              <Text style={styles.qualityTitle}>Customer Feedback</Text>
              <Text style={styles.qualitySubtitle}>Review & respond</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.qualityCard}>
              <Icon name="school" size={32} color="#FF9800" />
              <Text style={styles.qualityTitle}>Training Status</Text>
              <Text style={styles.qualitySubtitle}>Track certifications</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.qualityCard}>
              <Icon name="verified" size={32} color="#9C27B0" />
              <Text style={styles.qualityTitle}>Quality Audits</Text>
              <Text style={styles.qualitySubtitle}>Conduct inspections</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <TouchableOpacity style={styles.fab} onPress={handleCreateAssignment}>
        <Icon name="add" size={28} color="#FFF" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5'
  },
  header: {
    backgroundColor: '#2C3E50',
    padding: 16,
    paddingTop: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  headerLeft: {
    flex: 1
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFF'
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#BDC3C7',
    marginTop: 4
  },
  voiceButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E74C3C',
    alignItems: 'center',
    justifyContent: 'center'
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center'
  },
  activeTab: {
    borderBottomWidth: 3,
    borderBottomColor: '#4CAF50'
  },
  tabText: {
    fontSize: 14,
    color: '#666'
  },
  activeTabText: {
    color: '#4CAF50',
    fontWeight: 'bold'
  },
  content: {
    flex: 1
  },
  metricsContainer: {
    flexDirection: 'row',
    padding: 16,
    justifyContent: 'space-between'
  },
  metricCard: {
    backgroundColor: '#FFF',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 4,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2
  },
  metricValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8
  },
  metricLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4
  },
  section: {
    backgroundColor: '#FFF',
    margin: 16,
    borderRadius: 8,
    padding: 16
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333'
  },
  assignmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0'
  },
  assignmentInfo: {
    flex: 1
  },
  valetName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333'
  },
  assignmentLocation: {
    fontSize: 14,
    color: '#666',
    marginTop: 2
  },
  assignmentTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 2
  },
  assignmentActions: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 12
  },
  status_pending: {
    backgroundColor: '#FFF3E0'
  },
  status_in_progress: {
    backgroundColor: '#E8F5E9'
  },
  status_completed: {
    backgroundColor: '#E3F2FD'
  },
  statusText: {
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase'
  },
  locationCard: {
    backgroundColor: '#FFF',
    margin: 16,
    marginBottom: 8,
    borderRadius: 8,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2
  },
  locationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16
  },
  locationName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333'
  },
  locationAddress: {
    fontSize: 14,
    color: '#666',
    marginTop: 4
  },
  locationStats: {
    alignItems: 'flex-end'
  },
  activeCount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50'
  },
  locationActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0'
  },
  actionButton: {
    alignItems: 'center'
  },
  actionText: {
    fontSize: 12,
    color: '#666',
    marginTop: 4
  },
  valetCard: {
    backgroundColor: '#FFF',
    margin: 16,
    marginBottom: 8,
    borderRadius: 8,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2
  },
  valetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12
  },
  valetRole: {
    fontSize: 12,
    color: '#999',
    marginTop: 2
  },
  currentAssignment: {
    fontSize: 12,
    color: '#4CAF50',
    marginTop: 4
  },
  valetScore: {
    alignItems: 'center'
  },
  powerScore: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333'
  },
  powerLabel: {
    fontSize: 12,
    color: '#666'
  },
  valetActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0'
  },
  valetActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 12
  },
  valetActionText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 4
  },
  qualitySection: {
    padding: 16
  },
  qualityCard: {
    backgroundColor: '#FFF',
    borderRadius: 8,
    padding: 20,
    marginBottom: 12,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2
  },
  qualityTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 12
  },
  qualitySubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4
  }
});

export default KOTDashboard;