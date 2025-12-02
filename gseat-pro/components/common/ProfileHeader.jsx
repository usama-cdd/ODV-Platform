// Migrated from Firebase to pure Supabase
// components/common/ProfileHeader.jsx
import React, {useState, useEffect} from 'react';
import {View, Text, StyleSheet, Image, ScrollView} from 'react-native';
import FeatureAccessIndicator from './FeatureAccessIndicator';
import supabaseService from '../../services/supabase/SupabaseService';
import logger from '../../utils/logger/LoggerService.js';
import { supabase } from '../../utils/supabase.js';

// Import the local LevelingService
import LevelingService from '../../services/LevelingService.js';

const ProfileHeader = ({currentUser}) => {
  const VEGAS_GOLD = '#AEA36D';
  const TERMINAL_GREEN = '#00FF00';

  // State for real user data (null until loaded to avoid showing placeholder)
  const [realUserData, setRealUserData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Extract user data from currentUser prop
  const userProfile = currentUser?.profile;
  // console.log('🔍 ProfileHeader userProfile:', userProfile);
  const userRole = currentUser?.role || 'valet';
  const badges = realUserData?.badges || [];
  const accessibleGarages = currentUser?.accessibleGarages || [];

  // Load real user data from Supabase users table
  useEffect(() => {
    const loadRealUserData = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        const userId = user?.id;
        logger.debug('🔍 ProfileHeader loading data for userId:', userId);

        if (!userId) {
          logger.warn('⚠️ No userId found, cannot load ProfileHeader data');
          return;
        }

        // Load from Supabase valets table (auth.users.id → valets.auth_user_id)
        // First try by auth_user_id
        let { data: valetData, error: valetError } = await supabase
          .from('valets')
          .select('id, total_xp, kot_xp, level')
          .eq('auth_user_id', userId)
          .single();

        // If not found by auth_user_id, try by id directly (for test mode)
        if (valetError || !valetData) {
          logger.debug('🔍 Valet not found by auth_user_id, trying by id (test mode)');
          const { data: valetDataById, error: valetErrorById } = await supabase
            .from('valets')
            .select('id, total_xp, kot_xp, level')
            .eq('id', userId)
            .single();

          valetData = valetDataById;
          valetError = valetErrorById;
        }

        if (valetError) {
          logger.error('❌ Error loading valet data from Supabase:', valetError);
          return;
        }

        if (!valetData) {
          logger.warn('⚠️ No valet data found in Supabase for userId:', userId);
          return;
        }

        // Load badges for this valet from badge_assignments
        const { data: badgeAssignments, error: badgeError } = await supabase
          .from('badge_assignments')
          .select(`
            id,
            assigned_at,
            xp_earned,
            badge_definitions (
              id,
              badge_type,
              name,
              category,
              xp_value
            )
          `)
          .eq('valet_id', valetData.id)
          .eq('is_active', true);

        if (badgeError) {
          logger.error('[ERROR] Error fetching user badges:', badgeError);
        }

        logger.info('🎫 User badges for valet', valetData.id + ':', badgeAssignments);

        // Map badge assignments to badge data
        const badgesData = (badgeAssignments || []).map(assignment => ({
          id: assignment.id,
          type: assignment.badge_definitions?.badge_type || 'unknown',
          badge_type: assignment.badge_definitions?.badge_type || 'unknown',
          name: assignment.badge_definitions?.name || 'Badge',
          category: assignment.badge_definitions?.category || 'achievement',
          xp: assignment.xp_earned || assignment.badge_definitions?.xp_value || 0,
          earned_at: assignment.assigned_at,
          source: 'badge_assignments'
        }));

        const totalXP = valetData?.total_xp || 0;
        const kotXP = valetData?.kot_xp || 0;
        const combinedXP = totalXP + kotXP; // Combined XP for leveling
        const userLevel = valetData?.level || 1;
        const userBadges = badgesData || [];

        logger.debug('📊 Raw Supabase data:', { valetData, totalXP, kotXP, combinedXP, userLevel, badges: userBadges });

        // Use real LevelingService to calculate level data from COMBINED XP
        const levelData = LevelingService.calculateLevel(combinedXP);

        setRealUserData({
          totalXP,
          kotXP,
          combinedXP,
          badges: userBadges,
          level: userLevel,
          levelData,
        });

        setIsLoading(false);

        logger.debug('✅ Real user data loaded:', {
          totalXP,
          kotXP,
          combinedXP,
          badgeCount: userBadges.length,
          level: levelData.level,
          title: levelData.title,
        });
      } catch (error) {
        logger.error('💥 Exception in loadRealUserData:', error);
        setIsLoading(false);
      }
    };

    loadRealUserData();
  }, []);

  // Don't render until data is loaded (prevents ROOKIE flash)
  if (isLoading || !realUserData) {
    return null;
  }

  // Calculate user level (use real leveling service)
  const getUserLevel = () => {
    if (userRole === 'architect') {
      return 99;
    }
    return realUserData.levelData?.level || realUserData.level || 1;
  };

  // Calculate total XP points (use combined valet + KOT XP)
  const getTotalXP = () => {
    return realUserData.combinedXP || realUserData.totalXP || 0;
  };

  // Get rank based on level and role (use real leveling service)
  const getRank = () => {
    if (userRole === 'architect') {
      return 'ARCHITECT';
    }
    if (userRole === 'council') {
      return 'COUNCIL';
    }
    if (userRole === 'kot') {
      return 'ELITE OPS';
    }

    // Use real leveling service title
    return realUserData.levelData?.title || 'ROOKIE';
  };

  // Calculate XP required for a specific level
  const getXPForLevel = level => {
    if (level === 1) {
      return 0;
    }
    // Exponential curve: each level requires more XP
    return Math.floor(1000 * Math.pow(1.5, level - 1));
  };

  // Calculate experience percentage to next level (use real leveling service)
  const getExpPercentage = () => {
    if (!realUserData.levelData || realUserData.level >= 100) {
      return 100;
    }

    try {
      const milestone = LevelingService.getNextMilestone(realUserData.totalXP);
      return Math.floor(milestone.levelProgress * 100) || 0;
    } catch (error) {
      logger.error('Error calculating XP percentage:', error);
      return 0;
    }
  };

  // Calculate PowerScore (0-100 based on various factors)
  const getPowerScore = () => {
    const levelScore = getUserLevel() * 0.4; // 40% weight
    const badgeScore = Math.min(badges.length * 5, 30); // 30% weight max
    const garageScore = Math.min(accessibleGarages.length * 10, 20); // 20% weight max
    const roleScore =
      userRole === 'architect'
        ? 10
        : userRole === 'council'
        ? 8
        : userRole === 'kot'
        ? 6
        : 0; // 10% weight

    return Math.min(
      100,
      Math.round(levelScore + badgeScore + garageScore + roleScore),
    );
  };

  // Get user rank (simulated for now, could be from Firestore later)
  const getUserRank = () => {
    // For architects, always show top rank
    if (userRole === 'architect') {
      return {position: 1, total: 170};
    }

    // Calculate based on power score
    const powerScore = getPowerScore();
    const position = Math.max(1, 170 - Math.floor(powerScore * 1.7));

    return {position, total: 170};
  };

  // Badge display mapping
  const getBadgeDisplay = badge => {
    // Safety check for null/undefined badges
    if (!badge) {
      return {symbol: '🏅', name: 'BADGE'};
    }

    // Handle badge object structure: {type: 'badge_type', source: 'user_badges'|'valet_badges', ...}
    const badgeType = typeof badge === 'string' ? badge : (badge?.type || badge?.badge_type || '');

    const badgeMap = {
      'architect-001': {symbol: '🏛️', name: 'ARCHITECT'},
      'council-member': {symbol: '👑', name: 'COUNCIL'},
      'kot-manager': {symbol: '♞', name: 'KOT'},
      'garage-all': {symbol: '🎯', name: 'ALL ACCESS'},
      'cert-valet-base': {symbol: '🎖️', name: 'CERTIFIED'},
      real_rap_radio_member: {symbol: '📻', name: 'RADIO'},
      realrap_radio_certified: {symbol: '🎙️', name: 'VOICE'},
      'garage-ops': {symbol: '⚙️', name: 'OPS'},
      'admin-access': {symbol: '🔐', name: 'ADMIN'},
      'jack-access': {symbol: '☎️', name: 'JACK'},
      'full-system-access': {symbol: '💎', name: 'SYSTEM'},
    };

    return (
      badgeMap[badgeType] || {
        symbol: '🏅',
        name: badgeType ? String(badgeType).toUpperCase().replace(/-/g, ' ') : 'BADGE',
      }
    );
  };

  // Extract display name dynamically from userProfile
  const getDisplayName = () => {
    // Check user_metadata for name fields
    if (userProfile?.user_metadata?.full_name) {
      return userProfile.user_metadata.full_name;
    }
    if (userProfile?.user_metadata?.name) {
      return userProfile.user_metadata.name;
    }
    
    // Check top-level name field
    if (userProfile?.name) {
      return userProfile.name;
    }
    
    // Derive name from email (e.g., "test@valet.com" -> "Test")
    if (userProfile?.email) {
      const emailPrefix = userProfile.email.split('@')[0];
      return emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
    }
    
    // Fallback
    return 'Valet';
  };

  const userData = {
    name: getDisplayName(),
    email: userProfile?.email,
    photoURL: userProfile?.photoURL || userProfile?.user_metadata?.avatar_url,
    level: getUserLevel(),
    exp: getTotalXP(),
    rank: getRank(),
    role: userRole,
    badges: badges,
    badgeCount: badges.length,
    garageAccess: accessibleGarages.length,
    powerScore: getPowerScore(),
    userRank: getUserRank(),
  };

  // logger.debug('💯 ProfileHeader displaying user:', userData);

  return (
    <View style={styles.headerContainer}>
      <View style={styles.profileSection}>
        {/* Avatar */}
        {userData?.photoURL ? (
          <Image
            source={{uri: userData.photoURL}}
            style={styles.avatar}
            onError={() => logger.debug('Error loading profile image')}
          />
        ) : (
          <Image
            source={require('../../public/images/odv-logo.png')}
            style={styles.avatar}
          />
        )}

        {/* User Info */}
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{userData?.name}</Text>
          <Text style={styles.userRole}>{userData?.rank}</Text>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statColumn}>
            <Text style={styles.statValue}>LVL {userData.level}</Text>
            <Text style={styles.statLabel}>LEVEL</Text>
          </View>
          <View style={styles.statColumn}>
            <Text style={styles.statValue}>
              {Math.floor(userData.exp / 1000)}K
            </Text>
            <Text style={styles.statLabel}>EXP</Text>
          </View>
          <View style={styles.statColumn}>
            <Text style={styles.statValue}>{userData.badgeCount}</Text>
            <Text style={styles.statLabel}>BADGES</Text>
          </View>
        </View>
      </View>

      {/* Subtle Progress Bar */}
      <View style={styles.progressBar}>
        <View
          style={[styles.progressFill, {width: `${getExpPercentage()}%`}]}
        />
      </View>

      {/* Compact Badges Row */}
      {userData.badges.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.badgesRow}>
          {userData.badges.slice(0, 6).filter(badge => badge).map((badge, index) => {
            const badgeInfo = getBadgeDisplay(badge);
            // Generate unique key from badge properties
            const badgeKey = badge?.id || `${badge?.type || badge?.badge_type || 'badge'}-${index}`;
            return (
              <View key={badgeKey} style={styles.badge}>
                <Text style={styles.badgeIcon}>{badgeInfo.symbol}</Text>
              </View>
            );
          })}
          {userData.badges.length > 6 && (
            <View style={styles.badge}>
              <Text style={styles.badgeMore}>
                +{userData.badges.length - 6}
              </Text>
            </View>
          )}
        </ScrollView>
      )}

      {/* Bottom Stats Row */}
      <View style={styles.bottomRow}>
        <View style={styles.powerScoreContainer}>
          <Text style={styles.bottomLabel}>POWERSCORE</Text>
          <Text style={styles.bottomValue}>{userData.powerScore}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.rankContainer}>
          <Text style={styles.bottomLabel}>RANK</Text>
          <Text style={styles.bottomValue}>
            {userData.userRank.position}/{userData.userRank.total}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: '#1E2132',
    marginTop: 10,
    marginBottom: 16,
    borderRadius: 8,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: '#AEA36D',
    backgroundColor: '#1E1E1E',
  },
  userInfo: {
    flex: 1,
    marginLeft: 12,
  },
  userName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  userRole: {
    fontSize: 12,
    color: '#AEA36D',
    fontFamily: 'monospace',
    letterSpacing: 1,
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    marginLeft: 'auto',
  },
  statColumn: {
    alignItems: 'center',
    marginLeft: 20,
  },
  statValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#AEA36D',
    fontFamily: 'monospace',
  },
  statLabel: {
    fontSize: 9,
    color: '#888',
    fontFamily: 'monospace',
    letterSpacing: 1,
    marginTop: 2,
  },
  progressBar: {
    height: 4,
    backgroundColor: '#2A2D3E',
    borderRadius: 2,
    marginBottom: 12,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#AEA36D',
    borderRadius: 2,
  },
  badgesRow: {
    flexDirection: 'row',
    height: 32,
  },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2A2D3E',
    borderWidth: 1,
    borderColor: '#AEA36D',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  badgeIcon: {
    fontSize: 16,
  },
  badgeMore: {
    fontSize: 10,
    color: '#AEA36D',
    fontFamily: 'monospace',
    fontWeight: 'bold',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#2A2D3E',
  },
  powerScoreContainer: {
    flex: 1,
    alignItems: 'center',
  },
  rankContainer: {
    flex: 1,
    alignItems: 'center',
  },
  bottomLabel: {
    fontSize: 10,
    color: '#888',
    fontFamily: 'monospace',
    letterSpacing: 1,
    marginBottom: 4,
  },
  bottomValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#AEA36D',
    fontFamily: 'monospace',
  },
  divider: {
    width: 1,
    height: 30,
    backgroundColor: '#2A2D3E',
  },
});

export default ProfileHeader;
