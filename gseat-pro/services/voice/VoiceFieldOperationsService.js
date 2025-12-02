import {Alert} from 'react-native';
import CalendarSyncService from '../CalendarSyncService';
import fieldOperationsService from '../fieldOperationsService';
import assignmentService from '../AssignmentService';
import logger from '../../utils/logger/LoggerService.js';

/**
 * VoiceFieldOperationsService - AI-powered voice commands for field operations
 *
 * Integrates with PTT Button (Logic/Voice/Opal) to provide:
 * - "Check me in" voice command functionality
 * - "What's my next assignment" query response
 * - Voice calendar integration
 * - Field operations automation via voice
 * - PTT channel management
 */
class VoiceFieldOperationsService {
  constructor() {
    this.isInitialized = false;
    this.currentValet = null;
    this.listeningState = false;
    this.voiceCommandQueue = [];

    // Voice command patterns and responses
    this.commandPatterns = {
      // Check-in commands
      checkIn: [
        /check me in/i,
        /i'm here/i,
        /arrived/i,
        /checking in/i,
        /start my shift/i,
      ],

      // Assignment queries
      nextAssignment: [
        /next assignment/i,
        /what's next/i,
        /my schedule/i,
        /upcoming shift/i,
        /where am i going/i,
      ],

      // Calendar commands
      calendar: [
        /add to calendar/i,
        /sync calendar/i,
        /calendar integration/i,
        /add shifts to calendar/i,
      ],

      // Status queries
      status: [
        /my status/i,
        /current assignment/i,
        /where am i/i,
        /assignment status/i,
      ],

      // Help commands
      help: [/help/i, /commands/i, /what can you do/i, /voice help/i],
    };
  }

  /**
   * Initialize voice field operations with user context
   */
  async initialize(valetId) {
    try {
      this.currentValet = valetId;

      logger.debug(
        '🎤 Initializing VoiceFieldOperationsService for valet:',
        valetId,
      );

      // Initialize dependencies
      await fieldOperationsService.initialize?.();
      await CalendarSyncService.initialize();

      this.isInitialized = true;
      logger.debug('✅ VoiceFieldOperationsService initialized');
      return true;
    } catch (error) {
      logger.error('❌ Error initializing VoiceFieldOperationsService:', error);
      return false;
    }
  }

  /**
   * Process voice command from PTT system (Logic/Voice/Opal integration)
   */
  async processVoiceCommand(transcribedText, audioMetadata = {}) {
    try {
      if (!this.isInitialized) {
        await this.initialize(this.currentValet);
      }

      const command = transcribedText.toLowerCase().trim();
      logger.debug('🎤 Processing voice command:', command);

      // Match command against patterns
      const commandType = this.identifyCommandType(command);

      if (commandType) {
        const response = await this.executeVoiceCommand(
          commandType,
          command,
          audioMetadata,
        );
        return {
          success: true,
          commandType,
          response,
          originalCommand: transcribedText,
        };
      } else {
        return {
          success: false,
          error: 'Command not recognized',
          suggestion: 'Try saying "help" to see available commands',
          originalCommand: transcribedText,
        };
      }
    } catch (error) {
      logger.error('❌ Error processing voice command:', error);
      return {
        success: false,
        error: 'Failed to process voice command',
        originalCommand: transcribedText,
      };
    }
  }

  /**
   * Identify command type from transcribed text
   */
  identifyCommandType(command) {
    for (const [type, patterns] of Object.entries(this.commandPatterns)) {
      for (const pattern of patterns) {
        if (pattern.test(command)) {
          return type;
        }
      }
    }
    return null;
  }

  /**
   * Execute identified voice command
   */
  async executeVoiceCommand(commandType, command, audioMetadata) {
    try {
      switch (commandType) {
        case 'checkIn':
          return await this.handleCheckInCommand(command);

        case 'nextAssignment':
          return await this.handleNextAssignmentQuery();

        case 'calendar':
          return await this.handleCalendarCommand(command);

        case 'status':
          return await this.handleStatusQuery();

        case 'help':
          return await this.handleHelpCommand();

        default:
          return {
            type: 'error',
            message: 'Unknown command type',
            suggestion: 'Try saying "help" for available commands',
          };
      }
    } catch (error) {
      logger.error('❌ Error executing voice command:', error);
      return {
        type: 'error',
        message: 'Failed to execute command',
        error: error.message,
      };
    }
  }

