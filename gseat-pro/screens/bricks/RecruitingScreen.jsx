// screens/bricks/RecruitingScreen.jsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

// Import BricksOS Recruiting services
import { RecruitingService } from '../../../bricksOS/recruiting/logic/RecruitingService.js';

const VEGAS_GOLD = '#AEA36D';
const COLORS = {
  darkBg: '#000',
  cardBackground: '#1E2132',
  textPrimary: '#FFFFFF',
  textSecondary: '#888888',
  vegasGold: VEGAS_GOLD,
  success: '#4ADE80',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',
};

const STATUS_CONFIG = {
  pending: { color: COLORS.info, icon: 'clock-outline', label: 'Pending' },
  reviewing: { color: COLORS.warning, icon: 'magnify', label: 'Reviewing' },
  interview_scheduled: { color: COLORS.vegasGold, icon: 'calendar-clock', label: 'Interview' },
  approved: { color: COLORS.success, icon: 'check-circle', label: 'Approved' },
  rejected: { color: COLORS.error, icon: 'close-circle', label: 'Rejected' },
};

export default function RecruitingScreen() {
  const navigation = useNavigation();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [applications, setApplications] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [hasAccess, setHasAccess] = useState(false);

  useEffect(() => {
    initializeData();
  }, []);

  const initializeData = async () => {
    try {
      setLoading(true);

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);

      if (!user) {
        Alert.alert('Error', 'Please log in to access recruiting');
        navigation.goBack();
        return;
      }

      // Initialize RecruitingService with Supabase client
      RecruitingService.initializeSupabase(supabase);

      // Check badge access
      const { data: badges } = await supabase
        .from('badge_assignments')
        .select('badge_definitions(badge_type)')
        .eq('user_id', user.id);

      const hasBadge = badges?.some(
        b => ['recruiting', 'hr', 'onboarding', 'trainer', 'kot', 'manager', 'admin'].includes(
          b.badge_definitions?.badge_type
        )
      );
      setHasAccess(hasBadge);

      if (!hasBadge) {
        Alert.alert('Access Denied', 'You need recruiting permissions to access this feature');
        navigation.goBack();
        return;
      }

      // Load applications
      await loadApplications();
    } catch (error) {
      logger.error('[RecruitingScreen] Initialization error:', error);
      Alert.alert('Error', 'Failed to initialize recruiting screen');
    } finally {
      setLoading(false);
    }
  };

  const loadApplications = async () => {
    try {
      const apps = await RecruitingService.getApplications(filter);
      setApplications(apps || []);
      logger.info(`[RecruitingScreen] Loaded ${apps?.length || 0} applications`);
    } catch (error) {
      logger.error('[RecruitingScreen] Error loading applications:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadApplications();
    setRefreshing(false);
  };

  const renderApplicationCard = (app) => {
    const status = STATUS_CONFIG[app.status] || STATUS_CONFIG.pending;

    return (
      <TouchableOpacity
        key={app.id}
        style={styles.card}
        onPress={() => {
          logger.info('[RecruitingScreen] Application tapped:', app.id);
          Alert.alert('Application Details', `ID: ${app.id}\nName: ${app.applicant_name || 'Unknown'}`);
        }}
      >
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>{app.applicant_name || 'Unknown Applicant'}</Text>
            <Text style={styles.cardSubtitle}>{app.email || 'No email'}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: status.color }]}>
            <MaterialCommunityIcons name={status.icon} size={16} color="#FFF" />
            <Text style={styles.statusText}>{status.label}</Text>
          </View>
        </View>

        <View style={styles.cardDetails}>
          <Text style={styles.detailText}>
            📱 {app.phone || 'No phone'}
          </Text>
          <Text style={styles.detailText}>
            📅 Applied: {app.created_at ? new Date(app.created_at).toLocaleDateString() : 'Unknown'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading applications...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Recruiting</Text>
        <TouchableOpacity onPress={() => Alert.alert('New Application', 'Feature coming soon!')}>
          <MaterialCommunityIcons name="plus" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        {['pending', 'reviewing', 'approved'].map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterButton, filter === f && styles.filterButtonActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f.charAt(0).toUpperCase() + f.slice(1).replace('_', ' ')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Applications List */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.vegasGold} />
        }
      >
        {applications.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="account-multiple-plus" size={64} color={COLORS.textSecondary} />
            <Text style={styles.emptyText}>No {filter} applications</Text>
            <Text style={styles.emptySubtext}>Check back later or adjust your filters</Text>
          </View>
        ) : (
          applications.map(renderApplicationCard)
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.textSecondary,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 20,
    backgroundColor: COLORS.darkBg,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: COLORS.cardBackground,
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: COLORS.vegasGold,
  },
  filterText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  filterTextActive: {
    color: COLORS.darkBg,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  cardSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  statusText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  cardDetails: {
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
});
