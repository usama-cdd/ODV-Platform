/**
 * CommandRegistry
 * Central registry of all available voice commands and their execution handlers
 *
 * This registry helps the system determine if a voice input is an executable
 * command or a suggestion for future development.
 */

import logger from '../../utils/logger/LoggerService';

class CommandRegistry {
  constructor() {
    this.commands = new Map();
    this._initializeCommands();
  }

  /**
   * Initialize all available commands
   */
  _initializeCommands() {
    // ===========================
    // TICKET MANAGEMENT COMMANDS
    // ===========================
    this.register({
      name: 'create_ticket',
      aliases: ['new ticket', 'create ticket', 'add ticket', 'take photo'],
      category: 'tickets',
      description: 'Create a new valet ticket',
      requiredParams: [],
      optionalParams: ['vehicle', 'color', 'plate'],
      screenRequired: ['TicketList', 'TicketMain'],
      handler: 'TicketService.createTicket',
      requiredBadges: [], // All valets can create tickets
      minLevel: 1,
    });

    this.register({
      name: 'park_vehicle',
      aliases: ['park', 'park car', 'parking location'],
      category: 'tickets',
      description: 'Mark vehicle as parked',
      requiredParams: ['ticketId'],
      optionalParams: ['location', 'section', 'row', 'space'],
      screenRequired: ['TicketList'],
      handler: 'TicketService.parkVehicle',
    });

    // Natural Language Ticket Queries
    this.register({
      name: 'find_vehicle_by_description',
      aliases: [
        'where is the', 'find the', 'locate the', 'show me the',
        'where is', 'find', 'locate', 'show me'
      ],
      category: 'tickets',
      description: 'Find vehicle by description (color, make, model)',
      requiredParams: ['description'],
      optionalParams: [],
      screenRequired: ['TicketList', 'TicketMain'],
      handler: 'VoiceTicketTools.findVehicleByDescription',
      examples: ['where is the blue Tesla', 'find the red Honda', 'locate BMW'],
      naturalLanguage: true
    });

    this.register({
      name: 'find_ticket_by_number',
      aliases: [
        'find ticket', 'show me ticket', 'ticket', 'lookup ticket',
        'get ticket', 'display ticket'
      ],
      category: 'tickets',
      description: 'Find ticket by number',
      requiredParams: ['ticketNumber'],
      optionalParams: [],
      screenRequired: ['TicketList', 'TicketMain'],
      handler: 'VoiceTicketTools.findTicketByNumber',
      examples: ['find ticket 47', 'show me ticket 58', 'ticket 23'],
      naturalLanguage: true
    });

    this.register({
      name: 'who_parked_vehicle',
      aliases: [
        'who parked', 'who parked the', 'parking info', 'parking details',
        'when was parked', 'who parked this'
      ],
      category: 'tickets',
      description: 'Get parking information for a vehicle',
      requiredParams: ['identifier'],
      optionalParams: [],
      screenRequired: ['TicketList', 'TicketMain'],
      handler: 'VoiceTicketTools.getParkingInfo',
      examples: ['who parked the BMW', 'who parked 58', 'parking info for ticket 47'],
      naturalLanguage: true
    });

    this.register({
      name: 'send_customer_message',
      aliases: [
        'tell', 'message', 'send to', 'notify', 'text', 'send message to'
      ],
      category: 'tickets',
      description: 'Send message to customer',
      requiredParams: ['ticketNumber', 'message'],
      optionalParams: ['messageType'],
      screenRequired: ['TicketList', 'TicketMain'],
      handler: 'VoiceTicketTools.sendCustomerMessage',
      examples: ['tell 47 they forgot their keys', 'message 58 car is ready', 'notify 23 about delay'],
      naturalLanguage: true
    });

    this.register({
      name: 'customer_arrived',
      aliases: [
        'customer is here', 'customer arrived', 'customer here',
        'they are here', 'pickup', 'customer pickup'
      ],
      category: 'tickets',
      description: 'Mark customer as arrived for pickup',
      requiredParams: ['ticketNumber'],
      optionalParams: [],
      screenRequired: ['TicketList', 'TicketMain'],
      handler: 'VoiceTicketTools.customerArrived',
      examples: ['customer 47 is here', 'customer arrived for 58', 'pickup for 23'],
      naturalLanguage: true
    });

    this.register({
      name: 'mark_ready',
      aliases: ['ready', 'vehicle ready', 'mark as ready'],
      category: 'tickets',
      description: 'Mark vehicle as ready for pickup',
      requiredParams: ['ticketId'],
      screenRequired: ['TicketList'],
      handler: 'TicketService.markReady',
    });

    this.register({
      name: 'request_vehicle',
      aliases: ['request', 'guest returning', 'vehicle request'],
      category: 'tickets',
      description: 'Mark guest as requesting their vehicle',
      requiredParams: ['ticketId'],
      screenRequired: ['TicketList'],
      handler: 'TicketService.requestVehicle',
    });

    this.register({
      name: 'deliver_vehicle',
      aliases: ['deliver', 'delivered', 'complete delivery'],
      category: 'tickets',
      description: 'Mark vehicle as delivered to guest',
      requiredParams: ['ticketId'],
      screenRequired: ['TicketList'],
      handler: 'TicketService.deliverVehicle',
    });

    // ===========================
    // ASSIGNMENT COMMANDS
    // ===========================
    this.register({
      name: 'check_in',
      aliases: ['check in', 'start shift', 'clock in'],
      category: 'assignments',
      description: 'Check in for an assignment',
      requiredParams: ['assignmentId'],
      screenRequired: ['CheckIn', 'HomeScreen'],
      handler: 'AssignmentService.checkIn',
    });

    this.register({
      name: 'check_out',
      aliases: ['check out', 'end shift', 'clock out'],
      category: 'assignments',
      description: 'Check out from an assignment',
      requiredParams: ['assignmentId'],
      screenRequired: ['CheckIn'],
      handler: 'AssignmentService.checkOut',
    });

    this.register({
      name: 'view_schedule',
      aliases: ['schedule', 'my schedule', 'when do i work', 'upcoming shifts'],
      category: 'assignments',
      description: 'View upcoming assignments',
      requiredParams: [],
      screenRequired: null, // Available everywhere
      handler: 'AssignmentService.getSchedule',
    });

    // ===========================
    // WALLET / FINANCIAL COMMANDS
    // ===========================
    this.register({
      name: 'check_balance',
      aliases: ['balance', 'my balance', 'how much', 'earnings'],
      category: 'wallet',
      description: 'Check current balance',
      requiredParams: [],
      screenRequired: null,
      handler: 'WalletService.getBalance',
    });

    this.register({
      name: 'view_payouts',
      aliases: ['payouts', 'payment history', 'my payouts'],
      category: 'wallet',
      description: 'View payout history',
      requiredParams: [],
      screenRequired: null,
      handler: 'WalletService.getPayouts',
    });

    this.register({
      name: 'request_1099',
      aliases: ['1099', 'tax form', 'w2', 'tax document'],
      category: 'wallet',
      description: 'Request 1099 tax form',
      requiredParams: [],
      screenRequired: null,
      handler: 'WalletService.request1099',
    });

    this.register({
      name: 'record_tip',
      aliases: ['tip', 'cash tip', 'record tip', 'got a tip'],
      category: 'wallet',
      description: 'Record a cash tip',
      requiredParams: ['amount'],
      optionalParams: ['ticketId', 'guestName'],
      screenRequired: null,
      handler: 'WalletService.recordTip',
    });

    // ===========================
    // NAVIGATION COMMANDS
    // ===========================
    this.register({
      name: 'navigate_home',
      aliases: ['home', 'go home', 'main screen'],
      category: 'navigation',
      description: 'Navigate to home screen',
      requiredParams: [],
      screenRequired: null,
      handler: 'navigation.navigate',
      handlerParams: { screen: 'HomeScreen' },
    });

    this.register({
      name: 'navigate_tickets',
      aliases: ['tickets', 'show tickets', 'ticket list'],
      category: 'navigation',
      description: 'Navigate to ticket list',
      requiredParams: [],
      screenRequired: null,
      handler: 'navigation.navigate',
      handlerParams: { screen: 'TicketList' },
    });

    this.register({
      name: 'navigate_wallet',
      aliases: ['wallet', 'show wallet', 'my money'],
      category: 'navigation',
      description: 'Navigate to wallet screen',
      requiredParams: [],
      screenRequired: null,
      handler: 'navigation.navigate',
      handlerParams: { screen: 'WalletHome' },
    });

    // ===========================
    // COMMUNICATION COMMANDS
    // ===========================
    this.register({
      name: 'emergency',
      aliases: ['emergency', 'help', '911', 'urgent'],
      category: 'communication',
      description: 'Trigger emergency protocol',
      requiredParams: [],
      screenRequired: null,
      handler: 'EmergencyService.trigger',
      requiredBadges: [], // Everyone can call emergency
      minLevel: 1,
      priority: 'critical', // Bypass all checks
    });

    this.register({
      name: 'call_supervisor',
      aliases: ['call supervisor', 'get supervisor', 'need help'],
      category: 'communication',
      description: 'Request supervisor assistance',
      requiredParams: [],
      optionalParams: ['reason'],
      screenRequired: null,
      handler: 'CommunicationService.callSupervisor',
    });

    // ===========================
    // KNOWLEDGE BASE COMMANDS
    // ===========================
    this.register({
      name: 'search_policy',
      aliases: ['policy', 'procedure', 'sop', 'how do i', 'what is the'],
      category: 'knowledge',
      description: 'Search company policies and procedures',
      requiredParams: ['query'],
      screenRequired: null,
      handler: 'KnowledgeService.search',
    });

    logger.debug(`📋 CommandRegistry initialized with ${this.commands.size} commands`);
  }

