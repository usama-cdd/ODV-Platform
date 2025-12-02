/**
 * Wisdom Capture Service
 * Processes master wisdom recordings and distributes them across the valet network
 * Part of Voice Intelligence Command Center Phase 3
 */

import { supabase } from '../../utils/supabase';
import UnifiedAuthService from '../UnifiedAuthService';
import logger from '../../utils/logger/LoggerService.js';

class WisdomCaptureService {
  constructor() {
    this.wisdomCategories = {
      tip: {
        name: 'Tip',
        description: 'Practical advice for daily operations',
        icon: '💡',
        goldThreshold: 0.7,
      },
      technique: {
        name: 'Technique',
        description: 'Specific methods and approaches',
        icon: '🎯',
        goldThreshold: 0.8,
      },
      philosophy: {
        name: 'Philosophy',
        description: 'Core principles and mindset',
        icon: '🧠',
        goldThreshold: 0.9,
      },
      story: {
        name: 'Story',
        description: 'Experiential learning and examples',
        icon: '📖',
        goldThreshold: 0.6,
      },
    };
  }

  /**
   * Process a wisdom recording and categorize it
   */
  async processWisdomRecording(recordingData) {
    try {
      logger.debug('🧠 Processing wisdom recording...');

      const currentUser = UnifiedAuthService.getCurrentUser();
      if (!currentUser?.firebaseUser) {
        throw new Error('User not authenticated');
      }

      // Extract transcription (in real implementation, this would be speech-to-text)
      const transcription =
        recordingData.transcription ||
        (await this.simulateTranscription(recordingData));

      // Analyze and categorize the wisdom
      const analysis = await this.analyzeWisdom(transcription);

      // Determine if this qualifies for Gold Status
      const goldStatus = this.determineGoldStatus(analysis, transcription);

      // Create wisdom entry (using snake_case for Supabase)
      const wisdomEntry = {
        id: `wisdom_${Date.now()}`,
        audio_transcript: transcription,
        category: analysis.category,
        master_level: true, // All wisdom from master is master level
        gold_status: goldStatus,
        confidence: analysis.confidence,
        keywords: analysis.keywords,
        created_by: currentUser.firebaseUser.uid,
        created_by_name: currentUser.displayName || 'Master Valet',
        created_at: new Date().toISOString(),
        platform: 'gseat-pro',
        // Distribution settings
        display_as_random_tip: true,
        view_count: 0,
        engagement_score: 0,
        added_to_lessons: false,
        distribution_status: 'active',
      };

      // Save to Supabase
      await this.saveWisdomToSupabase(wisdomEntry);

      // Trigger distribution if Gold Status
      if (goldStatus) {
        await this.triggerGoldDistribution(wisdomEntry);
      }

      // Log the wisdom capture
      logger.debug('✨ Wisdom captured and categorized:', {
        category: analysis.category,
        goldStatus: goldStatus,
        length: transcription.length,
      });

      return {
        success: true,
        transcription: transcription,
        category: analysis.category,
        goldStatus: goldStatus,
        confidence: analysis.confidence,
        wisdomId: wisdomEntry.id,
        message: `Wisdom captured as ${analysis.category}${
          goldStatus ? ' with Gold Status' : ''
        }`,
      };
    } catch (error) {
      logger.error('❌ Error processing wisdom:', error);
      return {
        success: false,
        message: 'Failed to process wisdom recording',
        error: error.message,
      };
    }
  }

