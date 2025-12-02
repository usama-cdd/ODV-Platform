// Migrated from Firebase to pure Supabase
/**
 * Instant Payout Service
 * Handles voice-commanded instant payouts through Dwolla
 * Permission-gated for admin/architect roles only
 */

import supabaseService from '../supabase/SupabaseService';
import Config from 'react-native-config';
import logger from '../../utils/logger/LoggerService.js';
import WeekCalculationService from '../WeekCalculationService';

class InstantPayoutService {
  constructor() {
    // Use Config for production APK compatibility
    this.dwollaEndpoint =
      Config.REACT_APP_DWOLLA_API || 'https://api-sandbox.dwolla.com';
    this.payoutQueue = new Map();
  }

  /**
   * Execute instant payout command
   * Called from voice command with confirmation
   */
  async executeInstantPayout(payoutData) {
    try {
      const {recipient, amount, reason, requesterId} = payoutData;

      logger.debug('💰 Executing instant payout:', {
        recipient,
        amount,
        reason,
        requesterId,
      });

      // 1. Verify requester permissions one more time
      const requesterData = await supabaseService.getById('users', requesterId);
      if (!['admin', 'architect'].includes(requesterData.role)) {
        throw new Error(
          'Unauthorized: Instant payouts require admin permissions',
        );
      }

      // 2. Find recipient in system
      const recipientInfo = await this.findRecipient(recipient);
      if (!recipientInfo) {
        throw new Error(`Recipient "${recipient}" not found in system`);
      }

      // 3. Verify recipient has bank account
      if (!recipientInfo.bankAccountConnected) {
        throw new Error(`${recipient} does not have a connected bank account`);
      }

      // 4. Create instant payout record
      const payoutRecord = {
        type: 'instant_payout',
        recipientId: recipientInfo.id,
        recipientEmail: recipientInfo.email,
        recipientName: recipientInfo.name,
        amount: parseFloat(amount),
        reason: reason || 'instant_payout',
        status: 'pending',
        requesterId,
        requesterName: requesterData.displayName,
        createdAt: new Date().toISOString(),
        voiceCommand: true,

        // Assignment details (for bonus/instant payouts)
        assignmentType: 'bonus',
        clientName: 'Open Door Valet',
        serviceDate: new Date(),

        // Dwolla fields
        dwollaCustomerId: recipientInfo.dwollaCustomerId,
        dwollaFundingSourceId: recipientInfo.dwollaFundingSourceId,
      };

      // 5. Save payout record
      const payoutRecord_created = await supabaseService.create(
        'payouts',
        payoutRecord,
      );
      const payoutId = payoutRecord_created.id;

      // 6. Trigger Dwolla transfer
      const transferResult = await this.triggerDwollaTransfer({
        payoutId: payoutId,
        ...payoutRecord,
      });

      // 7. Update payout with transfer details
      await supabaseService.update('payouts', payoutId, {
        dwollaTransferId: transferResult.transferId,
        status: 'processing',
        processingStartedAt: new Date().toISOString(),
      });

      // 8. Create notification for recipient
      await this.notifyRecipient(recipientInfo, amount, reason);

      // 9. Log audit trail
      await this.logAuditTrail({
        action: 'instant_payout_executed',
        payoutId: payoutRef.id,
        amount,
        recipient: recipientInfo.name,
        requesterId,
        timestamp: new Date(),
      });

      return {
        success: true,
        payoutId: payoutId,
        transferId: transferResult.transferId,
        message: `Instant payout of $${amount} to ${recipientInfo.name} initiated successfully`,
        estimatedCompletion: '1-2 business days',
      };
    } catch (error) {
      logger.error('❌ Instant payout failed:', error);

      // Log failed attempt
      await this.logAuditTrail({
        action: 'instant_payout_failed',
        error: error.message,
        requesterId: payoutData.requesterId,
        timestamp: new Date(),
      });

      throw error;
    }
  }

  /**
   * Find recipient by name or email
   */
  async findRecipient(identifier) {
    try {
      // Try exact email match first
      const emailMatches = await supabaseService.query('valets', {
        filters: {email: identifier.toLowerCase()},
        limit: 1,
      });

      if (emailMatches && emailMatches.length > 0) {
        return emailMatches[0];
      }

      // Try name match (case insensitive)
      const allValets = await supabaseService.query('valets', {});

      // Manual case-insensitive search
      const matches = allValets.filter(valet => {
        const fullName = `${valet.firstName || ''} ${valet.lastName || ''}`.toLowerCase();
        const searchName = identifier.toLowerCase();

        return (
          fullName.includes(searchName) ||
          valet.firstName?.toLowerCase() === searchName ||
          valet.displayName?.toLowerCase().includes(searchName)
        );
      });

      if (matches.length === 1) {
        return matches[0];
      } else if (matches.length > 1) {
        // Ambiguous - need clarification
        throw new Error(
          `Multiple matches found for "${identifier}". Please be more specific.`,
        );
      }

      return null;
    } catch (error) {
      logger.error('Error finding recipient:', error);
      throw error;
    }
  }