  /**
   * Handle "check me in" voice command
   */
  async handleCheckInCommand(command) {
    try {
      if (!this.currentValet) {
        return {
          type: 'error',
          message: 'Valet ID not found. Please log in again.',
          audioResponse: 'I cannot check you in without a valid valet ID.',
        };
      }

      // Get current assignment to check into
      const currentAssignment = await assignmentService.getCurrentAssignment(
        this.currentValet,

      if (!currentAssignment) {
        return {
          type: 'info',
          message: 'No current assignment found.',
          audioResponse:
            "You don't have any active assignments to check into right now.",
        };
      }

      // Perform the check-in
      const checkInResult = await fieldOperationsService.checkIn(
        this.currentValet,
        currentAssignment.id,
        {source: 'voice_command'},
      );

      if (checkInResult.success) {
        const clientName =
          currentAssignment.clientName || currentAssignment.client;
        const location =
          currentAssignment.locationName || currentAssignment.location;

        return {
          type: 'success',
          message: `Checked in successfully at ${clientName}`,
          audioResponse: `You're all checked in at ${clientName}. Have a great shift!`,
          data: {
            assignmentId: currentAssignment.id,
            clientName,
            location,
            checkInTime: new Date(),
          }
        };
      } else {
        return {
          type: 'error',
          message: checkInResult.error || 'Failed to check in',
          audioResponse:
            "I couldn't check you in right now. Please try using the app or contact your supervisor.",
        };
      }
    } catch (error) {
      logger.error('❌ Error handling check-in command:', error);
      return {
        type: 'error',
        message: 'Check-in failed due to technical error',
        audioResponse:
          'There was a technical issue with check-in. Please use the app or contact support.',
      };
    }
  }

  /**
   * Handle "what's my next assignment" query
   */
  async handleNextAssignmentQuery() {
    try {
      if (!this.currentValet) {
        return {
          type: 'error',
          message: 'Valet ID not found',
          audioResponse:
            'I cannot access your schedule without a valid valet ID.',
        };
      }

      // Get upcoming assignments
      const upcomingAssignments =
        await assignmentService.getUpcomingAssignments(this.currentValet);

      if (!upcomingAssignments || upcomingAssignments.length === 0) {
        return {
          type: 'info',
          message: 'No upcoming assignments found',
          audioResponse:
            "You don't have any upcoming assignments scheduled. Check back later or contact dispatch.",
        };
      }

      const nextAssignment = upcomingAssignments[0];
      const clientName = nextAssignment.clientName || nextAssignment.client;
      const date = nextAssignment.date;
      const startTime = nextAssignment.startTime;
      const location = nextAssignment.locationName || nextAssignment.location;

      // Format date and time for audio response
      const formattedDate = this.formatDateForAudio(date);
      const formattedTime = this.formatTimeForAudio(startTime);

      return {
        type: 'success',
        message: `Next assignment: ${clientName} on ${date} at ${startTime}`,
        audioResponse: `Your next assignment is at ${clientName} ${formattedDate} at ${formattedTime}. The location is ${location}.`,
        data: {
          assignment: nextAssignment,
          formattedSchedule: `${formattedDate} at ${formattedTime}`,
        }
      };
    } catch (error) {
      logger.error('❌ Error handling next assignment query:', error);
      return {
        type: 'error',
        message: 'Failed to retrieve assignment information',
        audioResponse:
          "I couldn't access your schedule right now. Please check the app or contact dispatch.",
      };
    }
  }

  /**
   * Handle calendar integration commands
   */
  async handleCalendarCommand(command) {
    try {
      const result = await CalendarSyncService.processVoiceCalendarCommand(
        command,
        this.currentValet,

      return {
        type: result.success ? 'success' : 'info',
        message: result.message,
        audioResponse: result.message,
        data: result,
      };
    } catch (error) {
      logger.error('❌ Error handling calendar command:', error);
      return {
        type: 'error',
        message: 'Calendar integration failed',
        audioResponse:
          'There was an issue with calendar integration. Please check your settings in the app.',
      };
    }
  }

  /**
   * Handle status query commands
   */
  async handleStatusQuery() {
    try {
      if (!this.currentValet) {
        return {
          type: 'error',
          message: 'Valet ID not found',
          audioResponse:
            'I cannot access your status without a valid valet ID.',
        };
      }

      // Get current assignment status
      const currentAssignment = await assignmentService.getCurrentAssignment(
        this.currentValet,
      );
      const checkInStatus = await fieldOperationsService.getCheckInStatus(
        this.currentValet,
      );

      if (currentAssignment) {
        const clientName =
          currentAssignment.clientName || currentAssignment.client;
        const isCheckedIn = checkInStatus?.checkedIn || false;

        const statusMessage = isCheckedIn
          ? `You're currently checked in at ${clientName}`
          : `You have an assignment at ${clientName} but haven't checked in yet`;

        return {
          type: 'success',
          message: statusMessage,
          audioResponse: statusMessage,
          data: {
            currentAssignment,
            checkInStatus: isCheckedIn,
            location: currentAssignment.locationName,
          }
        };
      } else {
        return {
          type: 'info',
          message: 'No active assignments',
          audioResponse: "You don't have any active assignments right now.",
          data: {hasActiveAssignment: false},
        };
      }
    } catch (error) {
      logger.error('❌ Error handling status query:', error);
      return {
        type: 'error',
        message: 'Failed to retrieve status',
        audioResponse:
          "I couldn't access your current status. Please check the app.",
      };
    }
  }

  /**
   * Handle help command
   */
  async handleHelpCommand() {
    const helpMessage = `Available voice commands:
• "Check me in" - Check into your current assignment
• "What's my next assignment" - Get your upcoming schedule
• "Add to calendar" - Enable calendar sync
• "My status" - Get your current assignment status

You can also say "help" anytime to hear this list again.`;

    const audioResponse = 'I can help with these voice commands: Check me in, What\'s my next assignment, Add to calendar, and My status. You can say help anytime to hear this list again.';

    return {
      type: 'success',
      message: helpMessage,
      audioResponse,
      data: {
        availableCommands: [
          'check me in',
          "what's my next assignment",
          'add to calendar',
          'my status',
          'help',
        ]
      },
    };
  }

  /**
   * Integration with PTTButton for Logic/Voice/Opal modes
   */
  handlePTTButtonPress(mode = 'voice') {
    try {
      switch (mode) {
        case 'logic':
          // Logic mode - analytical responses
          logger.debug('🧠 PTT Logic mode activated');
          this.listeningState = true;
          return {
            mode: 'logic',
            message:
              'Logic mode activated. Provide analytical field operations.',
            listeningFor: 'analytical_commands',
          };

        case 'voice':
          // Voice mode - standard voice commands
          logger.debug('🎤 PTT Voice mode activated');
          this.listeningState = true;
          return {
            mode: 'voice',
            message: 'Voice mode activated. Say your command.',
            listeningFor: 'standard_commands',
          };

        case 'opal':
          // Opal mode - advanced AI assistance
          logger.debug('💎 PTT Opal mode activated');
          this.listeningState = true;
          return {
            mode: 'opal',
            message: 'Opal AI activated. Advanced assistance ready.',
            listeningFor: 'advanced_assistance',
          };

        default:
          return {
            mode: 'unknown',
            error: 'Unknown PTT mode',
          };
      }
    } catch (error) {
      logger.error('❌ Error handling PTT button press:', error);
      return {
        mode: 'error',
        error: error.message,
      };
    }
  }

  /**
   * Handle PTT button release (stop listening)
   */
  handlePTTButtonRelease() {
    try {
      this.listeningState = false;
      logger.debug('🔇 PTT released - stopping voice listening');

      return {
        listening: false,
        message: 'Voice listening stopped',
      };
    } catch (error) {
      logger.error('❌ Error handling PTT button release:', error);
      return {
        listening: false,
        error: error.message,
      };
    }
  }

  /**
   * Get current listening state for PTT UI updates
   */
  getListeningState() {
    return {
      isListening: this.listeningState,
      currentValet: this.currentValet,
      isInitialized: this.isInitialized,
    };
  }

  /**
   * Format date for audio response (more natural speech)
   */
  formatDateForAudio(dateString) {
    try {
      const date = new Date(dateString);
      const today = new Date();
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      if (date.toDateString() === today.toDateString()) {
        return 'today';
      } else if (date.toDateString() === tomorrow.toDateString()) {
        return 'tomorrow';
      } else {
        return date.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric', 
        });
      }
    } catch (error) {
      return dateString;
    }
  }

