import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  RefreshControl,
  Alert,
  ActivityIndicator,
  Image,
} from 'react-native';
import firestore from '@services/firebase/firestoreAdapter';
import { supabase } from '../utils/supabase';
import PermissionOverrideService from '../services/permissionOverrideService';

interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  tier: string;
  xpValue: number;
  earnedAt?: any;
  status: string;
}

interface Override {
  id: string;
  targetType: string;
  targetId: string;
  permissionLevel: string;
  expiresAt?: string;
  reason: string;
}

/**
 * Badge Management Screen for GSeat Pro
 *
 * Displays:
 * - User's earned badges
 * - Active permission overrides
 * - XP progress
 * - Badge requirements
 */
const BadgeManagementScreen: React.FC<{navigation: any}> = ({navigation}) => {
  const [badges, setBadges] = useState<Badge[]>([]);
  const [myBadges, setMyBadges] = useState<Badge[]>([]);
  const [overrides, setOverrides] = useState<Override[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [totalXP, setTotalXP] = useState(0);
  const [activeTab, setActiveTab] = useState<'badges' | 'permissions'>(
    'badges',
  );

  useEffect(() => {
    loadData();
    setupListeners();
  }, []);

  const loadData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {return;}

      // Load all badges
      const badgeRegistrySnapshot = await firestore
        .collection('badge_registry')
        .orderBy('tier')
        .orderBy('name')
        .get();

      const allBadges = badgeRegistrySnapshot.docs.map(
        doc =>
          ({
            id: doc.id,
            ...doc.data,
          } as Badge),
      );

      setBadges(allBadges);

      // Load user's badges
      const userBadgesSnapshot = await firestore
        .collection('userBadges')
        .where('userId', '==', user.id)
        .where('status', '==', 'active')
        .get();

      const userBadges = userBadgesSnapshot.docs.map(doc => {
        const data = doc.data;
        const badge = allBadges.find(b => b.id === data.badgeId);
        return {
          ...badge,
          ...data,
          id: doc.id,
        };
      }) as Badge[];

      setMyBadges(userBadges);

      // Calculate total XP
      const xp = userBadges.reduce(
        (sum, badge) => sum + (badge.xpValue || 0),
        0,
      );
      setTotalXP(xp);

      // Load permission overrides
      const overridesSnapshot = await firestore
        .collection('permissionOverrides')
        .where('userId', '==', user.id)
        .where('status', '==', 'active')
        .get();

      const activeOverrides = overridesSnapshot.docs.map(
        doc =>
          ({
            id: doc.id,
            ...doc.data,
          } as Override),
      );

      setOverrides(activeOverrides);
    } catch (error) {
      console.error('Error loading badge data:', error);
      Alert.alert('Error', 'Failed to load badge information');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const setupListeners = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {return;}

    // Listen for badge changes
    const badgeUnsubscribe = firestore
      .collection('userBadges')
      .where('userId', '==', user.id)
      .where('status', '==', 'active')
      .onSnapshot(
        snapshot => {
          const userBadges = snapshot.docs.map(
            doc =>
              ({
                id: doc.id, ...doc.data,
              } as Badge),

          setMyBadges(userBadges);

          // Recalculate XP
          const xp = userBadges.reduce(
            (sum, badge) => sum + (badge.xpValue || 0),
            0,
          );
          setTotalXP(xp);
        },
        error => {
          console.error('Badge listener error:', error);
        },
      );

    // Listen for permission changes
    const overrideUnsubscribe = firestore
      .collection('permissionOverrides')
      .where('userId', '==', user.id)
      .where('status', '==', 'active')
      .onSnapshot(
        snapshot => {
          const activeOverrides = snapshot.docs.map(
            doc =>
              ({
                id: doc.id, ...doc.data,
              } as Override),

          setOverrides(activeOverrides);
        },
        error => {
          console.error('Override listener error:', error);
        },
      );

    return () => {
      badgeUnsubscribe();
      overrideUnsubscribe();
    };
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const getTierColor = (tier: string) => {
    const colors: {[key: string]: string} = {
      bronze: '#CD7F32',
      silver: '#C0C0C0',
      gold: '#FFD700',
      vegas_gold: '#AEA36D',
      platinum: '#E5E4E2',
      diamond: '#B9F2FF',
    };
    return colors[tier] || '#888';
  };

  const getPermissionColor = (level: string) => {
    const colors: {[key: string]: string} = {
      none: '#FF0000',
      view: '#4A90E2',
      limited: '#FFA500',
      standard: '#00C853',
      elevated: '#9C27B0',
      kot: '#7B1FA2',
      council: '#D32F2F',
      admin: '#FF5722',
    };
    return colors[level] || '#888';
  };

  const renderBadgeItem = ({item}: {item: Badge}) => {
    const isEarned = myBadges.some(b => b.id === item.id);

    return (
      <TouchableOpacity
        style={[styles.badgeCard, !isEarned && styles.unearned]}
        onPress={() => {
          if (!isEarned) {
            Alert.alert(
              item.name,
              `${item.description}\n\nXP Value: ${item.xpValue}\nTier: ${item.tier}`,
              [{text: 'OK'}],
            );
          }
        }}>
        <View
          style={[styles.badgeIcon, {borderColor: getTierColor(item.tier)}]}>
          <Text style={styles.badgeEmoji}>{item.icon || '🏅'}</Text>
        </View>
        <Text style={styles.badgeName}>{item.name}</Text>
        <Text style={[styles.badgeTier, {color: getTierColor(item.tier)}]}>
          {item.tier.toUpperCase()}
        </Text>
        {isEarned && (
          <View style={styles.earnedBadge}>
            <Text style={styles.earnedText}>✓</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderOverrideItem = ({item}: {item: Override}) => {
    const getBrickName = (targetId: string) => {
      const brickNames: {[key: string]: string} = {
        assignments: '📋 Assignments',
        wallet: '💰 Digital Wallet',
        tickets: '🎫 Tickets',
        claims: '📊 Claims',
        events: '🎉 Events',
        analytics: '📈 Analytics',
        clients: '👥 Clients',
      };
      return brickNames[targetId] || targetId;
    };

    return (
      <View style={styles.overrideCard}>
        <View style={styles.overrideHeader}>
          <Text style={styles.overrideType}>
            {item.targetType === 'brick' ? '🧱' : '🚗'}{' '}
            {item.targetType.toUpperCase()}
          </Text>
          <View
            style={[
              styles.permissionBadge,
              {backgroundColor: getPermissionColor(item.permissionLevel)},
            ]}>
            <Text style={styles.permissionText}>
              {item.permissionLevel.toUpperCase()}
            </Text>
          </View>
        </View>

        <Text style={styles.overrideTarget}>
          {item.targetType === 'brick'
            ? getBrickName(item.targetId)
            : item.targetId}
        </Text>

        {item.expiresAt && (
          <Text style={styles.overrideExpiry}>
            ⏰ Expires: {new Date(item.expiresAt).toLocaleString()}
          </Text>
        )}

        <Text style={styles.overrideReason}>📝 {item.reason}</Text>
      </View>
    );
  };

  const renderXPHeader = () => (
    <View style={styles.xpHeader}>
      <Text style={styles.xpTitle}>Total XP</Text>
      <Text style={styles.xpValue}>{totalXP}</Text>
      <View style={styles.xpBar}>
        <View
          style={[
            styles.xpProgress,
            {width: `${Math.min((totalXP / 10000) * 100, 100)}%`},
          ]}
        />
      </View>
      <Text style={styles.xpNext}>
        Next Level: {Math.ceil(totalXP / 1000) * 1000} XP
      </Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#AEA36D" />
        <Text style={styles.loadingText}>Loading badges...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}>
          <Text style={styles.backButtonText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Badge Management</Text>
      </View>

      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'badges' && styles.activeTab]}
          onPress={() => setActiveTab('badges')}>
          <Text
            style={[
              styles.tabText,
              activeTab === 'badges' && styles.activeTabText,
            ]}>
            Badges ({myBadges.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'permissions' && styles.activeTab]}
          onPress={() => setActiveTab('permissions')}>
          <Text
            style={[
              styles.tabText,
              activeTab === 'permissions' && styles.activeTabText,
            ]}>
            Permissions ({overrides.length})
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'badges' ? (
        <FlatList
          ListHeaderComponent={renderXPHeader}
          data={badges}
          renderItem={renderBadgeItem}
          keyExtractor={item => item.id}
          numColumns={3}
          contentContainerStyle={styles.badgeGrid}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#AEA36D"
            />
          }
        />
      ) : (
        <FlatList
          data={overrides}
          renderItem={renderOverrideItem}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.overrideList}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#AEA36D"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                No active permission overrides
              </Text>
              <Text style={styles.emptySubtext}>
                Special permissions will appear here when granted by
                administrators
              </Text>
            </View>
          }
        />
      )}
    </View>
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
    backgroundColor: '#000',
  },
  loadingText: {
    color: '#AEA36D',
    marginTop: 10,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    padding: 5,
  },
  backButtonText: {
    color: '#AEA36D',
    fontSize: 24,
    fontWeight: 'bold',
  },
  title: {
    flex: 1,
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginRight: 30,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  tab: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#AEA36D',
  },
  tabText: {
    color: '#888',
    fontSize: 16,
  },
  activeTabText: {
    color: '#AEA36D',
    fontWeight: 'bold',
  },
  xpHeader: {
    backgroundColor: '#1a1a1a',
    padding: 20,
    margin: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  xpTitle: {
    color: '#888',
    fontSize: 14,
    marginBottom: 5,
  },
  xpValue: {
    color: '#AEA36D',
    fontSize: 36,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  xpBar: {
    width: '100%',
    height: 8,
    backgroundColor: '#333',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 5,
  },
  xpProgress: {
    height: '100%',
    backgroundColor: '#AEA36D',
  },
  xpNext: {
    color: '#666',
    fontSize: 12,
  },
  badgeGrid: {
    padding: 10,
  },
  badgeCard: {
    flex: 1,
    margin: 5,
    padding: 10,
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    alignItems: 'center',
    minHeight: 120,
  },
  unearned: {
    opacity: 0.5,
  },
  badgeIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  badgeEmoji: {
    fontSize: 24,
  },
  badgeName: {
    color: '#fff',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 4,
  },
  badgeTier: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  earnedBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#00C853',
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  earnedText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  overrideList: {
    padding: 15,
  },
  overrideCard: {
    backgroundColor: '#1a1a1a',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  overrideHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  overrideType: {
    color: '#888',
    fontSize: 12,
    fontWeight: 'bold',
  },
  permissionBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  permissionText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  overrideTarget: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  overrideExpiry: {
    color: '#FFA500',
    fontSize: 12,
    marginBottom: 5,
  },
  overrideReason: {
    color: '#aaa',
    fontSize: 12,
    fontStyle: 'italic',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: '#888',
    fontSize: 16,
    marginBottom: 10,
  },
  emptySubtext: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
  },
});

export default BadgeManagementScreen;