  /**
   * Analyze wisdom content and determine category
   */
  async analyzeWisdom(transcription) {
    try {
      const text = transcription.toLowerCase();
      const words = text.split(/\s+/);

      // Keyword analysis for categorization
      const categoryScores = {
        tip: 0,
        technique: 0,
        philosophy: 0,
        story: 0,
      };

      // Tip indicators
      const tipKeywords = [
        'tip',
        'advice',
        'remember',
        'always',
        'never',
        'should',
        'important',
        'key',
      ];
      categoryScores.tip = this.calculateKeywordScore(words, tipKeywords);

      // Technique indicators
      const techniqueKeywords = [
        'how',
        'method',
        'approach',
        'technique',
        'process',
        'system',
        'step',
      ];
      categoryScores.technique = this.calculateKeywordScore(
        words,
        techniqueKeywords,
      );

      // Philosophy indicators
      const philosophyKeywords = [
        'believe',
        'principle',
        'value',
        'mindset',
        'attitude',
        'culture',
        'why',
      ];
      categoryScores.philosophy = this.calculateKeywordScore(
        words,
        philosophyKeywords,
      );

      // Story indicators
      const storyKeywords = [
        'story',
        'remember',
        'time',
        'once',
        'example',
        'happened',
        'experience',
      ];
      categoryScores.story = this.calculateKeywordScore(words, storyKeywords);

      // Determine primary category
      const primaryCategory = Object.keys(categoryScores).reduce((a, b) =>
        categoryScores[a] > categoryScores[b] ? a : b,
      );

      // Calculate confidence based on score difference
      const topScore = categoryScores[primaryCategory];
      const secondHighest = Math.max(
        ...Object.values(categoryScores).filter(score => score !== topScore),
      );
      const confidence =
        topScore > 0
          ? Math.min((topScore - secondHighest) / topScore + 0.5, 1.0)
          : 0.5;

      // Extract keywords
      const keywords = this.extractKeywords(transcription);

      return {
        category: primaryCategory,
        confidence: confidence,
        categoryScores: categoryScores,
        keywords: keywords,
      };
    } catch (error) {
      logger.error('❌ Error analyzing wisdom:', error);
      return {
        category: 'tip',
        confidence: 0.5,
        categoryScores: {},
        keywords: [],
      };
    }
  }

  /**
   * Calculate keyword score for a category
   */
  calculateKeywordScore(words, keywords) {
    return (
      keywords.reduce((score, keyword) => {
        const matches = words.filter(word => word.includes(keyword)).length;
        return score + matches;
      }, 0) / words.length
    );
  }

