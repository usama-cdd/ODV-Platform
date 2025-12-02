/**
 * LifecycleEngine
 * Manages and validates state transitions for tickets, assignments, and shifts
 * Ensures Opal only suggests valid actions based on current state
 */

import logger from '../../utils/logger/LoggerService.js';

class LifecycleEngine {
  constructor() {
    this.lifecycles = {
      // Ticket Lifecycle: Customer vehicle journey
      ticket: {
        name: 'Ticket',
        states: ['intake', 'created', 'parked', 'requested', 'ready', 'delivered', 'completed'],

        // Valid state transitions
        transitions: {
          intake: ['created', 'parked'], // Quick intake → park
          created: ['parked'], // New ticket must be parked
          parked: ['requested'], // Guest wants vehicle
          requested: ['ready', 'parked'], // Car ready or cancel request
          ready: ['delivered'], // Hand over to guest
          delivered: ['completed'], // Final state
          completed: [] // Terminal state
        },

        // Actions mapped to transitions
        actions: {
          create_ticket: {
            from: ['intake'],
            to: 'created',
            description: 'Create new customer ticket',
            requiredFields: ['licensePlate', 'vehicleMake']
          },
          park_vehicle: {
            from: ['intake', 'created'],
            to: 'parked',
            description: 'Park customer vehicle',
            requiredFields: ['parkingLocation']
          },
          request_vehicle: {
            from: ['parked'],
            to: 'requested',
            description: 'Guest wants their vehicle',
            requiredFields: []
          },
          cancel_request: {
            from: ['requested'],
            to: 'parked',
            description: 'Cancel vehicle request',
            requiredFields: []
          },
          mark_ready: {
            from: ['requested'],
            to: 'ready',
            description: 'Vehicle at front, ready for pickup',
            requiredFields: []
          },
          deliver_vehicle: {
            from: ['ready'],
            to: 'delivered',
            description: 'Hand vehicle to guest',
            requiredFields: []
          },
          complete_ticket: {
            from: ['delivered'],
            to: 'completed',
            description: 'Complete transaction',
            requiredFields: []
          }
        },

        // Human-readable state descriptions
        stateDescriptions: {
          intake: 'Vehicle arriving',
          created: 'Ticket created',
          parked: 'Vehicle safely parked',
          requested: 'Guest wants vehicle',
          ready: 'Vehicle at front',
          delivered: 'Vehicle handed to guest',
          completed: 'Transaction complete'
        }
      },

      // Assignment Lifecycle: Valet work shift
      assignment: {
        name: 'Assignment',
        states: ['published', 'accepted', 'in_progress', 'completed', 'cancelled'],

        transitions: {
          published: ['accepted', 'cancelled'], // Available to claim
          accepted: ['in_progress', 'cancelled'], // Claimed but not started
          in_progress: ['completed'], // Active work
          completed: [], // Terminal state
          cancelled: [] // Terminal state
        },

        actions: {
          accept_assignment: {
            from: ['published'],
            to: 'accepted',
            description: 'Accept available shift',
            requiredFields: []
          },
          check_in: {
            from: ['accepted'],
            to: 'in_progress',
            description: 'Check in to start work',
            requiredFields: ['locationId']
          },
          check_out: {
            from: ['in_progress'],
            to: 'completed',
            description: 'Check out and end shift',
            requiredFields: []
          },
          cancel_assignment: {
            from: ['published', 'accepted'],
            to: 'cancelled',
            description: 'Cancel assignment',
            requiredFields: ['reason']
          }
        },

        stateDescriptions: {
          published: 'Available shift',
          accepted: 'Shift claimed',
          in_progress: 'Working shift',
          completed: 'Shift completed',
          cancelled: 'Shift cancelled'
        }
      },

      // Shift Lifecycle: Daily valet work session
      shift: {
        name: 'Shift',
        states: ['off_duty', 'checked_in', 'active', 'break', 'checked_out'],

        transitions: {
          off_duty: ['checked_in'],
          checked_in: ['active'],
          active: ['break', 'checked_out'],
          break: ['active', 'checked_out'], // Can end shift from break
          checked_out: [] // Terminal state for day
        },

        actions: {
          start_shift: {
            from: ['off_duty'],
            to: 'checked_in',
            description: 'Arrive at location',
            requiredFields: ['locationId']
          },
          begin_work: {
            from: ['checked_in'],
            to: 'active',
            description: 'Start working',
            requiredFields: []
          },
          take_break: {
            from: ['active'],
            to: 'break',
            description: 'Take a break',
            requiredFields: []
          },
          resume_work: {
            from: ['break'],
            to: 'active',
            description: 'Resume working',
            requiredFields: []
          },
          end_shift: {
            from: ['active', 'break'],
            to: 'checked_out',
            description: 'End shift for the day',
            requiredFields: []
          }
        },

        stateDescriptions: {
          off_duty: 'Not working',
          checked_in: 'At location',
          active: 'Working',
          break: 'On break',
          checked_out: 'Shift ended'
        }
      }
    };
  }

