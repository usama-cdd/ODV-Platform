// Migrated from Firebase to pure Supabase
// components/ratings/UniversalRatingComponent.jsx
// Universal rating component for all user types (guest, valet, client, KOT)

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
  ScrollView,
  TextInput,
  Image,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import { 
  VALET_ATTRIBUTES, 
  RATING_SOURCES, 
  RATING_LIMITS,
  convertStarsToScore 
} from '../../models/ratingSystem';
import supabaseService from '../../services/supabase/SupabaseService';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';

const UniversalRatingComponent = ({ 
  targetValetId,
  targetValetName,
  targetValetImage,
  raterType, // 'guest', 'valet', 'client', 'kot', 'supervisor'
  raterInfo, // { id, name, phone, etc. }
  context, // { ticketId, assignmentId, clientId, etc. }
  visible,
  onClose,
  onRatingComplete,
}) => {
  const [currentStep, setCurrentStep] = useState('basic');
  const [overallRating, setOverallRating] = useState(0);
  const [attributeRatings, setAttributeRatings] = useState({});
  const [comment, setComment] = useState('');
  const [selectedCompliments, setSelectedCompliments] = useState([]);
  const [selectedImprovements, setSelectedImprovements] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [showThankYou, setShowThankYou] = useState(false);
  const [canRate, setCanRate] = useState(true);
  const [eligibilityMessage, setEligibilityMessage] = useState('');

  // Dynamic content based on rater type
  const getRaterTypeConfig = () => {
    switch (raterType) {
      case 'guest':
        return {
          title: 'Rate Your Service',
          subtitle: 'How would you rate your overall experience?',
          compliments: [
            'Great attitude', 'Quick service', 'Careful with my car',
            'Professional appearance', 'Friendly and helpful',
            'Excellent communication', 'Went above and beyond'
          ],
          improvements: [
            'Could be faster', 'More communication needed',
            'Needs to be more careful', 'Better appearance required',
            'Could be more friendly', 'Needs better organization'
          ],
          showAllAttributes: false,
          requiredAttributes: ['speed', 'hospitality', 'professionalism'],
        };
      
      case 'valet':
        return {
          title: 'Rate Your Colleague',
          subtitle: 'How would you rate working with this valet?',
          compliments: [
            'Great teamwork', 'Reliable partner', 'Helps others',
            'Good communication', 'Professional attitude',
            'Skilled at job', 'Positive influence', 'Takes initiative'
          ],
          improvements: [
            'Could communicate better', 'Needs to be more reliable',
            'Could help teammates more', 'Needs better attitude',
            'Could be more professional', 'Needs more training'
          ],
          showAllAttributes: true,
          requiredAttributes: ['professionalism', 'communication'],
        };
      
      case 'client':
        return {
          title: 'Rate Valet Performance',
          subtitle: 'How would you rate this valet\'s service to your guests?',
          compliments: [
            'Excellent guest service', 'Professional appearance',
            'Reliable and punctual', 'Great communication',
            'Handles difficult situations well', 'Positive attitude',
            'Attention to detail', 'Represents property well'
          ],
          improvements: [
            'Could be more professional', 'Needs better communication',
            'Could be more punctual', 'Needs appearance improvement',
            'Could handle guests better', 'Needs more attention to detail'
          ],
          showAllAttributes: true,
          requiredAttributes: ['professionalism', 'hospitality', 'communication'],
        };
      
      case 'kot':
        return {
          title: 'KOT Evaluation',
          subtitle: 'Evaluate this valet\'s performance and development',
          compliments: [
            'Shows strong leadership', 'Excellent technical skills',
            'Mentors other valets', 'Consistent performance',
            'Adapts well to changes', 'Exceeds expectations',
            'Strong work ethic', 'Problem solver'
          ],
          improvements: [
            'Needs leadership development', 'Technical skills need work',
            'Could mentor others more', 'Inconsistent performance',
            'Struggles with changes', 'Needs to exceed expectations',
            'Work ethic needs improvement', 'Problem solving needs work'
          ],
          showAllAttributes: true,
          requiredAttributes: Object.keys(VALET_ATTRIBUTES),
        };
      
      default:
        return {
          title: 'Rate Performance',
          subtitle: 'How would you rate this valet?',
          compliments: ['Professional', 'Skilled', 'Reliable'],
          improvements: ['Could improve', 'Needs development'],
          showAllAttributes: true,
          requiredAttributes: ['professionalism'],
        };
    }
  };

  const config = getRaterTypeConfig();

  useEffect(() => {
    if (visible && targetValetId) {
      checkRatingEligibility();
    }
  }, [visible, targetValetId]);

  // Check if rater can rate this valet this month
  const checkRatingEligibility = async () => {
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) return;

      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      
      // Get rating limit for this rater type
      const limitKey = `${raterType.toUpperCase()}_PER_VALET_PER_MONTH`;
      const monthlyLimit = RATING_LIMITS[limitKey] || 1;
      
      // Check existing ratings this month
      const existingRatings = await supabaseService.getMany('ratings', {
        valetId: targetValetId,
        raterId: raterInfo.id || currentUser.id,
        raterType: raterType,
        month: monthKey,
      });

      if (existingRatings.length >= monthlyLimit) {
        setCanRate(false);
        setEligibilityMessage(
          `You can only rate this valet ${monthlyLimit} time${monthlyLimit > 1 ? 's' : ''} per month. You've reached your limit.`
        );
        return;
      }
      
      // Special case: valets can't rate themselves
      if (raterType === 'valet' && currentUser.id === targetValetId) {
        setCanRate(false);
        setEligibilityMessage('You cannot rate yourself.');
        return;
      }
      
      setCanRate(true);
    } catch (error) {
      logger.error('Error checking rating eligibility:', error);
      setCanRate(false);
      setEligibilityMessage('Error checking rating eligibility.');
    }
  };

  // Handle basic rating selection
  const handleBasicRating = (rating) => {
    setOverallRating(rating);
    
    if (rating >= 4) {
      setShowThankYou(true);
    } else {
      setCurrentStep('detailed');
    }
  };

  // Handle attribute rating
  const handleAttributeRating = (attribute, rating) => {
    setAttributeRatings(prev => ({
      ...prev,
      [attribute]: rating
    }));
  };

  // Toggle compliment
  const toggleCompliment = (compliment) => {
    setSelectedCompliments(prev => 
      prev.includes(compliment) 
        ? prev.filter(c => c !== compliment)
        : [...prev, compliment]
    );
  };

  // Toggle improvement
  const toggleImprovement = (improvement) => {
    setSelectedImprovements(prev => 
      prev.includes(improvement) 
        ? prev.filter(i => i !== improvement)
        : [...prev, improvement]
    );
  };

  // Submit rating
  const submitRating = async () => {
    if (!overallRating) {
      Alert.alert('Rating Required', 'Please provide an overall rating');
      return;
    }

    try {
      setSubmitting(true);
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      const ratingData = {
        valetId: targetValetId,
        valetName: targetValetName,
        raterId: raterInfo.id || currentUser.id,
        raterType,
        raterName: raterInfo.name || currentUser.user_metadata?.name || currentUser.email || 'Anonymous',
        raterPhone: raterInfo.phone || null,
        overallRating,
        overallScore: convertStarsToScore(overallRating),
        attributes: attributeRatings,
        attributeScores: Object.fromEntries(
          Object.entries(attributeRatings).map(([attr, rating]) => [
            attr, 
            convertStarsToScore(rating)
          ])
        ),
        comment: comment.trim(),
        compliments: selectedCompliments,
        improvements: selectedImprovements,
        context: context || {},
        timestamp: new Date().toISOString(),
        month: monthKey,
        isVerified: true,
        isAnonymous: raterType === 'guest' && !raterInfo.name,
        source: 'universal_rating',
        metadata: {
          raterType,
          hasDetailedFeedback: Object.keys(attributeRatings).length > 0,
          complimentCount: selectedCompliments.length,
          improvementCount: selectedImprovements.length,
          hasComment: comment.trim().length > 0,
        },
      };

      // Save rating to Supabase
      await supabaseService.create('ratings', ratingData);

      // Update valet's rating aggregate
      await updateValetRatings(targetValetId, ratingData);

      // Update context records (ticket, assignment, etc.)
      await updateContextRecords(ratingData);

      // Show success message
      const successMessage = raterType === 'guest' 
        ? 'Thank you for your feedback! Your rating helps us improve our service.'
        : 'Rating submitted successfully. Your feedback helps improve team performance.';

      Alert.alert('Success', successMessage, [
        { text: 'OK', onPress: () => {
          onRatingComplete?.(ratingData);
          onClose();
        }}
      ]);

    } catch (error) {
      logger.error('Error submitting rating:', error);
      Alert.alert('Error', 'Failed to submit rating. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Update valet's aggregate ratings
  const updateValetRatings = async (valetId, ratingData) => {
    try {
      const currentData = await supabaseService.getById('valets', valetId);
      const currentRatings = currentData?.ratings || {};
      
      // Update ratings by source type
      const sourceRatings = currentRatings[raterType] || { 
        average: 0, 
        count: 0, 
        total: 0 
      };
      
      const newCount = sourceRatings.count + 1;
      const newTotal = sourceRatings.total + ratingData.overallScore;
      const newAverage = newTotal / newCount;
      
      // Update attribute averages
      const attributeAverages = currentRatings.attributes || {};
      Object.entries(ratingData.attributeScores).forEach(([attr, score]) => {
        const current = attributeAverages[attr] || { 
          average: 0, 
          count: 0, 
          total: 0,
          sources: {} 
        };
        
        const sourceData = current.sources[raterType] || { count: 0, total: 0 };
        sourceData.count += 1;
        sourceData.total += score;
        current.sources[raterType] = sourceData;
        
        // Recalculate overall attribute average
        const totalCount = current.count + 1;
        const totalScore = current.total + score;
        current.average = totalScore / totalCount;
        current.count = totalCount;
        current.total = totalScore;
        
        attributeAverages[attr] = current;
      });
      
      // Calculate weighted overall rating
      const allSources = { ...currentRatings, [raterType]: { average: newAverage, count: newCount, total: newTotal } };
      const weightedRating = calculateWeightedRating(allSources);
      
      // Update valet document
      await supabaseService.update('valets', valetId, {
        ratings: {
          ...currentRatings,
          [raterType]: {
            average: newAverage,
            count: newCount,
            total: newTotal,
            lastUpdated: new Date().toISOString(),
          },
          attributes: attributeAverages,
          overall: weightedRating,
          lastUpdated: new Date().toISOString(),
        },
        lastRatingUpdate: new Date().toISOString(),
      });

      // Trigger PowerScore recalculation
      await recalculatePowerScore(valetId);

    } catch (error) {
      logger.error('Error updating valet ratings:', error);
    }
  };

  // Calculate weighted rating across all sources
  const calculateWeightedRating = (allSources) => {
    const weights = {
      guest: 0.4,
      client: 0.3,
      kot: 0.2,
      supervisor: 0.15,
      valet: 0.05,
    };
    
    let totalWeight = 0;
    let weightedSum = 0;
    
    Object.entries(allSources).forEach(([source, data]) => {
      if (data.average && data.count > 0) {
        const weight = weights[source] || 0.05;
        totalWeight += weight;
        weightedSum += data.average * weight;
      }
    });
    
    return totalWeight > 0 ? weightedSum / totalWeight : 0;
  };

  // Recalculate PowerScore
  const recalculatePowerScore = async (valetId) => {
    try {
      const valetData = await supabaseService.getById('valets', valetId);
      
      const ratings = valetData.ratings || {};
      const overallRating = ratings.overall || 0;
      const badgeCount = valetData.badges?.length || 0;
      const performance = valetData.performance || {};
      
      // Enhanced PowerScore calculation
      const ratingScore = overallRating; // Already 0-100
      const badgeScore = Math.min(badgeCount * 3, 30); // Max 30 points from badges
      const performanceScore = performance.averageSpeed || 0;
      const consistencyScore = performance.consistency || 0;
      const growthScore = performance.growth || 0;
      
      const powerScore = Math.round(
        (ratingScore * 0.4) +
        (badgeScore * 0.25) +
        (performanceScore * 0.2) +
        (consistencyScore * 0.1) +
        (growthScore * 0.05)
      );
      
      await supabaseService.update('valets', valetId, {
        powerScore: Math.min(powerScore, 100),
        powerScoreComponents: {
          ratings: ratingScore,
          badges: badgeScore,
          performance: performanceScore,
          consistency: consistencyScore,
          growth: growthScore,
        },
        powerScoreLastUpdated: new Date().toISOString(),
      });

    } catch (error) {
      logger.error('Error recalculating PowerScore:', error);
    }
  };

  // Update context records
  const updateContextRecords = async (ratingData) => {
    try {
      // Update ticket if provided
      if (context?.ticketId) {
        await supabaseService.update('tickets', context.ticketId, {
          hasRating: true,
          ratingValue: ratingData.overallRating,
          ratingSource: raterType,
          ratingTimestamp: new Date().toISOString(),
        });
      }

      // Update assignment if provided
      if (context?.assignmentId) {
        const assignment = await supabaseService.getById('assignments', context.assignmentId);
        await supabaseService.update('assignments', context.assignmentId, {
          ratings: {
            ...(assignment?.ratings || {}),
            [raterType]: ratingData.overallRating,
          },
          lastRatingUpdate: new Date().toISOString(),
        });
      }

      // Update client record if provided
      if (context?.clientId) {
        const client = await supabaseService.getById('clients', context.clientId);
        await supabaseService.update('clients', context.clientId, {
          valetRatings: {
            ...(client?.valetRatings || {}),
            [targetValetId]: ratingData.overallRating,
          },
          lastRatingUpdate: new Date().toISOString(),
        });
      }

    } catch (error) {
      logger.error('Error updating context records:', error);
    }
  };

  // Render star rating
  const renderStarRating = (rating, onPress, size = 24) => {
    return (
      <View style={styles.starContainer}>
        {[1, 2, 3, 4, 5].map(star => (
          <TouchableOpacity
            key={star}
            onPress={() => onPress(star)}
            style={styles.starButton}
          >
            <Ionicons
              name={star <= rating ? 'star' : 'star-outline'}
              size={size}
              color={star <= rating ? '#FFD700' : COLORS.textSecondary}
            />
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  // Render basic rating step
  const renderBasicRating = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>{config.title}</Text>
      <Text style={styles.stepSubtitle}>{config.subtitle}</Text>
      
      {renderStarRating(overallRating, handleBasicRating, 32)}
      
      <Text style={styles.ratingLabel}>
        {overallRating === 5 ? 'Excellent' :
         overallRating === 4 ? 'Good' :
         overallRating === 3 ? 'Average' :
         overallRating === 2 ? 'Poor' :
         overallRating === 1 ? 'Very Poor' : 'Tap to rate'}
      </Text>
    </View>
  );

  // Render thank you step
  const renderThankYou = () => (
    <View style={styles.stepContainer}>
      <Ionicons name="heart" size={48} color={COLORS.vegasGold} />
      <Text style={styles.thankYouTitle}>Thank You!</Text>
      <Text style={styles.thankYouMessage}>
        {raterType === 'guest' 
          ? `We're glad you had a great experience with ${targetValetName}!`
          : `Thank you for rating ${targetValetName}!`}
      </Text>
      
      <TouchableOpacity
        style={styles.detailedButton}
        onPress={() => setCurrentStep('detailed')}
      >
        <Text style={styles.detailedButtonText}>Leave Detailed Feedback</Text>
      </TouchableOpacity>
      
      <TouchableOpacity
        style={styles.skipButton}
        onPress={submitRating}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator size="small" color={COLORS.textSecondary} />
        ) : (
          <Text style={styles.skipButtonText}>Skip</Text>
        )}
      </TouchableOpacity>
    </View>
  );

  // Render detailed rating step
  const renderDetailedRating = () => (
    <ScrollView style={styles.detailedContainer}>
      <View style={styles.valetHeader}>
        {targetValetImage ? (
          <Image source={{ uri: targetValetImage }} style={styles.valetImage} />
        ) : (
          <View style={styles.valetImagePlaceholder}>
            <Ionicons name="person" size={24} color={COLORS.vegasGold} />
          </View>
        )}
        <Text style={styles.valetNameText}>{targetValetName}</Text>
      </View>
      
      <Text style={styles.detailedTitle}>Rate Individual Attributes</Text>
      <Text style={styles.detailedSubtitle}>
        {config.showAllAttributes ? 'Rate as many attributes as you'd like' : 'Rate key service attributes'}
      </Text>
      
      {Object.entries(VALET_ATTRIBUTES).map(([key, attribute]) => {
        const isRequired = config.requiredAttributes.includes(key);
        const showAttribute = config.showAllAttributes || isRequired;
        
        if (!showAttribute) return null;
        
        return (
          <View key={key} style={styles.attributeContainer}>
            <View style={styles.attributeHeader}>
              <Ionicons name={attribute.icon} size={16} color={COLORS.vegasGold} />
              <Text style={styles.attributeName}>
                {attribute.name}
                {isRequired && <Text style={styles.requiredText}> *</Text>}
              </Text>
            </View>
            <Text style={styles.attributeDescription}>{attribute.description}</Text>
            {renderStarRating(
              attributeRatings[key] || 0,
              (rating) => handleAttributeRating(key, rating),
              20
            )}
          </View>
        );
      })}
      
      {/* Compliments */}
      <Text style={styles.sectionTitle}>What did you appreciate?</Text>
      <View style={styles.tagsContainer}>
        {config.compliments.map(compliment => (
          <TouchableOpacity
            key={compliment}
            style={[
              styles.tag,
              selectedCompliments.includes(compliment) && styles.selectedTag
            ]}
            onPress={() => toggleCompliment(compliment)}
          >
            <Text style={[
              styles.tagText,
              selectedCompliments.includes(compliment) && styles.selectedTagText
            ]}>
              {compliment}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      
      {/* Improvements */}
      <Text style={styles.sectionTitle}>What could be improved?</Text>
      <View style={styles.tagsContainer}>
        {config.improvements.map(improvement => (
          <TouchableOpacity
            key={improvement}
            style={[
              styles.tag,
              selectedImprovements.includes(improvement) && styles.selectedTag
            ]}
            onPress={() => toggleImprovement(improvement)}
          >
            <Text style={[
              styles.tagText,
              selectedImprovements.includes(improvement) && styles.selectedTagText
            ]}>
              {improvement}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      
      {/* Comment */}
      <Text style={styles.sectionTitle}>Additional Comments</Text>
      <TextInput
        style={styles.commentInput}
        placeholder={`Share your ${raterType === 'guest' ? 'experience' : 'feedback'}...`}
        placeholderTextColor={COLORS.textSecondary}
        value={comment}
        onChangeText={setComment}
        multiline
        numberOfLines={4}
        maxLength={500}
      />
      
      {/* Submit Button */}
      <TouchableOpacity
        style={styles.submitButton}
        onPress={submitRating}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator size="small" color={COLORS.darkBg} />
        ) : (
          <Text style={styles.submitButtonText}>Submit Rating</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );

  // Render ineligible state
  const renderIneligible = () => (
    <View style={styles.stepContainer}>
      <Ionicons name="information-circle" size={48} color={COLORS.textSecondary} />
      <Text style={styles.ineligibleTitle}>Cannot Rate</Text>
      <Text style={styles.ineligibleMessage}>{eligibilityMessage}</Text>
      <TouchableOpacity style={styles.skipButton} onPress={onClose}>
        <Text style={styles.skipButtonText}>Close</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>
              {config.title} - {raterType.charAt(0).toUpperCase() + raterType.slice(1)}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
          
          {!canRate ? renderIneligible() :
           showThankYou ? renderThankYou() :
           currentStep === 'basic' ? renderBasicRating() :
           renderDetailedRating()}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1,
  },
  stepContainer: {
    padding: 32,
    alignItems: 'center',
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  stepSubtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  starContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 16,
  },
  starButton: {
    padding: 8,
  },
  ratingLabel: {
    fontSize: 16,
    color: COLORS.vegasGold,
    fontWeight: '500',
  },
  thankYouTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: COLORS.vegasGold,
    marginTop: 16,
    marginBottom: 8,
  },
  thankYouMessage: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  detailedButton: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  detailedButtonText: {
    color: COLORS.darkBg,
    fontSize: 16,
    fontWeight: '600',
  },
  skipButton: {
    paddingVertical: 12,
  },
  skipButtonText: {
    color: COLORS.textSecondary,
    fontSize: 16,
  },
  detailedContainer: {
    maxHeight: 500,
  },
  valetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  valetImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  valetImagePlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cardBackground,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  valetNameText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  detailedTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textPrimary,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  detailedSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  attributeContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.1)',
  },
  attributeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  attributeName: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.textPrimary,
    marginLeft: 8,
  },
  requiredText: {
    color: COLORS.error,
  },
  attributeDescription: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  tag: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
  },
  selectedTag: {
    backgroundColor: COLORS.vegasGold,
  },
  tagText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  selectedTagText: {
    color: COLORS.darkBg,
    fontWeight: '500',
  },
  commentInput: {
    backgroundColor: COLORS.darkBg,
    borderRadius: 8,
    padding: 16,
    marginHorizontal: 20,
    marginBottom: 24,
    color: COLORS.textPrimary,
    fontSize: 14,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  submitButton: {
    backgroundColor: COLORS.vegasGold,
    marginHorizontal: 20,
    marginBottom: 20,
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButtonText: {
    color: COLORS.darkBg,
    fontSize: 16,
    fontWeight: '600',
  },
  ineligibleTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 16,
    marginBottom: 8,
  },
  ineligibleMessage: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
});

export default UniversalRatingComponent;