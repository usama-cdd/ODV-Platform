// Migrated from Firebase to pure Supabase
// components/guest/GuestRatingComponent.jsx
// Guest rating component for valet service evaluation

import React, {useState, useEffect} from 'react';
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
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {VALET_ATTRIBUTES, convertStarsToScore} from '../../models/ratingSystem';
import supabaseService from '../../services/supabase/SupabaseService';
import logger from '../../utils/logger/LoggerService.js';

const GuestRatingComponent = ({
  ticketId,
  valetId,
  valetName,
  valetImage,
  guestPhone,
  onRatingComplete,
  visible,
  onClose,
}) => {
  const [currentStep, setCurrentStep] = useState('basic'); // 'basic' or 'detailed'
  const [overallRating, setOverallRating] = useState(0);
  const [attributeRatings, setAttributeRatings] = useState({});
  const [comment, setComment] = useState('');
  const [compliments, setCompliments] = useState([]);
  const [improvements, setImprovements] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [showThankYou, setShowThankYou] = useState(false);
  const [canRate, setCanRate] = useState(true);

  // Predefined compliments and improvements
  const predefinedCompliments = [
    'Great attitude',
    'Quick service',
    'Careful with my car',
    'Professional appearance',
    'Friendly and helpful',
    'Excellent communication',
    'Went above and beyond',
    'Very organized',
    'Punctual',
    'Respectful',
  ];

  const predefinedImprovements = [
    'Could be faster',
    'More communication needed',
    'Needs to be more careful',
    'Better appearance required',
    'Could be more friendly',
    'Needs better organization',
    'Could be more professional',
    'Needs to pay more attention',
  ];

  useEffect(() => {
    if (visible && valetId) {
      checkRatingEligibility();
    }
  }, [visible, valetId]);

  // Check if guest can rate this valet this month
  const checkRatingEligibility = async () => {
    try {
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(
        now.getMonth() + 1,
      ).padStart(2, '0')}`;

      const existingRating = await supabaseService.getMany('ratings', {
        valetId: valetId,
        raterId: guestPhone,
        month: monthKey,
        raterType: 'guest',
      });

      if (existingRating.length > 0) {
        setCanRate(false);
        Alert.alert(
          'Already Rated',
          'You have already rated this valet this month. Thank you for your feedback!',
          [{text: 'OK', onPress: onClose}],
        );
      }
    } catch (error) {
      logger.error('Error checking rating eligibility:', error);
    }
  };

  // Handle basic rating selection
  const handleBasicRating = rating => {
    setOverallRating(rating);

    if (rating >= 4) {
      // High rating - show thank you and offer detailed rating
      setShowThankYou(true);
    } else {
      // Lower rating - go straight to detailed feedback
      setCurrentStep('detailed');
    }
  };

  // Handle attribute rating
  const handleAttributeRating = (attribute, rating) => {
    setAttributeRatings(prev => ({
      ...prev,
      [attribute]: rating,
    }));
  };

  // Toggle compliment
  const toggleCompliment = compliment => {
    setCompliments(prev =>
      prev.includes(compliment)
        ? prev.filter(c => c !== compliment)
        : [...prev, compliment],
    );
  };

  // Toggle improvement
  const toggleImprovement = improvement => {
    setImprovements(prev =>
      prev.includes(improvement)
        ? prev.filter(i => i !== improvement)
        : [...prev, improvement],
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
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(
        now.getMonth() + 1,
      ).padStart(2, '0')}`;

      const ratingData = {
        ticketId,
        valetId,
        valetName,
        raterId: guestPhone,
        raterType: 'guest',
        raterName: 'Guest',
        overallRating,
        overallScore: convertStarsToScore(overallRating),
        attributes: attributeRatings,
        attributeScores: Object.fromEntries(
          Object.entries(attributeRatings).map(([attr, rating]) => [
            attr,
            convertStarsToScore(rating),
          ]),
        ),
        comment: comment.trim(),
        compliments,
        improvements,
        timestamp: new Date().toISOString(),
        month: monthKey,
        isVerified: true,
        isAnonymous: false,
        source: 'guest_app',
        metadata: {
          serviceType: 'valet',
          platform: 'mobile',
          hasDetailedFeedback: Object.keys(attributeRatings).length > 0,
        },
      };

      // Save rating to Supabase
      await supabaseService.create('ratings', ratingData);

      // Update valet's rating aggregate
      await updateValetRatings(valetId, ratingData);

      // Update ticket with rating info
      await supabaseService.update('tickets', ticketId, {
        hasRating: true,
        ratingValue: overallRating,
        ratingTimestamp: new Date().toISOString(),
      });

      // Show success message
      Alert.alert(
        'Thank You!',
        'Your rating has been submitted successfully. Your feedback helps us improve our service.',
        [
          {
            text: 'OK',
            onPress: () => {
              onRatingComplete?.(ratingData);
              onClose();
            },
          },
        ],
      );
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
      // Get current ratings
      const currentData = await supabaseService.getById('valets', valetId);
      const currentRatings = currentData?.ratings || {};

      // Calculate new averages
      const guestRatings = currentRatings.guest || {
        average: 0,
        count: 0,
        total: 0,
      };
      const newCount = guestRatings.count + 1;
      const newTotal = guestRatings.total + ratingData.overallScore;
      const newAverage = newTotal / newCount;

      // Update attribute averages
      const attributeAverages = currentRatings.attributes || {};
      Object.entries(ratingData.attributeScores).forEach(([attr, score]) => {
        const current = attributeAverages[attr] || {
          average: 0,
          count: 0,
          total: 0,
        };
        const attrCount = current.count + 1;
        const attrTotal = current.total + score;
        attributeAverages[attr] = {
          average: attrTotal / attrCount,
          count: attrCount,
          total: attrTotal,
        };
      });

      // Update valet document
      await supabaseService.update('valets', valetId, {
        ratings: {
          ...currentRatings,
          guest: {
            average: newAverage,
            count: newCount,
            total: newTotal,
            lastUpdated: new Date().toISOString(),
          },
          attributes: attributeAverages,
          overall: newAverage,
        },
        lastRatingUpdate: new Date().toISOString(),
      });

      // Trigger PowerScore recalculation
      await recalculatePowerScore(valetId);
    } catch (error) {
      logger.error('Error updating valet ratings:', error);
    }
  };

  // Recalculate PowerScore (simplified version)
  const recalculatePowerScore = async valetId => {
    try {
      const valetData = await supabaseService.getById('valets', valetId);

      // Simple PowerScore calculation based on ratings
      const ratings = valetData.ratings || {};
      const overallRating = ratings.overall || 0;
      const badgeCount = valetData.badges?.length || 0;

      // Basic PowerScore calculation
      const powerScore = Math.round(
        overallRating * 0.7 + // 70% from ratings
          Math.min(badgeCount * 2, 30) * 0.3, // 30% from badges (capped)
      );

      await supabaseService.update('valets', valetId, {
        powerScore,
        powerScoreLastUpdated: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Error recalculating PowerScore:', error);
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
            style={styles.starButton}>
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
      <Text style={styles.stepTitle}>Rate Your Service</Text>
      <Text style={styles.stepSubtitle}>
        How would you rate your overall experience?
      </Text>

      {renderStarRating(overallRating, handleBasicRating, 32)}

      <Text style={styles.ratingLabel}>
        {overallRating === 5
          ? 'Excellent'
          : overallRating === 4
          ? 'Good'
          : overallRating === 3
          ? 'Average'
          : overallRating === 2
          ? 'Poor'
          : overallRating === 1
          ? 'Very Poor'
          : 'Tap to rate'}
      </Text>
    </View>
  );

  // Render thank you step
  const renderThankYou = () => (
    <View style={styles.stepContainer}>
      <Ionicons name="heart" size={48} color={COLORS.vegasGold} />
      <Text style={styles.thankYouTitle}>Thank You!</Text>
      <Text style={styles.thankYouMessage}>
        We're glad you had a great experience with {valetName}!
      </Text>

      <TouchableOpacity
        style={styles.detailedButton}
        onPress={() => setCurrentStep('detailed')}>
        <Text style={styles.detailedButtonText}>Leave Detailed Feedback</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.skipButton}
        onPress={submitRating}
        disabled={submitting}>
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
        {valetImage ? (
          <Image source={{uri: valetImage}} style={styles.valetImage} />
        ) : (
          <View style={styles.valetImagePlaceholder}>
            <Ionicons name="person" size={24} color={COLORS.vegasGold} />
          </View>
        )}
        <Text style={styles.valetNameText}>{valetName}</Text>
      </View>

      <Text style={styles.detailedTitle}>Rate Individual Attributes</Text>
      <Text style={styles.detailedSubtitle}>
        Rate as many or as few as you'd like
      </Text>

      {Object.entries(VALET_ATTRIBUTES).map(([key, attribute]) => (
        <View key={key} style={styles.attributeContainer}>
          <View style={styles.attributeHeader}>
            <Ionicons
              name={attribute.icon}
              size={16}
              color={COLORS.vegasGold}
            />
            <Text style={styles.attributeName}>{attribute.name}</Text>
          </View>
          <Text style={styles.attributeDescription}>
            {attribute.description}
          </Text>
          {renderStarRating(
            attributeRatings[key] || 0,
            rating => handleAttributeRating(key, rating),
            20,
          )}
        </View>
      ))}

      {/* Compliments */}
      <Text style={styles.sectionTitle}>What did you like?</Text>
      <View style={styles.tagsContainer}>
        {predefinedCompliments.map(compliment => (
          <TouchableOpacity
            key={compliment}
            style={[
              styles.tag,
              compliments.includes(compliment) && styles.selectedTag,
            ]}
            onPress={() => toggleCompliment(compliment)}>
            <Text
              style={[
                styles.tagText,
                compliments.includes(compliment) && styles.selectedTagText,
              ]}>
              {compliment}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Improvements */}
      <Text style={styles.sectionTitle}>What could be improved?</Text>
      <View style={styles.tagsContainer}>
        {predefinedImprovements.map(improvement => (
          <TouchableOpacity
            key={improvement}
            style={[
              styles.tag,
              improvements.includes(improvement) && styles.selectedTag,
            ]}
            onPress={() => toggleImprovement(improvement)}>
            <Text
              style={[
                styles.tagText,
                improvements.includes(improvement) && styles.selectedTagText,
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
        placeholder="Share your experience..."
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
        disabled={submitting}>
        {submitting ? (
          <ActivityIndicator size="small" color={COLORS.darkBg} />
        ) : (
          <Text style={styles.submitButtonText}>Submit Rating</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );

  if (!canRate) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Rate Your Service</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          {showThankYou
            ? renderThankYou()
            : currentStep === 'basic'
            ? renderBasicRating()
            : renderDetailedRating()}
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
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textPrimary,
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
});

export default GuestRatingComponent;