  /**
   * Register a new command
   */
  register(commandConfig) {
    this.commands.set(commandConfig.name, commandConfig);

    // Also register aliases
    if (commandConfig.aliases) {
      commandConfig.aliases.forEach(alias => {
        this.commands.set(alias.toLowerCase(), commandConfig);
      });
    }
  }

  /**
   * Find command by name or alias
   */
  findCommand(input) {
    const normalized = input.toLowerCase().trim();

    // Direct match
    if (this.commands.has(normalized)) {
      return this.commands.get(normalized);
    }

    // Fuzzy match - check if input contains any command phrase
    for (const [key, command] of this.commands.entries()) {
      if (normalized.includes(key)) {
        return command;
      }
    }

    return null;
  }

  /**
   * Check if input matches a registered command
   */
  isRegisteredCommand(input, currentScreen = null, userBadges = [], userLevel = 1) {
    const command = this.findCommand(input);

    if (!command) {
      return { isCommand: false, command: null };
    }

    // Check if screen requirement is met
    if (command.screenRequired && currentScreen) {
      if (Array.isArray(command.screenRequired)) {
        if (!command.screenRequired.includes(currentScreen)) {
          return {
            isCommand: false,
            command,
            reason: `Command "${command.name}" requires one of these screens: ${command.screenRequired.join(', ')}`,
          };
        }
      } else if (command.screenRequired !== currentScreen) {
        return {
          isCommand: false,
          command,
          reason: `Command "${command.name}" requires screen: ${command.screenRequired}`,
        };
      }
    }

    // **NEW: Check badge/permission requirements**
    if (command.priority === 'critical') {
      // Critical commands (emergency) bypass all checks
      return { isCommand: true, command };
    }

    // Check level requirement
    if (command.minLevel && userLevel < command.minLevel) {
      return {
        isCommand: false,
        command,
        reason: `Command "${command.name}" requires level ${command.minLevel} (you are level ${userLevel})`,
        insufficientLevel: true,
      };
    }

    // Check badge requirements
    // Badges in ODV are roster entries with permissions/positions, not named badges
    if (command.requiredBadges && command.requiredBadges.length > 0) {
      const hasRequiredBadge = command.requiredBadges.some(requiredBadge => {
        return userBadges.some(badge => {
          if (!badge.is_active) return false;

          // Check position in metadata (e.g., "Supervisor", "Lead")
          const position = badge.metadata?.position;
          if (position === requiredBadge) return true;

          // Check specific permissions in JSONB field
          const permissions = badge.permissions || {};

          // Map required badge to permission checks
          if (requiredBadge === 'Supervisor' && position === 'Supervisor') return true;
          if (requiredBadge === 'Admin' && (permissions.is_admin || permissions.role === 'kot_admin')) return true;
          if (requiredBadge === 'Lead' && position === 'Lead') return true;

          return false;
        });
      });

      if (!hasRequiredBadge) {
        return {
          isCommand: false,
          command,
          reason: `Command "${command.name}" requires position/role: ${command.requiredBadges.join(' or ')}`,
          missingBadges: command.requiredBadges,
        };
      }
    }

    return { isCommand: true, command };
  }