  /**
   * Check if a state transition is valid
   * @param {string} lifecycle - Lifecycle name ('ticket', 'assignment', 'shift')
   * @param {string} currentState - Current state
   * @param {string} targetState - Desired target state
   * @returns {boolean} - Whether transition is valid
   */
  isValidTransition(lifecycle, currentState, targetState) {
    const lc = this.lifecycles[lifecycle];

    if (!lc) {
      logger.error(`Unknown lifecycle: ${lifecycle}`);
      return false;
    }

    if (!lc.states.includes(currentState)) {
      logger.error(`Invalid current state: ${currentState} for ${lifecycle}`);
      return false;
    }

    const validTransitions = lc.transitions[currentState] || [];
    return validTransitions.includes(targetState);
  }

  /**
   * Get all valid next states from current state
   * @param {string} lifecycle - Lifecycle name
   * @param {string} currentState - Current state
   * @returns {Array<string>} - Array of valid next states
   */
  getValidNextStates(lifecycle, currentState) {
    const lc = this.lifecycles[lifecycle];

    if (!lc) {
      logger.error(`Unknown lifecycle: ${lifecycle}`);
      return [];
    }

    return lc.transitions[currentState] || [];
  }

  /**
   * Get all valid actions from current state
   * @param {string} lifecycle - Lifecycle name
   * @param {string} currentState - Current state
   * @returns {Array<Object>} - Array of valid actions with metadata
   */
  getValidActions(lifecycle, currentState) {
    const lc = this.lifecycles[lifecycle];

    if (!lc) {
      logger.error(`Unknown lifecycle: ${lifecycle}`);
      return [];
    }

    return Object.entries(lc.actions)
      .filter(([actionName, actionDef]) => {
        const fromStates = Array.isArray(actionDef.from) ? actionDef.from : [actionDef.from];
        return fromStates.includes(currentState);
      })
      .map(([actionName, actionDef]) => ({
        action: actionName,
        targetState: actionDef.to,
        description: actionDef.description,
        requiredFields: actionDef.requiredFields,
        confidence: 90 // High confidence for valid lifecycle transitions
      }));
  }

