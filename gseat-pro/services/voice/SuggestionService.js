/**
 * SuggestionService
 * Manages user suggestions and feature requests from voice commands
 * Tracks implementation status and awards recognition (Architect badge)
 */

import { supabase } from '../../utils/supabase';
import { auth } from '../auth/authAdapter';
import XpService from '../XpService';
import logger from '../../utils/logger/LoggerService';

class SuggestionService {
  /**
   * Create a new suggestion
   */
  async createSuggestion({
    userId,
    transcription,
    classification,
    category,
    confidence,
    reasoning,
    context,
  }) {
    try {
      // Get current authenticated user (for auth.users reference)
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('User not authenticated');
      }

      // Look up valet profile ID from auth_id
      const { data: valetData, error: valetError } = await supabase
        .from('valets')
        .select('id')
        .eq('auth_id', currentUser.uid)
        .single();

      if (valetError) {
        logger.warn('⚠️ Could not find valet profile, inserting without valet_id');
      }

      const { data, error } = await supabase
        .from('voice_suggestions')
        .insert({
          user_id: currentUser.uid,  // Auth user ID (references auth.users)
          valet_id: valetData?.id || null,  // Valet profile ID (references valets table)
          transcription,
          classification,
          category,
          confidence,
          reasoning,
          context,
          status: 'pending',
          created_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      logger.debug('💡 Suggestion created:', data.id);

      return data;
    } catch (error) {
      logger.error('❌ Error creating suggestion:', error);
      throw error;
    }
  }

  /**
   * Get all suggestions (for admin review)
   */
  async getAllSuggestions({ status = null, limit = 50, offset = 0 } = {}) {
    try {
      let query = supabase
        .from('voice_suggestions')
        .select(`
          *,
          user:valets!voice_suggestions_user_id_fkey(id, name, email),
          votes:suggestion_votes(count)
        `)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq('status', status);
      }

      const { data, error } = await query;

      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('❌ Error fetching suggestions:', error);
      throw error;
    }
  }