  /**
   * Format time for audio response (more natural speech)
   */
  formatTimeForAudio(timeString) {
    try {
      const [hours, minutes] = timeString.split(':');
      const hour = parseInt(hours);
      const min = parseInt(minutes);

      const period = hour >= 12 ? 'PM' : 'AM';
      const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;

      if (min === 0) {
        return `${displayHour} ${period}`;
      } else {
        return `${displayHour}:${minutes.padStart(2, '0')} ${period}`;
      }
    } catch (error) {
      return timeString;
    }
  }

  /**
   * Queue voice command for processing when ready
   */
  queueVoiceCommand(command, metadata = {}) {
    this.voiceCommandQueue.push({
      command,
      metadata,
      timestamp: Date.now(),
    });

    // Process queue if not currently processing
    if (this.voiceCommandQueue.length === 1) {
      this.processCommandQueue();
    }
  }

  /**
   * Process queued voice commands
   */
  async processCommandQueue() {
    while (this.voiceCommandQueue.length > 0) {
      const {command, metadata} = this.voiceCommandQueue.shift();
      try {
        await this.processVoiceCommand(command, metadata);
      } catch (error) {
        logger.error('❌ Error processing queued command:', error);
      }
    }
  }

  /**
   * Cleanup and reset service
   */
  cleanup() {
    this.listeningState = false;
    this.voiceCommandQueue = [];
    this.currentValet = null;
    this.isInitialized = false;
    logger.debug('🧹 VoiceFieldOperationsService cleaned up');
  }
}

// Export singleton instance
const voiceFieldOperationsService = new VoiceFieldOperationsService();
export default voiceFieldOperationsService;