  /**
   * Validate an action before execution
   * @param {string} lifecycle - Lifecycle name
   * @param {string} currentState - Current state
   * @param {string} action - Action to validate
   * @returns {Object} - Validation result with valid flag, reason, and suggestion
   */
  validateAction(lifecycle, currentState, action) {
    const lc = this.lifecycles[lifecycle];

    if (!lc) {
      return {
        valid: false,
        reason: `Unknown lifecycle: ${lifecycle}`,
        suggestion: null
      };
    }

    const actionDef = lc.actions[action];

    if (!actionDef) {
      return {
        valid: false,
        reason: `Unknown action: ${action} for ${lc.name}`,
        suggestion: this.getValidActions(lifecycle, currentState)[0] || null
      };
    }

    const fromStates = Array.isArray(actionDef.from) ? actionDef.from : [actionDef.from];

    if (!fromStates.includes(currentState)) {
      const validActions = this.getValidActions(lifecycle, currentState);
      const currentStateDesc = lc.stateDescriptions[currentState] || currentState;
      const requiredStateDesc = fromStates.map(s => lc.stateDescriptions[s] || s).join(' or ');

      return {
        valid: false,
        reason: `Can't ${actionDef.description.toLowerCase()} - current state is "${currentStateDesc}". Needs to be "${requiredStateDesc}".`,
        suggestion: validActions.length > 0 ? validActions[0] : null,
        currentState,
        requiredStates: fromStates
      };
    }

    return {
      valid: true,
      targetState: actionDef.to,
      description: actionDef.description,
      requiredFields: actionDef.requiredFields
    };
  }

  /**
   * Enhance AI confidence score based on lifecycle validity
   * @param {string} lifecycle - Lifecycle name
   * @param {string} currentState - Current state
   * @param {string} action - Proposed action
   * @param {number} baseConfidence - Base confidence score (0-100)
   * @returns {number} - Enhanced confidence score (0-100)
   */
  enhanceConfidence(lifecycle, currentState, action, baseConfidence) {
    const validation = this.validateAction(lifecycle, currentState, action);

    if (validation.valid) {
      // Valid transition: boost confidence significantly
      const boost = 30;
      return Math.min(baseConfidence + boost, 95);
    } else {
      // Invalid transition: drastically reduce confidence
      const penalty = 50;
      return Math.max(baseConfidence - penalty, 5);
    }
  }

  /**
   * Get human-readable state description
   * @param {string} lifecycle - Lifecycle name
   * @param {string} state - State name
   * @returns {string} - Human-readable description
   */
  getStateDescription(lifecycle, state) {
    const lc = this.lifecycles[lifecycle];
    if (!lc) return state;

    return lc.stateDescriptions[state] || state;
  }

  /**
   * Get suggested next action based on context
   * @param {string} lifecycle - Lifecycle name
   * @param {string} currentState - Current state
   * @param {Object} context - Additional context (time, location, etc.)
   * @returns {Object|null} - Suggested action or null
   */
  suggestNextAction(lifecycle, currentState, context = {}) {
    const validActions = this.getValidActions(lifecycle, currentState);

    if (validActions.length === 0) {
      return null; // Terminal state or no valid actions
    }

    if (validActions.length === 1) {
      return validActions[0]; // Only one option
    }

    // Multiple options - use context to decide
    // Priority logic based on time, recent patterns, etc.

    const hour = context.timeOfDay || new Date().getHours();

    // End of shift hours (5-7pm) - suggest check out
    if (hour >= 17 && hour <= 19) {
      const checkOutAction = validActions.find(a =>
        a.action.includes('check_out') || a.action.includes('end')
      );
      if (checkOutAction) return checkOutAction;
    }

    // Morning hours (6-9am) - suggest check in
    if (hour >= 6 && hour <= 9) {
      const checkInAction = validActions.find(a =>
        a.action.includes('check_in') || a.action.includes('start')
      );
      if (checkInAction) return checkInAction;
    }

    // Default: return highest confidence action
    return validActions[0];
  }

  /**
   * Get complete lifecycle visualization
   * @param {string} lifecycle - Lifecycle name
   * @returns {Object} - Complete lifecycle definition
   */
  getLifecycleDefinition(lifecycle) {
    return this.lifecycles[lifecycle] || null;
  }

  /**
   * Check if state is terminal (no further transitions)
   * @param {string} lifecycle - Lifecycle name
   * @param {string} state - State to check
   * @returns {boolean} - Whether state is terminal
   */
  isTerminalState(lifecycle, state) {
    const nextStates = this.getValidNextStates(lifecycle, state);
    return nextStates.length === 0;
  }
}

// Export singleton instance
export default new LifecycleEngine();