  /**
   * Trigger Dwolla transfer
   */
  async triggerDwollaTransfer(payoutData) {
    try {
      // In production, this would make actual Dwolla API call
      // For now, simulate the transfer

      // Use Config for production APK compatibility
      if (Config.REACT_APP_DWOLLA_MOCK === 'true') {
        // Mock transfer for development
        const mockTransferId = `dwolla_instant_${Date.now()}`;

        logger.debug('🏦 Mock Dwolla transfer created:', mockTransferId);

        // Simulate webhook callback after delay
        setTimeout(() => {
          this.simulateTransferComplete(payoutData.payoutId, mockTransferId);
        }, 5000);

        return {
          transferId: mockTransferId,
          status: 'pending',
          created: new Date().toISOString(),
        };
      }

      // Production Dwolla API call would go here
      throw new Error(
        'Production Dwolla instant transfers not yet implemented',

    } catch (error) {
      logger.error('Dwolla transfer error:', error);
      throw error;
    }
  }

  /**
   * Notify recipient of instant payout
   */
  async notifyRecipient(recipient, amount, reason) {
    try {
      // Create in-app notification
      await supabaseService.create('notifications', {
        userId: recipient.id,
        type: 'instant_payout',
        title: '💰 Instant Payout Received!',
        message: `You've received an instant payout of $${amount}${
          reason ? ` for ${reason}` : ''
        }. Funds will be in your account within 1-2 business days.`,
        read: false,
        createdAt: new Date().toISOString(),
      });

      // TODO: Send push notification if enabled
      // TODO: Send email notification

      return true;
    } catch (error) {
      logger.error('Failed to notify recipient:', error);
      // Don't throw - notification failure shouldn't stop payout
    }
  }

  /**
   * Log audit trail for compliance
   */
  async logAuditTrail(auditData) {
    try {
      await supabaseService.create('audit_logs', {
        ...auditData,
        category: 'financial',
        source: 'voice_command',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Failed to log audit trail:', error);
    }
  }

  /**
   * Simulate transfer completion for development
   */
  async simulateTransferComplete(payoutId, transferId) {
    try {
      await supabaseService.update('payouts', payoutId, {
        status: 'completed',
        completedAt: new Date().toISOString(),
        dwollaTransferId: transferId,
      });

      logger.debug('✅ Mock transfer completed:', transferId);
    } catch (error) {
      logger.error('Failed to update transfer status:', error);
    }
  }

  /**
   * Create bonus assignment (alternative to direct payout)
   */
  async createBonusAssignment(bonusData) {
    try {
      const {recipient, amount, reason, requesterId} = bonusData;

      // Find recipient
      const recipientInfo = await this.findRecipient(recipient);
      if (!recipientInfo) {
        throw new Error(`Recipient "${recipient}" not found`);
      }

      // Create bonus assignment
      const assignment = {
        type: 'bonus',
        valetId: recipientInfo.id,
        valetEmail: recipientInfo.email,
        clientId: 'odv_internal',
        clientName: 'Open Door Valet',

        // Bonus details
        serviceName: reason || 'Performance Bonus',
        serviceDate: new Date(),

        // Financial
        rate: amount,
        gratuity: 0,
        totalEarnings: amount,

        // Status
        status: 'completed',
        autoApproved: true,
        approvedBy: requesterId,

        // Metadata
        createdAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        source: 'voice_command',
        voiceCommandBonus: true,
      };

      const assignmentCreated = await supabaseService.create(
        'assignments',
        assignment,
      );

      // Create service week if needed
      await this.ensureServiceWeek(assignment);

      return {
        success: true,
        assignmentId: assignmentCreated.id,
        message: `Bonus assignment of $${amount} created for ${recipientInfo.name}`,
      };
    } catch (error) {
      logger.error('Failed to create bonus assignment:', error);
      throw error;
    }
  }

  /**
   * Ensure service week exists for bonus
   */
  async ensureServiceWeek(assignment) {
    try {
      const weekStart = WeekCalculationService.getWeekStart(assignment.serviceDate);
      const weekId = WeekCalculationService.generateWeekId(assignment.clientId, assignment.serviceDate);

      const existingWeek = await supabaseService.getById('serviceWeeks', weekId);

      if (!existingWeek) {
        // Create new service week for bonus
        await supabaseService.upsert('serviceWeeks', weekId, {
          clientId: assignment.clientId,
          clientName: assignment.clientName,
          weekStarting: weekStart,
          assignments: [assignment],
          totalAssignments: 1,
          totalEarnings: assignment.totalEarnings,
          createdAt: new Date().toISOString(),
        });
      } else {
        // Add to existing week
        const updatedAssignments = [...(existingWeek.assignments || []), assignment];
        await supabaseService.update('serviceWeeks', weekId, {
          assignments: updatedAssignments,
          totalAssignments: (existingWeek.totalAssignments || 0) + 1,
          totalEarnings: (existingWeek.totalEarnings || 0) + assignment.totalEarnings,
        });
      }
    } catch (error) {
      logger.error('Failed to ensure service week:', error);
    }
  }
  // NOTE: getWeekStart() method removed - now using WeekCalculationService.getWeekStart()
}

export default new InstantPayoutService();
