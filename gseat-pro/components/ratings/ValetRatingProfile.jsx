// Migrated from Firebase to pure Supabase
// components/ratings/ValetRatingProfile.jsx
// Comprehensive valet rating profile with PowerScore components

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {
  VALET_ATTRIBUTES,
  POWERSCORE_FACTORS,
  getRatingColor,
  getRatingLabel,
  convertScoreToStars,
} from '../../models/ratingSystem';
import RatingService from '../../services/RatingService';
import RatingAnalyticsDashboard from './RatingAnalyticsDashboard';
import UniversalRatingComponent from './UniversalRatingComponent';
import supabaseService from '../../services/supabase/SupabaseService';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';

const ValetRatingProfile = ({valetId, onClose}) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [valetData, setValetData] = useState(null);
  const [ratingStats, setRatingStats] = useState(null);
  const [recentRatings, setRecentRatings] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [selectedView, setSelectedView] = useState('overview');

  useEffect(() => {
    const loadUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);
      if (valetId) {
        loadValetProfile();
      }
    };
    loadUser();
  }, [valetId]);

  const loadValetProfile = async () => {
    try {
      setLoading(true);

      // Load valet data and rating stats
      const [valetData, stats, ratings] = await Promise.all([
        supabaseService.getById('valets', valetId),
        RatingService.getValetRatingStats(valetId),
        RatingService.getValetRatings(valetId, {limit: 20}),
      ]);

      if (!valetData) {
        Alert.alert('Error', 'Valet not found');
        return;
      }

      setValetData(valetData);
      setRatingStats(stats);
      setRecentRatings(ratings);
    } catch (error) {
      logger.error('Error loading valet profile:', error);
      Alert.alert('Error', 'Failed to load valet profile');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadValetProfile();
    setRefreshing(false);
  };

  const handleRatingComplete = () => {
    setShowRatingModal(false);
    handleRefresh();
  };

  const canCurrentUserRate = () => {
    if (!currentUser || !valetData) {
      return false;
    }
    return currentUser.id !== valetId; // Can't rate yourself
  };

  const renderPowerScoreBreakdown = () => {
    if (!valetData || !valetData.powerScoreComponents) {
      return null;
    }

    const components = valetData.powerScoreComponents;

    return (
      <View style={styles.powerScoreCard}>
        <View style={styles.powerScoreHeader}>
          <View style={styles.powerScoreMain}>
            <Text style={styles.powerScoreValue}>
              {valetData.powerScore || 0}
            </Text>
            <Text style={styles.powerScoreLabel}>PowerScore</Text>
            <Text
              style={[
                styles.powerScoreRating,
                {color: getRatingColor(valetData.powerScore || 0)},
              ]}>
              {getRatingLabel(valetData.powerScore || 0)}
            </Text>
          </View>

          <View style={styles.powerScoreActions}>
            {canCurrentUserRate() && (
              <TouchableOpacity
                style={styles.rateButton}
                onPress={() => setShowRatingModal(true)}>
                <Ionicons name="star" size={16} color={COLORS.darkBg} />
                <Text style={styles.rateButtonText}>Rate</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <View style={styles.componentsBreakdown}>
          <Text style={styles.componentsTitle}>PowerScore Components</Text>

          {Object.entries(POWERSCORE_FACTORS).map(([factor, config]) => {
            const value = components[factor] || 0;
            const weightedValue = value * config.weight;

            return (
              <View key={factor} style={styles.componentRow}>
                <View style={styles.componentInfo}>
                  <Text style={styles.componentName}>
                    {factor.charAt(0).toUpperCase() + factor.slice(1)}
                  </Text>
                  <Text style={styles.componentDescription}>
                    {config.description}
                  </Text>
                </View>

                <View style={styles.componentValues}>
                  <Text style={styles.componentValue}>{value.toFixed(1)}</Text>
                  <Text style={styles.componentWeight}>
                    × {(config.weight * 100).toFixed(0)}% ={' '}
                    {weightedValue.toFixed(1)}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const renderRatingOverview = () => {
    if (!ratingStats) {
      return null;
    }

    return (
      <View style={styles.overviewCard}>
        <View style={styles.overviewHeader}>
          <Text style={styles.overviewTitle}>Rating Overview</Text>
          <Text style={styles.overviewCount}>
            {ratingStats.totalRatings} total ratings
          </Text>
        </View>

        <View style={styles.overviewStats}>
          <View style={styles.overallRating}>
            <Text style={styles.overallRatingValue}>
              {ratingStats.overallRating.toFixed(1)}
            </Text>
            <Text style={styles.overallRatingStars}>
              {'★'.repeat(ratingStats.overallStars)}
              {'☆'.repeat(5 - ratingStats.overallStars)}
            </Text>
          </View>

          <View style={styles.sourceBreakdown}>
            {Object.entries(ratingStats.statsByType).map(([type, stats]) => (
              <View key={type} style={styles.sourceItem}>
                <Text style={styles.sourceType}>{type.toUpperCase()}</Text>
                <Text style={styles.sourceAverage}>
                  {stats.average.toFixed(1)}
                </Text>
                <Text style={styles.sourceCount}>({stats.count})</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    );
  };

  const renderAttributeBreakdown = () => {
    if (!ratingStats || !ratingStats.attributeStats) {
      return null;
    }

    return (
      <View style={styles.attributesCard}>
        <Text style={styles.attributesTitle}>Attribute Performance</Text>

        <View style={styles.attributesList}>
          {Object.entries(ratingStats.attributeStats).map(
            ([attribute, stats]) => {
              const attributeConfig = VALET_ATTRIBUTES[attribute];
              if (!attributeConfig) {
                return null;
              }

              return (
                <View key={attribute} style={styles.attributeRow}>
                  <View style={styles.attributeHeader}>
                    <Ionicons
                      name={attributeConfig.icon}
                      size={18}
                      color={COLORS.vegasGold}
                    />
                    <Text style={styles.attributeName}>
                      {attributeConfig.name}
                    </Text>
                  </View>

                  <View style={styles.attributeStats}>
                    <Text style={styles.attributeScore}>
                      {stats.average.toFixed(1)}
                    </Text>
                    <Text style={styles.attributeStars}>
                      {'★'.repeat(convertScoreToStars(stats.average))}
                      {'☆'.repeat(5 - convertScoreToStars(stats.average))}
                    </Text>
                  </View>

                  <View style={styles.attributeDetails}>
                    <Text style={styles.attributeCount}>
                      {stats.count} ratings
                    </Text>
                    <Text style={styles.attributeWeight}>
                      {(attributeConfig.weight * 100).toFixed(0)}% weight
                    </Text>
                  </View>
                </View>
              );
            },
          )}
        </View>
      </View>
    );
  };

  const renderRecentRatings = () => {
    if (!recentRatings || recentRatings.length === 0) {
      return null;
    }

    return (
      <View style={styles.recentCard}>
        <Text style={styles.recentTitle}>Recent Ratings</Text>

        <View style={styles.ratingsList}>
          {recentRatings.slice(0, 10).map(rating => (
            <View key={rating.id} style={styles.ratingItem}>
              <View style={styles.ratingHeader}>
                <View style={styles.ratingSource}>
                  <Text style={styles.ratingSourceType}>
                    {rating.raterType.toUpperCase()}
                  </Text>
                  <Text style={styles.ratingDate}>
                    {new Date(rating.timestamp).toLocaleDateString()}
                  </Text>
                </View>

                <View style={styles.ratingScore}>
                  <Text style={styles.ratingStars}>
                    {'★'.repeat(convertScoreToStars(rating.overallScore))}
                    {'☆'.repeat(5 - convertScoreToStars(rating.overallScore))}
                  </Text>
                  <Text style={styles.ratingValue}>
                    {rating.overallScore.toFixed(1)}
                  </Text>
                </View>
              </View>

              {rating.comment && (
                <Text style={styles.ratingComment} numberOfLines={2}>
                  "{rating.comment}"
                </Text>
              )}

              {rating.compliments && rating.compliments.length > 0 && (
                <View style={styles.complimentsList}>
                  {rating.compliments.slice(0, 3).map(compliment => (
                    <View key={compliment} style={styles.complimentChip}>
                      <Text style={styles.complimentText}>{compliment}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderBadges = () => {
    if (!valetData || !valetData.badges || valetData.badges.length === 0) {
      return null;
    }

    return (
      <View style={styles.badgesCard}>
        <Text style={styles.badgesTitle}>Badges & Certifications</Text>

        <View style={styles.badgesList}>
          {valetData.badges.map(badge => (
            <View key={badge} style={styles.badgeItem}>
              <Ionicons name="medal" size={16} color={COLORS.vegasGold} />
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderViewToggle = () => (
    <View style={styles.viewToggle}>
      <TouchableOpacity
        style={[
          styles.toggleButton,
          selectedView === 'overview' && styles.activeToggle,
        ]}
        onPress={() => setSelectedView('overview')}>
        <Text
          style={[
            styles.toggleText,
            selectedView === 'overview' && styles.activeToggleText,
          ]}>
          Overview
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.toggleButton,
          selectedView === 'analytics' && styles.activeToggle,
        ]}
        onPress={() => setSelectedView('analytics')}>
        <Text
          style={[
            styles.toggleText,
            selectedView === 'analytics' && styles.activeToggleText,
          ]}>
          Analytics
        </Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading Profile...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>

        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>
            {valetData?.name || 'Valet Profile'}
          </Text>
          <Text style={styles.headerSubtitle}>Rating Profile</Text>
        </View>

        <TouchableOpacity onPress={handleRefresh} style={styles.refreshButton}>
          <Ionicons name="refresh" size={20} color={COLORS.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* View Toggle */}
      {renderViewToggle()}

      {/* Content */}
      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.vegasGold]}
            tintColor={COLORS.vegasGold}
          />
        }>
        {selectedView === 'overview' ? (
          <>
            {renderPowerScoreBreakdown()}
            {renderRatingOverview()}
            {renderAttributeBreakdown()}
            {renderBadges()}
            {renderRecentRatings()}
          </>
        ) : (
          <RatingAnalyticsDashboard
            valetId={valetId}
            timeRange="90d"
            showDetailedView={true}
          />
        )}
      </ScrollView>

      {/* Rating Modal */}
      <UniversalRatingComponent
        targetValetId={valetId}
        targetValetName={valetData?.name || 'Valet'}
        targetValetImage={valetData?.profileImage}
        raterType="valet"
        raterInfo={{
          id: currentUser?.id,
          name: currentUser?.user_metadata?.name || currentUser?.email || 'Anonymous',
        }}
        context={{}}
        visible={showRatingModal}
        onClose={() => setShowRatingModal(false)}
        onRatingComplete={handleRatingComplete}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.darkBg,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  backButton: {
    padding: 8,
    marginRight: 12,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  refreshButton: {
    padding: 8,
  },
  viewToggle: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginVertical: 16,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 4,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeToggle: {
    backgroundColor: COLORS.vegasGold,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  activeToggleText: {
    color: COLORS.darkBg,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  powerScoreCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  powerScoreHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  powerScoreMain: {
    alignItems: 'center',
  },
  powerScoreValue: {
    fontSize: 48,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  powerScoreLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  powerScoreRating: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
  },
  powerScoreActions: {
    alignItems: 'center',
  },
  rateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  rateButtonText: {
    color: COLORS.darkBg,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  componentsBreakdown: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
    paddingTop: 16,
  },
  componentsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  componentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.1)',
  },
  componentInfo: {
    flex: 1,
  },
  componentName: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  componentDescription: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  componentValues: {
    alignItems: 'flex-end',
  },
  componentValue: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.vegasGold,
  },
  componentWeight: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  overviewCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  overviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  overviewTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  overviewCount: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  overviewStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  overallRating: {
    alignItems: 'center',
  },
  overallRatingValue: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  overallRatingStars: {
    fontSize: 16,
    color: COLORS.vegasGold,
    marginTop: 4,
  },
  sourceBreakdown: {
    flex: 1,
    marginLeft: 20,
  },
  sourceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  sourceType: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    width: 60,
  },
  sourceAverage: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 8,
  },
  sourceCount: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  attributesCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  attributesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  attributesList: {
    gap: 16,
  },
  attributeRow: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 16,
  },
  attributeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  attributeName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 8,
  },
  attributeStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  attributeScore: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.vegasGold,
    marginRight: 12,
  },
  attributeStars: {
    fontSize: 14,
    color: COLORS.vegasGold,
  },
  attributeDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  attributeCount: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  attributeWeight: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  badgesCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  badgesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  badgesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  badgeText: {
    fontSize: 12,
    color: COLORS.textPrimary,
    marginLeft: 6,
  },
  recentCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  recentTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  ratingsList: {
    gap: 16,
  },
  ratingItem: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.1)',
    paddingBottom: 16,
  },
  ratingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  ratingSource: {
    flex: 1,
  },
  ratingSourceType: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  ratingDate: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  ratingScore: {
    alignItems: 'flex-end',
  },
  ratingStars: {
    fontSize: 14,
    color: COLORS.vegasGold,
  },
  ratingValue: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  ratingComment: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  complimentsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  complimentChip: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  complimentText: {
    fontSize: 10,
    color: COLORS.darkBg,
    fontWeight: '500',
  },
});

export default ValetRatingProfile;