  /**
   * Get all commands for a category
   */
  getCommandsByCategory(category) {
    const commands = [];
    for (const command of this.commands.values()) {
      if (command.category === category && !command.aliases?.includes(command.name)) {
        commands.push(command);
      }
    }
    return commands;
  }

  /**
   * Get all available commands for current screen
   */
  getAvailableCommands(currentScreen = null) {
    const available = [];

    for (const command of this.commands.values()) {
      // Skip alias entries, only include primary commands
      if (command.aliases?.includes(command.name)) {
        continue;
      }

      // Check screen requirement
      if (!command.screenRequired ||
          (currentScreen && Array.isArray(command.screenRequired) &&
           command.screenRequired.includes(currentScreen)) ||
          (currentScreen && command.screenRequired === currentScreen)) {
        available.push(command);
      }
    }

    return available;
  }

  /**
   * Get command list as formatted text for LLM context
   */
  getCommandListPrompt(currentScreen = null) {
    const commands = this.getAvailableCommands(currentScreen);

    return `
=== AVAILABLE COMMANDS ===
${commands
  .map(
    cmd => `
Command: ${cmd.name}
Category: ${cmd.category}
Description: ${cmd.description}
Examples: ${cmd.aliases?.slice(0, 3).join(', ') || 'N/A'}
`
  )
  .join('\n')}
=== END COMMANDS ===
`;
  }
}

// Export singleton instance
const commandRegistry = new CommandRegistry();
export default commandRegistry;