  /**
   * Extract important keywords from transcription
   */
  extractKeywords(transcription) {
    const words = transcription.toLowerCase().split(/\s+/);
    const stopWords = [
      'the',
      'and',
      'or',
      'but',
      'in',
      'on',
      'at',
      'to',
      'for',
      'of',
      'with',
      'by',
      'is',
      'are',
      'was',
      'were',
      'will',
      'would',
      'could',
      'should',
      'you',
      'i',
      'we',
      'they',
      'he',
      'she',
      'it',
      'this',
      'that',
      'these',
      'those',
    ];

    const filteredWords = words.filter(
      word => word.length > 3 && !stopWords.includes(word),
    );

    // Get most frequent words
    const wordCount = {};
    filteredWords.forEach(word => {
      wordCount[word] = (wordCount[word] || 0) + 1;
    });

    return Object.entries(wordCount)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([word]) => word);
  }

  /**
   * Determine if wisdom qualifies for Gold Status
   */
  determineGoldStatus(analysis, transcription) {
    const category = this.wisdomCategories[analysis.category];
    const goldThreshold = category.goldThreshold;

    // Factors for Gold Status
    const factors = {
      confidence: analysis.confidence,
      length: Math.min(transcription.length / 200, 1), // Longer content scores higher
      keywordDensity:
        analysis.keywords.length / transcription.split(/\s+/).length,
      masterLevel: 1.0, // Always 1.0 for master wisdom
    };

    // Calculate composite score
    const goldScore =
      factors.confidence * 0.3 +
      factors.length * 0.2 +
      factors.keywordDensity * 0.2 +
      factors.masterLevel * 0.3;

    const qualifiesForGold = goldScore >= goldThreshold;

    logger.debug('🏆 Gold Status Analysis:', {
      category: analysis.category,
      goldScore: goldScore.toFixed(2),
      threshold: goldThreshold,
      qualifies: qualifiesForGold,
      factors: factors,
    });

    return qualifiesForGold;
  }

  /**
   * Save wisdom to Supabase
   */
  async saveWisdomToSupabase(wisdomEntry) {
    try {
      const { data, error } = await supabase
        .from('valet_wisdom')
        .upsert(wisdomEntry, { onConflict: 'id' });

      if (error) {
        throw error;
      }

      logger.debug('✅ Wisdom saved to Supabase:', wisdomEntry.id);
      return data;
    } catch (error) {
      logger.error('❌ Error saving wisdom to Supabase:', error);
      throw error;
    }
  }

  /**
   * Trigger Gold Status distribution
   */
  async triggerGoldDistribution(wisdomEntry) {
    try {
      // Create distribution record
      const distributionRecord = {
        wisdomId: wisdomEntry.id,
        distributionType: 'gold_status',
        targetAudience: 'all_valets',
        priority: 'high',
        guaranteedExposure: true,
        distributionStarted: new Date().toISOString(),
        status: 'active',
      };

      const { error } = await supabase
        .from('wisdom_distributions')
        .insert(distributionRecord);

      if (error) {
        throw error;
      }

      logger.debug(
        '🌟 Gold Status distribution triggered for:',
        wisdomEntry.id,
      );
    } catch (error) {
      logger.error('❌ Error triggering gold distribution:', error);
    }
  }

  /**
   * Simulate transcription for development
   */
  async simulateTranscription(recordingData) {
    // In real implementation, this would call speech-to-text API
    const sampleWisdom = [
      "The key to great valet service is anticipation. Always watch the guest's body language and be ready to move before they even ask. A great valet is invisible until needed, then appears like magic.",
      "Never rush when handling a guest's vehicle. Take your time with the inspection, note any existing damage, and always use the protective covers. The extra 30 seconds you spend protecting their car will save hours of headaches later.",
      "Remember that every guest interaction is an opportunity to exceed expectations. A simple 'good evening' with genuine eye contact can transform someone's entire night. We're not just parking cars - we're creating experiences.",
      "The most important technique I've learned is the '3-point check': Check the vehicle exterior, check the interior for valuables, and check with the guest if they need anything else. This simple process prevents 90% of potential issues.",
      "Here's a story that changed how I approach difficult guests: I once had a guest who was extremely upset about a small scratch on their car. Instead of getting defensive, I listened, acknowledged their concern, and personally handled the repair process. They became one of our most loyal customers and now requests me specifically.",
    ];

    // Simulate processing delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    return sampleWisdom[Math.floor(Math.random() * sampleWisdom.length)];
  }

  /**
   * Get wisdom for random tip display
   */
  async getRandomWisdomTip() {
    try {
      const { data, error } = await supabase
        .from('valet_wisdom')
        .select('*')
        .eq('display_as_random_tip', true)
        .eq('distribution_status', 'active')
        .limit(10);

      if (error) {
        throw error;
      }

      if (!data || data.length === 0) {
        return null;
      }

      const wisdomItems = data;

      if (wisdomItems.length === 0) {
        logger.debug('⚠️ No valid wisdom items found');
        return null;
      }

      // Prioritize Gold Status items
      const goldItems = wisdomItems.filter(item => item.gold_status);
      const regularItems = wisdomItems.filter(item => !item.gold_status);

      // 70% chance to show Gold Status if available
      const showGold = goldItems.length > 0 && Math.random() < 0.7;
      const selectedItem = showGold
        ? goldItems[Math.floor(Math.random() * goldItems.length)]
        : regularItems.length > 0 
          ? regularItems[Math.floor(Math.random() * regularItems.length)]
          : null;

      // Increment view count
      if (selectedItem) {
        await this.incrementWisdomViewCount(selectedItem.id);
      }

      return selectedItem;
    } catch (error) {
      console.log('error: ', error);
      // logger.error('❌ Error getting random wisdom tip:', error);
      return null;
    }
  }

  /**
   * Increment wisdom view count
   */
  async incrementWisdomViewCount(wisdomId) {
    try {
      // First get the current count
      const { data: currentData, error: fetchError } = await supabase
        .from('valet_wisdom')
        .select('view_count')
        .eq('id', wisdomId)
        .single();

      if (fetchError) {
        throw fetchError;
      }

      const currentCount = currentData?.view_count || 0;

      // Update with incremented count
      const { error: updateError } = await supabase
        .from('valet_wisdom')
        .update({
          view_count: currentCount + 1,
          last_shown: new Date().toISOString(),
        })
        .eq('id', wisdomId);

      if (updateError) {
        throw updateError;
      }
    } catch (error) {
      logger.error('❌ Error incrementing wisdom view count:', error);
    }
  }
}

export default new WisdomCaptureService();
