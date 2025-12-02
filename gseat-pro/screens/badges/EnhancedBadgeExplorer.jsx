import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Modal,
  Animated,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '../../utils/VectorIcons';
import LinearGradient from 'react-native-linear-gradient';
import {db} from '../../services/firebase';
import {
  supabase,
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from '../../utils/supabase';
import {useAuth} from '../../contexts/AuthContext';
import {colors} from '../../theme/colors';
import logger from '../../utils/logger/LoggerService.js';

// Badge categories for organization
const BADGE_CATEGORIES = {
  achievement: {name: 'Achievements', icon: 'trophy', color: '#FFD700'},
  streak: {name: 'Streaks', icon: 'flame', color: '#FF6347'},
  milestone: {name: 'Milestones', icon: 'flag', color: '#4169E1'},
  certification: {name: 'Certifications', icon: 'ribbon', color: '#32CD32'},
  special: {name: 'Special', icon: 'star', color: '#FF1493'},
  seasonal: {name: 'Seasonal', icon: 'gift', color: '#FF8C00'},
};

// Sample badge definitions (updated for foundation + components XP structure)
const AVAILABLE_BADGES = [
  // Achievement Badges
  {
    id: 'first-assignment',
    name: 'First Assignment',
    description: 'Complete your first assignment',
    category: 'achievement',
    icon: '🎯',
    xpReward: 100,
    requirement: {type: 'assignments', count: 1},
  },
  {
    id: 'guest-service-pro',
    name: 'Guest Service Pro',
    description: 'Serve 50 guests with perfect ratings',
    category: 'achievement',
    icon: '⭐',
    xpReward: 300,
    requirement: {type: 'perfect_guests', count: 50},
  },
  {
    id: 'perfect-week',
    name: 'Perfect Week',
    description: 'Complete all assignments perfectly for a week',
    category: 'achievement',
    icon: '✨',
    xpReward: 500,
    requirement: {type: 'perfect_week', count: 1},
  },

  // Streak Badges
  {
    id: 'week-warrior',
    name: 'Week Warrior',
    description: '7-day check-in streak',
    category: 'streak',
    icon: '🔥',
    xpReward: 100,
    requirement: {type: 'streak', count: 7},
  },
  {
    id: 'month-master',
    name: 'Month Master',
    description: '30-day check-in streak',
    category: 'streak',
    icon: '🌟',
    xpReward: 500,
    requirement: {type: 'streak', count: 30},
  },
  {
    id: 'century-club',
    name: 'Century Club',
    description: '100-day check-in streak',
    category: 'streak',
    icon: '💯',
    xpReward: 2000,
    requirement: {type: 'streak', count: 100},
  },

  // Milestone Badges
  {
    id: 'ticket-100',
    name: 'Centurion',
    description: 'Park 100 vehicles',
    category: 'milestone',
    icon: '🎯',
    xpReward: 300,
    requirement: {type: 'tickets', count: 100},
  },
  {
    id: 'ticket-1000',
    name: 'Parking Legend',
    description: 'Park 1,000 vehicles',
    category: 'milestone',
    icon: '🏆',
    xpReward: 1500,
    requirement: {type: 'tickets', count: 1000},
  },
  {
    id: 'five-star',
    name: 'Five Star Service',
    description: 'Maintain 5.0 rating for 50+ reviews',
    category: 'milestone',
    icon: '⭐',
    xpReward: 1000,
    requirement: {type: 'rating', value: 5.0, reviews: 50},
  },

  // Certification Badges
  {
    id: 'opener-certified',
    name: 'Opener Certified',
    description: 'Complete 10 opening shifts with 100% SOP',
    category: 'certification',
    icon: '🌅',
    xpReward: 400,
    requirement: {type: 'opener_shifts', count: 10, sopRate: 100},
  },
  {
    id: 'closer-certified',
    name: 'Closer Certified',
    description: 'Complete 10 closing shifts with 100% SOP',
    category: 'certification',
    icon: '🌙',
    xpReward: 400,
    requirement: {type: 'closer_shifts', count: 10, sopRate: 100},
  },

  // Special Badges
  {
    id: 'night-owl',
    name: 'Night Owl',
    description: 'Work 20 shifts after 10 PM',
    category: 'special',
    icon: '🦉',
    xpReward: 300,
    requirement: {type: 'night_shifts', count: 20},
  },
  {
    id: 'early-bird',
    name: 'Early Bird',
    description: 'Work 20 shifts before 7 AM',
    category: 'special',
    icon: '🐦',
    xpReward: 300,
    requirement: {type: 'morning_shifts', count: 20},
  },
  {
    id: 'rain-warrior',
    name: 'Rain Warrior',
    description: 'Work 10 shifts in rainy conditions',
    category: 'special',
    icon: '🌧️',
    xpReward: 250,
    requirement: {type: 'weather_shifts', weather: 'rain', count: 10},
  },
];

const EnhancedBadgeExplorer = ({navigation}) => {
  const {user} = useAuth();
  const [loading, setLoading] = useState(true);
  const [userBadges, setUserBadges] = useState([]);
  const [userStats, setUserStats] = useState({});
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedBadge, setSelectedBadge] = useState(null);
  const [showBadgeModal, setShowBadgeModal] = useState(false);
  const animatedValue = new Animated.Value(0);

  useEffect(() => {
    loadUserBadgesAndStats();
  }, [user]);

  const loadUserBadgesAndStats = async () => {
    if (!user) {
      return;
    }

    try {
      // Load user's earned badges
      const badgesQuery = query(
        supabase.from('user-badges'),
        where('userId', '==', user.uid),
      );

      const badgesSnap = await await badgesQuery.select('*');
      const earnedBadges = badgesSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data,
      }));

      setUserBadges(earnedBadges);

      // Load user stats for progress calculation
      const stats = await calculateUserStats(user.uid);
      setUserStats(stats);
    } catch (error) {
      logger.error('Error loading badges:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateUserStats = async userId => {
    // This would aggregate various stats from different collections
    // For demo, returning mock data
    return {
      totalTickets: 87,
      currentStreak: 12,
      averageRating: 4.8,
      reviewCount: 43,
      perfectWeeks: 2,
      openerShifts: 8,
      closerShifts: 6,
      nightShifts: 15,
      morningShifts: 18,
      speedParks: 7,
    };
  };

  const calculateProgress = badge => {
    const req = badge.requirement;
    let current = 0;
    let target = req.count || req.value;

    switch (req.type) {
      case 'tickets':
        current = userStats.totalTickets || 0;
        break;
      case 'streak':
        current = userStats.currentStreak || 0;
        break;
      case 'rating':
        current = userStats.averageRating || 0;
        target = req.value;
        break;
      case 'perfect_week':
        current = userStats.perfectWeeks || 0;
        break;
      case 'opener_shifts':
        current = userStats.openerShifts || 0;
        break;
      case 'closer_shifts':
        current = userStats.closerShifts || 0;
        break;
      case 'night_shifts':
        current = userStats.nightShifts || 0;
        break;
      case 'morning_shifts':
        current = userStats.morningShifts || 0;
        break;
      case 'speed_parks':
        current = userStats.speedParks || 0;
        break;
      default:
        current = 0;
    }

    const progress = Math.min((current / target) * 100, 100);
    return {
      current,
      target,
      progress,
      isComplete: progress >= 100,
    };
  };

  const renderBadge = (badge, isEarned = false) => {
    const progress = isEarned
      ? {progress: 100, isComplete: true}
      : calculateProgress(badge);
    const category = BADGE_CATEGORIES[badge.category];

    return (
      <TouchableOpacity
        key={badge.id}
        style={[
          styles.badgeCard,
          !progress.isComplete && styles.badgeCardLocked,
        ]}
        onPress={() => {
          setSelectedBadge({...badge, progress, isEarned});
          setShowBadgeModal(true);
        }}>
        <View style={styles.badgeIconContainer}>
          <Text style={styles.badgeIcon}>{badge.icon}</Text>
          {!progress.isComplete && (
            <View style={styles.lockOverlay}>
              <Ionicons name="lock-closed" size={24} color="white" />
            </View>
          )}
        </View>

        <Text style={styles.badgeName}>{badge.name}</Text>

        {!progress.isComplete && (
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${progress.progress}%`,
                    backgroundColor: category.color,
                  },
                ]}
              />
            </View>
            <Text style={styles.progressText}>
              {Math.round(progress.progress)}%
            </Text>
          </View>
        )}

        {progress.isComplete && !isEarned && (
          <TouchableOpacity style={styles.claimButton}>
            <Text style={styles.claimButtonText}>Claim!</Text>
          </TouchableOpacity>
        )}

        <View style={[styles.xpBadge, {backgroundColor: category.color}]}>
          <Text style={styles.xpText}>{badge.xpReward} XP</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const filteredBadges = AVAILABLE_BADGES.filter(
    badge => selectedCategory === 'all' || badge.category === selectedCategory,
  );

  const earnedBadgeIds = userBadges.map(b => b.badgeId);
  const availableBadges = filteredBadges.filter(
    b => !earnedBadgeIds.includes(b.id),
  );
  const earnedBadgesData = filteredBadges.filter(b =>
    earnedBadgeIds.includes(b.id),
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Badge Collection</Text>
        <View style={styles.xpTotal}>
          <Text style={styles.xpTotalText}>
            {userBadges.reduce((sum, b => sum + (b.xpReward || 0)), 0)} XP
          </Text>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Stats Overview */}
        <View style={styles.statsOverview}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{userBadges.length}</Text>
            <Text style={styles.statLabel}>Earned</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {AVAILABLE_BADGES.length - userBadges.length}
            </Text>
            <Text style={styles.statLabel}>Available</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {Math.round((userBadges.length / AVAILABLE_BADGES.length) * 100)}%
            </Text>
            <Text style={styles.statLabel}>Complete</Text>
          </View>
        </View>

        {/* Category Filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoryFilter}>
          <TouchableOpacity
            style={[
              styles.categoryButton,
              selectedCategory === 'all' && styles.categoryButtonActive,
            ]}
            onPress={() => setSelectedCategory('all')}>
            <Text
              style={[
                styles.categoryButtonText,
                selectedCategory === 'all' && styles.categoryButtonTextActive,
              ]}>
              All Badges
            </Text>
          </TouchableOpacity>

          {Object.entries(BADGE_CATEGORIES).map(([key, category]) => (
            <TouchableOpacity
              key={key}
              style={[
                styles.categoryButton,
                selectedCategory === key && styles.categoryButtonActive,
              ]}
              onPress={() => setSelectedCategory(key)}>
              <Ionicons
                name={category.icon}
                size={16}
                color={
                  selectedCategory === key ? 'black' : colors.textSecondary
                }
              />
              <Text
                style={[
                  styles.categoryButtonText,
                  selectedCategory === key && styles.categoryButtonTextActive,
                ]}>
                {category.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Earned Badges Section */}
        {earnedBadgesData.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Earned Badges</Text>
            <View style={styles.badgeGrid}>
              {earnedBadgesData.map(badge => renderBadge(badge, true))}
            </View>
          </View>
        )}

        {/* Available Badges Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Available Badges</Text>
          <View style={styles.badgeGrid}>
            {availableBadges.map(badge => renderBadge(badge, false))}
          </View>
        </View>

        {/* Next Badge to Earn */}
        {(() => {
          const nextBadge = availableBadges
            .map(b => ({...b, progress: calculateProgress(b)}))
            .sort((a, b) => b.progress.progress - a.progress.progress)[0];

          if (nextBadge) {
            return (
              <View style={styles.nextBadgeSection}>
                <Text style={styles.sectionTitle}>Almost There!</Text>
                <TouchableOpacity
                  style={styles.nextBadgeCard}
                  onPress={() => {
                    setSelectedBadge({...nextBadge, isEarned: false});
                    setShowBadgeModal(true);
                  }}>
                  <Text style={styles.nextBadgeIcon}>{nextBadge.icon}</Text>
                  <View style={styles.nextBadgeInfo}>
                    <Text style={styles.nextBadgeName}>{nextBadge.name}</Text>
                    <Text style={styles.nextBadgeProgress}>
                      {nextBadge.progress.current} / {nextBadge.progress.target}
                      ({Math.round(nextBadge.progress.progress)}%)
                    </Text>
                    <View style={styles.nextBadgeProgressBar}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${nextBadge.progress.progress}%`,
                            backgroundColor: colors.primary,
                          },
                        ]}
                      />
                    </View>
                  </View>
                </TouchableOpacity>
              </View>
            );
          }
        })()}
      </ScrollView>

      {/* Badge Detail Modal */}
      <Modal
        visible={showBadgeModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowBadgeModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedBadge && (
              <>
                <TouchableOpacity
                  style={styles.modalClose}
                  onPress={() => setShowBadgeModal(false)}>
                  <Ionicons name="close" size={24} color="white" />
                </TouchableOpacity>

                <Text style={styles.modalIcon}>{selectedBadge.icon}</Text>
                <Text style={styles.modalTitle}>{selectedBadge.name}</Text>
                <Text style={styles.modalCategory}>
                  {BADGE_CATEGORIES[selectedBadge.category].name}
                </Text>
                <Text style={styles.modalDescription}>
                  {selectedBadge.description}
                </Text>

                <View style={styles.modalXP}>
                  <Ionicons name="star" size={20} color={colors.primary} />
                  <Text style={styles.modalXPText}>
                    {selectedBadge.xpReward} XP Reward
                  </Text>
                </View>

                {!selectedBadge.isEarned && selectedBadge.progress && (
                  <View style={styles.modalProgress}>
                    <Text style={styles.modalProgressLabel}>Progress</Text>
                    <Text style={styles.modalProgressText}>
                      {selectedBadge.progress.current} /{' '}
                      {selectedBadge.progress.target}
                    </Text>
                    <View style={styles.modalProgressBar}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${selectedBadge.progress.progress}%`,
                            backgroundColor: colors.primary,
                          },
                        ]}
                      />
                    </View>
                  </View>
                )}

                {selectedBadge.isEarned && (
                  <View style={styles.earnedStamp}>
                    <Ionicons
                      name="checkmark-circle"
                      size={32}
                      color={colors.success}
                    />
                    <Text style={styles.earnedText}>Earned!</Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
  },
  xpTotal: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  xpTotalText: {
    color: 'black',
    fontWeight: 'bold',
    fontSize: 14,
  },
  content: {
    flex: 1,
  },
  statsOverview: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 16,
    backgroundColor: colors.surface,
    marginBottom: 16,
  },
  statCard: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.primary,
  },
  statLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  categoryFilter: {
    paddingHorizontal: 16,
    marginBottom: 16,
    maxHeight: 50,
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderRadius: 20,
    marginRight: 8,
    gap: 6,
  },
  categoryButtonActive: {
    backgroundColor: colors.primary,
  },
  categoryButtonText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  categoryButtonTextActive: {
    color: 'black',
    fontWeight: '600',
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 12,
  },
  badgeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  badgeCard: {
    width: '47%',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    position: 'relative',
  },
  badgeCardLocked: {
    opacity: 0.7,
  },
  badgeIconContainer: {
    position: 'relative',
    marginBottom: 8,
  },
  badgeIcon: {
    fontSize: 48,
  },
  lockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  progressContainer: {
    width: '100%',
    marginBottom: 8,
  },
  progressBar: {
    height: 6,
    backgroundColor: colors.border,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  claimButton: {
    backgroundColor: colors.success,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 12,
    marginTop: 4,
  },
  claimButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  xpBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  xpText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  nextBadgeSection: {
    paddingHorizontal: 16,
    marginBottom: 32,
  },
  nextBadgeCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.primary,
  },
  nextBadgeIcon: {
    fontSize: 48,
    marginRight: 16,
  },
  nextBadgeInfo: {
    flex: 1,
  },
  nextBadgeName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 4,
  },
  nextBadgeProgress: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  nextBadgeProgressBar: {
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 4,
    overflow: 'hidden',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '85%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  modalClose: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  modalIcon: {
    fontSize: 72,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 4,
  },
  modalCategory: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 12,
  },
  modalDescription: {
    fontSize: 16,
    color: colors.text,
    textAlign: 'center',
    marginBottom: 16,
  },
  modalXP: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  modalXPText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.primary,
  },
  modalProgress: {
    width: '100%',
    marginTop: 16,
  },
  modalProgressLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  modalProgressText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 8,
  },
  modalProgressBar: {
    height: 12,
    backgroundColor: colors.border,
    borderRadius: 6,
    overflow: 'hidden',
  },
  earnedStamp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  earnedText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.success,
  },
});

export default EnhancedBadgeExplorer;