  /**
   * Get suggestions by user (for architect badge tracking)
   */
  async getUserSuggestions(userId) {
    try {
      const { data, error } = await supabase
        .from('voice_suggestions')
        .select(`
          *,
          votes:suggestion_votes(count)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Calculate stats
      const stats = {
        total: data.length,
        pending: data.filter(s => s.status === 'pending').length,
        approved: data.filter(s => s.status === 'approved').length,
        implemented: data.filter(s => s.status === 'implemented').length,
        rejected: data.filter(s => s.status === 'rejected').length,
        implementedIdeas: data.filter(s => s.status === 'implemented'),
      };

      return { suggestions: data, stats };
    } catch (error) {
      logger.error('❌ Error fetching user suggestions:', error);
      throw error;
    }
  }

  /**
   * Update suggestion status (admin action)
   */
  async updateSuggestionStatus(suggestionId, status, reviewNotes = null) {
    try {
      const { data, error } = await supabase
        .from('voice_suggestions')
        .update({
          status,
          review_notes: reviewNotes,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', suggestionId)
        .select()
        .single();

      if (error) throw error;

      // If implemented, award recognition to the user
      if (status === 'implemented') {
        await this._awardArchitectRecognition(data);
      }

      logger.debug(`✅ Suggestion ${suggestionId} status updated to:`, status);

      return data;
    } catch (error) {
      logger.error('❌ Error updating suggestion status:', error);
      throw error;
    }
  }

  /**
   * Vote on a suggestion (community voting)
   */
  async voteOnSuggestion(suggestionId, vote) {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('User not authenticated');
      }

      const { data, error } = await supabase
        .from('suggestion_votes')
        .upsert(
          {
            suggestion_id: suggestionId,
            user_id: currentUser.uid,
            vote, // 'up' or 'down'
            created_at: new Date().toISOString(),
          },
          { onConflict: 'suggestion_id,user_id' }
        )
        .select()
        .single();

      if (error) throw error;

      logger.debug(`🗳️ Vote recorded for suggestion ${suggestionId}:`, vote);

      return data;
    } catch (error) {
      logger.error('❌ Error voting on suggestion:', error);
      throw error;
    }
  }

  /**
   * Get voting stats for a suggestion
   */
  async getSuggestionVotes(suggestionId) {
    try {
      const { data, error } = await supabase
        .from('suggestion_votes')
        .select('vote')
        .eq('suggestion_id', suggestionId);

      if (error) throw error;

      const upvotes = data.filter(v => v.vote === 'up').length;
      const downvotes = data.filter(v => v.vote === 'down').length;

      return {
        upvotes,
        downvotes,
        score: upvotes - downvotes,
        total: data.length,
      };
    } catch (error) {
      logger.error('❌ Error fetching suggestion votes:', error);
      throw error;
    }
  }

  /**
   * Award recognition when suggestion is implemented
   */
  async _awardArchitectRecognition(suggestion) {
    try {
      // Award XP for implemented suggestion
      await XpService.awardXP(
        suggestion.user_id,
        100, // 100 XP for implemented suggestion
        'suggestion_implemented',
        {
          suggestionId: suggestion.id,
          transcription: suggestion.transcription,
        }
      );

      // Check if user qualifies for Architect badge
      const { suggestions, stats } = await this.getUserSuggestions(
        suggestion.user_id
      );

      // Architect badge criteria:
      // - 3+ implemented suggestions
      // - OR 1 highly-voted suggestion (10+ upvotes)
      const qualifiesForBadge =
        stats.implemented >= 3 ||
        (await this._hasHighlyVotedSuggestion(suggestion.user_id));

      if (qualifiesForBadge) {
        await this._awardArchitectBadge(suggestion.user_id);
      }

      // Create recognition record
      const { error } = await supabase.from('architect_recognitions').insert({
        user_id: suggestion.user_id,
        suggestion_id: suggestion.id,
        recognition_type: 'suggestion_implemented',
        xp_awarded: 100,
        created_at: new Date().toISOString(),
      });

      if (error) throw error;

      logger.debug('🏆 Architect recognition awarded for suggestion:', suggestion.id);
    } catch (error) {
      logger.error('❌ Error awarding architect recognition:', error);
    }
  }

  /**
   * Check if user has a highly-voted suggestion
   */
  async _hasHighlyVotedSuggestion(userId) {
    try {
      const { suggestions } = await this.getUserSuggestions(userId);

      for (const suggestion of suggestions) {
        const votes = await this.getSuggestionVotes(suggestion.id);
        if (votes.upvotes >= 10) {
          return true;
        }
      }

      return false;
    } catch (error) {
      logger.error('Error checking highly-voted suggestions:', error);
      return false;
    }
  }

  /**
   * Award Architect badge
   */
  async _awardArchitectBadge(userId) {
    try {
      // Check if badge already exists
      const { data: existing } = await supabase
        .from('badge_assignments')
        .select('id')
        .eq('valet_id', userId)
        .eq('badge_type', 'architect')
        .eq('is_active', true)
        .single();

      if (existing) {
        logger.debug('User already has Architect badge');
        return;
      }

      // Award badge
      const { error } = await supabase.from('badge_assignments').insert({
        valet_id: userId,
        badge_type: 'architect',
        assigned_at: new Date().toISOString(),
        is_active: true,
        assignment_context: {
          description: 'Platform Architect - Contributed ideas that shaped the platform',
          awarded_via: 'voice_suggestion',
          image_url: '/badges/architect.png'
        }
      });

      if (error) throw error;

      logger.debug('🏆 ARCHITECT BADGE AWARDED to user:', userId);

      // Award bonus XP for earning the badge
      await XpService.awardXP(userId, 500, 'architect_badge_earned', {
        badgeName: 'Architect',
      });
    } catch (error) {
      logger.error('❌ Error awarding Architect badge:', error);
    }
  }

  /**
   * Get suggestion leaderboard (top contributors)
   */
  async getLeaderboard(limit = 10) {
    try {
      const { data, error } = await supabase.rpc('get_suggestion_leaderboard', {
        limit_count: limit,
      });

      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('❌ Error fetching leaderboard:', error);
      return [];
    }
  }
}

// Export singleton instance
const suggestionService = new SuggestionService();
export default suggestionService;
