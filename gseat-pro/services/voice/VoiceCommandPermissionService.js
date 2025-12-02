// /gseat-pro/services/voice/VoiceCommandPermissionService.js
// Badge-based permission system for Voice AI commands

import logger from '../../utils/logger/LoggerService.js';
import BadgeAuthService from '../../src/services/BadgeAuthService.js';

/**
 * Voice Command Permission Tiers
 * Based on badge authorization levels
 */

// Tier 1: BASIC - All active valets
const BASIC_COMMANDS = [
  // Navigation
  'navigate_home',
  'navigate_tickets',
  'navigate_wallet',
  'navigate_assignments',

  // Schedule & assignments
  'check_schedule',
  'view_my_assignments',
  'view_assignment_details',

  // Location & emergency
  'check_location',
  'emergency_alert',
  'call_support',

  // Personal info
  'check_my_stats',
  'view_my_xp',
  'view_my_badges',
];

// Tier 2: OPERATIONS - Finance or Invoice badges
const OPERATIONS_COMMANDS = [
  ...BASIC_COMMANDS,

  // Financial viewing
  'view_my_payouts',
  'check_earnings',
  'view_my_invoices',

  // Cashout
  'request_cashout',
  'check_payout_status',

  // Service tracking
  'view_service_weeks',
  'track_my_hours',
];

// Tier 3: COUNCIL - Council badge (full access)
const COUNCIL_COMMANDS = [
  ...OPERATIONS_COMMANDS,

  // Invoice management
  'create_invoice',
  'send_invoice',
  'view_all_invoices',
  'edit_invoice',

  // Payout processing
  'process_payouts',
  'approve_payout',
  'view_all_payouts',

  // Contract & finance
  'view_contracts',
  'edit_contract',
  'financial_reports',
  'view_client_financials',

  // Assignment management
  'approve_assignment',
  'edit_service_weeks',
  'manage_rosters',

  // System admin
  'view_system_stats',
  'manage_users',
];

class VoiceCommandPermissionService {
  /**
   * Check if user has permission to execute a voice command
   * @param {string} valetId - User's valet ID
   * @param {string} commandIntent - The command intent to check
   * @param {Object} options - Additional options (clientId, etc.)
   * @returns {Promise<{allowed: boolean, tier: string, reason?: string}>}
   */
  static async canExecuteCommand(valetId, commandIntent, options = {}) {
    try {
      // FAST PATH: Basic commands are always allowed for authenticated users
      if (BASIC_COMMANDS.includes(commandIntent)) {
        logger.debug(`✅ Basic command "${commandIntent}" allowed (fast path)`);
        return {
          allowed: true,
          tier: 'basic',
        };
      }

      // Get user's permission tier
      const tier = await this.getUserTier(valetId);

      // Get allowed commands for this tier
      const allowedCommands = this.getCommandsForTier(tier);

      // Check if command is in allowed list
      const isAllowed = allowedCommands.includes(commandIntent);

      if (!isAllowed) {
        logger.warn(`🚫 Command "${commandIntent}" denied for tier ${tier}`, {
          valetId,
          tier,
          commandIntent,
        });

        return {
          allowed: false,
          tier,
          reason: this.getPermissionDeniedMessage(tier, commandIntent),
        };
      }

      // For finance/invoice commands, check specific action permissions
      if (this.isFinanceCommand(commandIntent)) {
        const action = this.mapCommandToAction(commandIntent);
        const canPerform = await BadgeAuthService.canPerformAction(
          valetId,
          action,
          options
        );

        if (!canPerform) {
          return {
            allowed: false,
            tier,
            reason: `You don't have ${action} permission for this client.`,
          };
        }
      }

      logger.debug(`✅ Command "${commandIntent}" allowed for tier ${tier}`, {
        valetId,
        tier,
      });

      return {
        allowed: true,
        tier,
      };
    } catch (error) {
      logger.error('Error checking command permission:', error);
      return {
        allowed: false,
        tier: 'unknown',
        reason: 'Error checking permissions. Please try again.',
      };
    }
  }

  /**
   * Get user's permission tier based on badges
   * @param {string} valetId
   * @returns {Promise<'basic'|'operations'|'council'>}
   */
  static async getUserTier(valetId) {
    // Check for council badge first
    const hasCouncil = await BadgeAuthService.canPerformAction(
      valetId,
      'view_contracts' // Council-only action
    );

    if (hasCouncil) {
      return 'council';
    }

    // Check for finance or invoice badges
    const hasFinance = await BadgeAuthService.canPerformAction(
      valetId,
      'view_financials'
    );

    if (hasFinance) {
      return 'operations';
    }

    // Default to basic tier
    return 'basic';
  }

  /**
   * Get commands available for a tier
   * @param {string} tier
   * @returns {Array<string>}
   */
  static getCommandsForTier(tier) {
    switch (tier) {
      case 'council':
        return COUNCIL_COMMANDS;
      case 'operations':
        return OPERATIONS_COMMANDS;
      case 'basic':
      default:
        return BASIC_COMMANDS;
    }
  }

  /**
   * Check if command is finance-related
   * @param {string} commandIntent
   * @returns {boolean}
   */
  static isFinanceCommand(commandIntent) {
    const financeCommands = [
      'create_invoice',
      'send_invoice',
      'view_all_invoices',
      'edit_invoice',
      'process_payouts',
      'approve_payout',
      'view_all_payouts',
      'financial_reports',
      'view_client_financials',
      'edit_service_weeks',
    ];

    return financeCommands.includes(commandIntent);
  }

  /**
   * Map voice command to BadgeAuthService action
   * @param {string} commandIntent
   * @returns {string}
   */
  static mapCommandToAction(commandIntent) {
    const commandActionMap = {
      'create_invoice': 'create_invoice',
      'send_invoice': 'send_invoice',
      'view_all_invoices': 'view_financials',
      'edit_invoice': 'create_invoice',
      'process_payouts': 'process_payouts',
      'approve_payout': 'process_payouts',
      'view_all_payouts': 'view_financials',
      'financial_reports': 'view_financials',
      'view_client_financials': 'view_financials',
      'edit_service_weeks': 'edit_service_weeks',
    };

    return commandActionMap[commandIntent] || 'view_financials';
  }

  /**
   * Get user-friendly permission denied message
   * @param {string} tier
   * @param {string} commandIntent
   * @returns {string}
   */
  static getPermissionDeniedMessage(tier, commandIntent) {
    if (tier === 'basic') {
      return "This command requires finance or council permissions. Contact your manager for access.";
    }

    if (tier === 'operations') {
      return "This command requires council-level permissions. Only council members can perform this action.";
    }

    return "You don't have permission to execute this command.";
  }

  /**
   * Get available commands for user (for help/discovery)
   * @param {string} valetId
   * @returns {Promise<Object>}
   */
  static async getAvailableCommands(valetId) {
    const tier = await this.getUserTier(valetId);
    const commands = this.getCommandsForTier(tier);

    return {
      tier,
      totalCommands: commands.length,
      categories: {
        navigation: commands.filter(c => c.startsWith('navigate_')),
        schedule: commands.filter(c => c.includes('schedule') || c.includes('assignment')),
        financial: commands.filter(c => this.isFinanceCommand(c)),
        personal: commands.filter(c => c.includes('my_') || c.includes('check_')),
        emergency: commands.filter(c => c.includes('emergency') || c.includes('alert')),
      },
    };
  }
}

export default VoiceCommandPermissionService;
