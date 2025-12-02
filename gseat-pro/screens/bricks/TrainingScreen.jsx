// screens/bricks/TrainingScreen.jsx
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

// Import BricksOS Training services
import { TrainingService } from '../../../bricksOS/training/logic/TrainingService.js';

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

const MODULE_STATUS = {
  not_started: { color: COLORS.textSecondary, icon: 'circle-outline', label: 'Not Started' },
  in_progress: { color: COLORS.info, icon: 'progress-clock', label: 'In Progress' },
  completed: { color: COLORS.success, icon: 'check-circle', label: 'Completed' },
  certified: { color: COLORS.vegasGold, icon: 'certificate', label: 'Certified' },
};

export default function TrainingScreen() {
  const navigation = useNavigation();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [modules, setModules] = useState([]);
  const [progress, setProgress] = useState([]);
  const [filter, setFilter] = useState('all'); // 'all', 'in_progress', 'completed'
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
        Alert.alert('Error', 'Please log in to access training');
        navigation.goBack();
        return;
      }

      // Initialize TrainingService with Supabase client
      TrainingService.initializeSupabase(supabase);

      // Check badge access
      const { data: badges } = await supabase
        .from('badge_assignments')
        .select('badge_definitions(badge_type)')
        .eq('user_id', user.id);

      const hasBadge = badges?.some(
        b => ['trainer', 'kot', 'kot-manager', 'instructor', 'manager', 'admin'].includes(
          b.badge_definitions?.badge_type
        )
      );
      setHasAccess(hasBadge);

      if (!hasBadge) {
        Alert.alert('Access Denied', 'You need training permissions to access this feature');
        navigation.goBack();
        return;
      }

      // Load training modules
      await loadModules();
    } catch (error) {
      logger.error('[TrainingScreen] Initialization error:', error);
      Alert.alert('Error', 'Failed to initialize training screen');
    } finally {
      setLoading(false);
    }
  };

  const loadModules = async () => {
    try {
      const data = await TrainingService.getTrainingModules();
      setModules(data?.modules || []);
      setProgress(data?.progress || []);
      logger.info(`[TrainingScreen] Loaded ${data?.modules?.length || 0} modules`);
    } catch (error) {
      logger.error('[TrainingScreen] Error loading modules:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadModules();
    setRefreshing(false);
  };

  const getModuleProgress = (moduleId) => {
    const prog = progress.find(p => p.module_id === moduleId);
    if (!prog) return MODULE_STATUS.not_started;

    if (prog.certified) return MODULE_STATUS.certified;
    if (prog.completed) return MODULE_STATUS.completed;
    if (prog.started) return MODULE_STATUS.in_progress;
    return MODULE_STATUS.not_started;
  };

  const renderModuleCard = (module) => {
    const status = getModuleProgress(module.id);

    return (
      <TouchableOpacity
        key={module.id}
        style={styles.card}
        onPress={() => {
          logger.info('[TrainingScreen] Module tapped:', module.id);
          Alert.alert('Training Module', `${module.name}\n\nComing soon: Full module details and progress tracking`);
        }}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>{module.name || 'Untitled Module'}</Text>
            <Text style={styles.cardSubtitle}>{module.description || 'No description'}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: status.color }]}>
            <MaterialCommunityIcons name={status.icon} size={16} color="#FFF" />
            <Text style={styles.statusText}>{status.label}</Text>
          </View>
        </View>

        <View style={styles.cardDetails}>
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="clock-outline" size={16} color={COLORS.textSecondary} />
            <Text style={styles.detailText}>
              {module.duration_minutes || 30} minutes
            </Text>
          </View>
          {module.cost_cents > 0 && (
            <View style={styles.detailRow}>
              <MaterialCommunityIcons name="cash" size={16} color={COLORS.vegasGold} />
              <Text style={styles.detailText}>
                ${(module.cost_cents / 100).toFixed(2)}
              </Text>
            </View>
          )}
          {module.xp_reward > 0 && (
            <View style={styles.detailRow}>
              <MaterialCommunityIcons name="star" size={16} color={COLORS.vegasGold} />
              <Text style={styles.detailText}>
                +{module.xp_reward} XP
              </Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const filteredModules = modules.filter(m => {
    if (filter === 'all') return true;
    const status = getModuleProgress(m.id);
    if (filter === 'in_progress') return status === MODULE_STATUS.in_progress;
    if (filter === 'completed') return status === MODULE_STATUS.completed || status === MODULE_STATUS.certified;
    return true;
  });

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading training modules...</Text>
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
        <Text style={styles.headerTitle}>Training</Text>
        <TouchableOpacity onPress={() => Alert.alert('Create Module', 'Feature coming soon!')}>
          <MaterialCommunityIcons name="plus" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        {['all', 'in_progress', 'completed'].map((f) => (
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

      {/* Modules List */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.vegasGold} />
        }
      >
        {filteredModules.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="school" size={64} color={COLORS.textSecondary} />
            <Text style={styles.emptyText}>No {filter === 'all' ? '' : filter.replace('_', ' ')} modules</Text>
            <Text style={styles.emptySubtext}>Check back later or adjust your filters</Text>
          </View>
        ) : (
          filteredModules.map(renderModuleCard)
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
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
    marginLeft: 12,
  },
  statusText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  cardDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
