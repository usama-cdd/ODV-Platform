// /components/voice/VoiceAIAssistant.jsx

import React, {useState, useEffect, useRef} from 'react';
import {View, Text, StyleSheet, ActivityIndicator, Vibration} from 'react-native';
import PTTButton from './PTTButton';
import OpalVoiceService from '../../services/voice/OpalVoiceService';
import AudioService from '../../services/voice/AudioService';
import ElevenLabsVoiceService from '../../services/voice/ElevenLabsVoiceService';
import {logVoiceIntent} from '../../services/voice/voiceLoggerService';
import {auth} from '../../services/auth/authAdapter';
import VoiceConfirmationModal from './VoiceConfirmationModal';
import ODVIntelligenceService from '../../services/ODVIntelligenceService';
import AgentRoutingService from '../../services/voice/AgentRoutingService';
import odvBrainService from '../../services/voice/ODVBrainService';
import screenContextService from '../../services/voice/ScreenContextService';
import {useNavigation, useRoute} from '@react-navigation/native';
import logger from '../../utils/logger/LoggerService.js';

// Import GSeat Pro native voice agents
import gSeaterVoiceAgent from '../../services/voice/agents/GSeaterVoiceAgent';
import voiceConfidenceService from '../../services/voice/VoiceConfidenceService';
import ContextAwareVoiceProcessor from '../../services/voice/ContextAwareVoiceProcessor';

export default function VoiceAIAssistant() {
  const [aiResponse, setAiResponse] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [conversationMode, setConversationMode] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [pendingCommand, setPendingCommand] = useState(null);
  const [routingResult, setRoutingResult] = useState(null);
  const navigation = useNavigation();
  const route = useRoute();

  // Use ref for synchronous guard against duplicate calls
  const isProcessingRef = useRef(false);

  // Initialize ODV Brain, VoiceConfidenceService, and ElevenLabs on component mount
  useEffect(() => {
    const initializeServices = async () => {
      const currentUser = auth.currentUser;
      if (currentUser?.uid) {
        await odvBrainService.initialize(currentUser.uid);
        logger.debug('🧠 ODV Brain initialized for user:', currentUser.uid);

        // Initialize VoiceConfidenceService
        await voiceConfidenceService.initialize();
        logger.debug('📊 VoiceConfidenceService initialized');

        // Initialize ElevenLabs voice service
        try {
          await ElevenLabsVoiceService.initialize();
          logger.debug('🎤 ElevenLabs Voice Service initialized');
        } catch (error) {
          logger.warn('⚠️ ElevenLabs initialization failed, using fallback TTS:', error);
        }
      }
    };

    initializeServices();
  }, []);

  // Update screen context when route changes
  useEffect(() => {
    if (route?.name) {
      screenContextService.setScreenContext(route.name, route.params || {});
      logger.debug('📱 Screen context updated:', route.name);
    }
  }, [route?.name, route?.params]);

  /**
   * Play confirmation beep before voice response
   */
  const playConfirmationBeep = () => {
    try {
      // Quick haptic + audio feedback to confirm voice was received
      Vibration.vibrate([50, 100, 50]); // Short double-buzz pattern
      logger.debug('🔔 Confirmation beep played');
    } catch (error) {
      logger.error('❌ Failed to play confirmation beep:', error);
    }
  };

  /**
   * Speak response using ElevenLabs (Opal voice) with enhanced descriptions
   */
  const speakResponse = async (text, tier = 'opal', playBeep = true) => {
    if (!text) return;

    try {
      // Play confirmation beep first
      if (playBeep) {
        playConfirmationBeep();
      }

      logger.debug(`🗣️ Speaking: "${text.substring(0, 50)}..."`);
      await ElevenLabsVoiceService.speak(text, tier);
    } catch (error) {
      logger.error('❌ Failed to speak response:', error);
      // Fallback: Continue without voice (text-only)
    }
  };

  /**
   * Route voice command to appropriate Lot agent
   */
  const routeToLotAgent = async (transcription) => {
    try {
      // Get current lot from route
      const currentLot = route?.name?.toLowerCase();
      logger.debug('📍 Current lot:', currentLot);

      // Build context object
      const context = {
        currentLot,
        route: route,
        userId: auth.currentUser?.uid,
        screenContext: await screenContextService.getFullContext()
      };

      // Route to GSeat Pro native voice agent
      if (gSeaterVoiceAgent.config.enabled && gSeaterVoiceAgent.matches(transcription)) {
        logger.debug('🤖 Routing to GSeater agent');
        const result = await gSeaterVoiceAgent.handleVoiceCommand(transcription, context);

        if (result && result.success) {
          return {
            ...result,
            handledBy: 'gseat-agent',
            agent: 'GSeaterVoiceAgent',
            tier: result.tier || 'opal'
          };
        }
      }

      // Global navigation commands (work anywhere) - more flexible matching and proper route mapping
      const lower = transcription.toLowerCase().trim();
      const navMatch = lower.match(
        /\b(go|navigate|show|open)\s+(to\s+)?(the\s+)?(ticket\s*screens?|tickets|ticket|assignments?|home|equipment|finance)\b/
      );
      if (navMatch) {
        // Normalize destination keyword
        let keyword = navMatch[4];
        if (!keyword) {
          // Fallback: try simpler match
          const simple = lower.match(/\b(home|assignments?|tickets?|equipment|finance)\b/);
          keyword = simple ? simple[1] : null;
        }
        if (keyword) {
          keyword = keyword.replace(/\s+/g, ' ').trim();
        }

        // Map spoken keywords to actual React Navigation route names (case-sensitive)
        const routeMap = {
          home: 'HomeScreen',
          assignment: 'Assignments',
          assignments: 'Assignments',
          ticket: 'Tickets',
          tickets: 'Tickets',
          'ticket screen': 'Tickets',
          'ticket screens': 'Tickets',
          // Additions can be mapped as routes become available
          equipment: 'Equipment', // if not found, app will ignore gracefully
          finance: 'Payouts', // common finance destination
        };

        // Reduce variants to base key
        let baseKey = keyword;
        if (baseKey.startsWith('ticket')) baseKey = baseKey.includes('screen') ? 'ticket screens' : (baseKey.endsWith('s') ? 'tickets' : 'ticket');
        if (baseKey.startsWith('assignment')) baseKey = baseKey.endsWith('s') ? 'assignments' : 'assignment';

        const routeName = routeMap[baseKey] || routeMap[keyword] || null;

        if (routeName) {
          return {
            type: 'command',
            success: true,
            message: `Navigating to ${routeName}.`,
            actions: [
              {
                type: 'navigate',
                screen: routeName,
              },
            ],
            requiresConfirmation: false,
            command: 'navigate',
          };
        }
      }

      // No lot agent handled it
      return null;

    } catch (error) {
      logger.error('❌ Lot routing error:', error);
      return null;
    }
  };

  const handlePressIn = async () => {
    // NOTE: PTTButton already handles recording start and haptic feedback
    // This handler just manages UI state
    setIsListening(true);
    setAiResponse('Listening...');
    logger.debug('🎤 Opal is listening...');
  };

  const handleRelease = async (recordingData) => {
    logger.debug('🎯 [DEBUG] handleRelease() called with recordingData:', JSON.stringify(recordingData));
    logger.debug('🎯 [DEBUG] isProcessingRef:', isProcessingRef.current);

    // Guard against multiple simultaneous calls using ref (synchronous)
    if (isProcessingRef.current) {
      logger.warn('⚠️ handleRelease() already processing - ignoring duplicate call');
      return;
    }

    isProcessingRef.current = true;
    setIsListening(false);
    setIsProcessing(true);

    // Safety timeout - auto-reset flag after 30 seconds if something goes wrong
    const safetyTimeout = setTimeout(() => {
      if (isProcessingRef.current) {
        logger.error('⚠️ Safety timeout triggered - force resetting isProcessingRef');
        isProcessingRef.current = false;
        setIsProcessing(false);
      }
    }, 30000);

    // Provide immediate feedback that voice was received
    Vibration.vibrate([50, 50, 50]); // Triple buzz: "Got it!"
    setAiResponse('Processing...');

    let transcription = '';
    let parsedIntent = 'unknown';
    let success = false;

    try {
      // PTTButton already called AudioService.stopRecording() and passed us the result
      logger.debug('🎯 [DEBUG] recordingData received from PTTButton:', JSON.stringify(recordingData));
      logger.debug('🎯 [DEBUG] recordingData type:', typeof recordingData);
      logger.debug('🎯 [DEBUG] recordingData truthy?:', !!recordingData);

      if (recordingData) {
        // Get transcription from recording data
        transcription = recordingData.transcription || '';
        logger.debug('🎯 [DEBUG] Extracted transcription:', transcription);
        logger.debug('🎯 [DEBUG] Transcription length:', transcription.length);

        if (!transcription || transcription.trim() === '') {
          logger.debug('🎯 [DEBUG] Empty transcription - early exit');
          const errorMsg = 'Could not understand. Please try again.';
          setAiResponse(errorMsg);
          await speakResponse(errorMsg, 'opal', false); // Don't play beep for errors
          setIsProcessing(false);
          isProcessingRef.current = false; // ✅ Reset flag before return
          return;
        }

        logger.debug('🎤 Voice transcription:', transcription);

        // **Try context-aware processing FIRST (for smart field population)**
        const contextResult = ContextAwareVoiceProcessor.processTranscription(transcription);
        if (contextResult.processed) {
          logger.debug('✅ Context-aware voice populated field:', contextResult);

          // Generate specific confirmation message
          let fieldConfirmation = '';
          if (contextResult.field === 'phone') {
            fieldConfirmation = `Phone number ${contextResult.value}.`;
          } else if (contextResult.field === 'licensePlate') {
            fieldConfirmation = `License plate ${contextResult.value}.`;
          } else if (contextResult.field === 'vehicle') {
            const parts = [];
            if (contextResult.value.color) parts.push(contextResult.value.color);
            if (contextResult.value.make) parts.push(contextResult.value.make);
            if (contextResult.value.model) parts.push(contextResult.value.model);
            fieldConfirmation = parts.join(' ') + ' added.';
          } else if (contextResult.field === 'parkingLocation') {
            fieldConfirmation = `Parking ${contextResult.value}.`;
          } else if (contextResult.field === 'customerName') {
            fieldConfirmation = `Customer ${contextResult.value}.`;
          } else {
            fieldConfirmation = 'Field updated.';
          }

          setAiResponse(fieldConfirmation);
          await speakResponse(fieldConfirmation);
          setIsProcessing(false);
          isProcessingRef.current = false; // ✅ Reset flag before return
          return; // Exit early - field populated successfully
        }

        // **Try routing to Lot agent next**
        let result = await routeToLotAgent(transcription);

        // **Fall back to ODV Brain if lot agent didn't handle it**
        if (!result || (!result.success && result.type !== 'command')) {
          logger.debug('🧠 Falling back to ODV Brain');
          result = await odvBrainService.processVoiceCommand(transcription);
        }

        logger.debug('🎯 Final result:', result);
        setRoutingResult(result);

        // **Analyze command with VoiceConfidenceService for learning**
        let confidenceAnalysis = null;
        if (result.type === 'command' && !result.permissionDenied) {
          try {
            // Build context for confidence analysis
            const screenContext = await screenContextService.getFullContext();
            const analysisContext = {
              screen: route?.name,
              recentEntities: screenContext.recentEntities || {},
              currentLocation: screenContext.location,
              timeOfDay: new Date().getHours(),
            };

            // Analyze command to check confidence and infer parameters
            confidenceAnalysis = voiceConfidenceService.analyzeCommand(
              {
                type: result.command,
                command: result.command,
                ...result.extractedParams
              },
              analysisContext
            );

            logger.debug('📊 Confidence analysis:', {
              confidence: confidenceAnalysis.confidence,
              shouldAutoExecute: confidenceAnalysis.shouldAutoExecute,
              inferredParams: confidenceAnalysis.inferredParams,
            });
          } catch (error) {
            logger.error('❌ Confidence analysis error:', error);
            // Continue without confidence analysis
          }
        }

        // Handle routing result
        if (result.type === 'command') {
          // Executable command
          parsedIntent = result.command;
          success = true;

          // **Check permission denial**
          if (result.permissionDenied) {
            parsedIntent = 'permission_denied';
            success = false;
            const denialMessage = result.reason ||
              'You do not have permission to execute this command.';
            setAiResponse(denialMessage);

            // 🔊 Speak permission denial
            await speakResponse(denialMessage);

            // Show helpful info about missing requirements
            if (result.missingBadges && result.missingBadges.length > 0) {
              logger.debug('❌ Missing badges:', result.missingBadges);
            }
            if (result.insufficientLevel) {
              logger.debug('❌ Insufficient level for command');
            }
          } else {
            // **Check if should auto-execute based on confidence**
            const shouldAutoExecute = confidenceAnalysis?.shouldAutoExecute || false;

            // Check if requires confirmation (unless auto-executing)
            const requiresConfirmation = result.actions?.some(
              a => a.requiresConfirmation
            ) && !shouldAutoExecute;

            if (requiresConfirmation) {
            // Show confirmation modal with confidence data
            const commandData = {
              originalInput: transcription,
              message: result.message,
              confidence: confidenceAnalysis?.confidence || result.confidence || 50,
              extractedEntities: {},
              agentRequired: false,
              actions: result.actions,
              urgency: 'normal',
              classification: result.classification,
              command: result.command,
              // **Add confidence learning data**
              inferredParams: confidenceAnalysis?.inferredParams || [],
              patternKey: confidenceAnalysis?.patternKey,
              showQuickFeedback: true, // Enable thumbs up/down
            };

            setPendingCommand(commandData);
            setShowConfirmation(true);

            // 🔊 Speak confirmation prompt
            await speakResponse(result.message);
          } else {
            // Execute immediately - Generate specific confirmation
            let immediateConfirmation = result.message;

            // Enhance with action-specific details if available
            if (result.actions && result.actions.length > 0) {
              const action = result.actions[0];

              switch (action.type) {
                case 'navigate':
                  immediateConfirmation = `Opening ${action.screen}.`;
                  break;

                case 'execute':
                  if (action.details) {
                    immediateConfirmation = action.details;
                  }
                  break;

                default:
                  // Use result message
                  break;
              }
            }

            setAiResponse(immediateConfirmation);

            // 🔊 Speak immediate response with specific confirmation
            await speakResponse(immediateConfirmation);

            // Handle actions
            if (result.actions) {
              for (const action of result.actions) {
                if (action.type === 'navigate') {
                  // Navigate to screen
                  logger.debug('🧭 Navigating to:', action.screen);
                  navigation.navigate(action.screen, action.params || {});
                } else if (action.type === 'execute') {
                  // Execute the command
                  logger.debug('⚡ Executing:', action);
                }
              }
            }
            }
          }
        } else if (result.type === 'ai_query') {
          // AI query result from Voice Query API (Ocean-Yoda-Buddha)
          parsedIntent = 'ai_query';
          success = true;

          setAiResponse(result.message);

          // 🔊 Speak AI query response
          await speakResponse(result.message);

          logger.debug('🎤 Voice Query API answered:', result.message);
        } else if (result.type === 'suggestion') {
          // Feature request / suggestion
          parsedIntent = 'suggestion';
          success = true;

          setAiResponse(result.message);

          // 🔊 Speak suggestion confirmation
          await speakResponse(result.message);

          // Show suggestion confirmation UI
          logger.debug('💡 Suggestion recorded:', result.suggestionId);
        } else if (result.type === 'error') {
          parsedIntent = 'error';
          success = false;
          const errorMessage = result.message || 'Error processing voice command.';
          setAiResponse(errorMessage);

          // 🔊 Speak error message
          await speakResponse(errorMessage);
        }
      } else {
        logger.debug('🎯 [DEBUG] recordingData is FALSY - no data returned from AudioService');
        setAiResponse('Error capturing voice.');
      }
    } catch (error) {
      logger.error('Voice AI error:', error);
      setAiResponse('Error processing voice command.');
    } finally {
      // Clear safety timeout
      clearTimeout(safetyTimeout);

      // Only log if we have valid data
      if (transcription || parsedIntent !== 'unknown') {
        try {
          await logVoiceIntent({
            transcription: transcription || 'No transcription',
            parsedIntent: parsedIntent,
            fulfilled: success,
          });
        } catch (logError) {
          logger.error('Error logging voice intent:', logError);
        }
      }
      setIsProcessing(false);
      isProcessingRef.current = false; // Reset guard for next call
      logger.debug('✅ handleRelease() complete - reset isProcessingRef');
    }
  };

  // Confirmation modal handlers
  const handleConfirmCommand = async () => {
    if (!pendingCommand) {
      return;
    }

    setShowConfirmation(false);
    setIsProcessing(true);

    try {
      // Execute the confirmed command
      logger.debug('🚀 Executing confirmed command:', pendingCommand);

      let executionResult = null;

      // Handle different action types
      if (pendingCommand.actions) {
        for (const action of pendingCommand.actions) {
          switch (action.type) {
            case 'navigate':
              navigation.navigate(action.screen, action.params);
              executionResult = {
                success: true,
                message: `Navigated to ${action.screen}`,
              };
              break;

            case 'confirm_email':
            case 'confirm_text':
            case 'confirm_call':
            case 'emergency_dispatch':
            case 'add_assignment':
            case 'change_assignment':
            case 'cancel_assignment':
            case 'missing_key_protocol':
            case 'check_covers':
              // Route to appropriate agent
              executionResult = await AgentRoutingService.routeCommand(
                pendingCommand,
                action.type,
                action,
              );
              break;

            default:
              logger.debug('Unknown action type:', action.type);
              executionResult = {
                success: false,
                message: `Unknown action: ${action.type}`,
              };
              break;
          }
          // Break on first action (for now, we handle one action at a time)
          // break;
        }
      }

      // Update UI with execution result
      if (executionResult) {
        // Generate specific confirmation message based on action type
        let confirmationMessage = executionResult.message || 'Command executed successfully!';

        // Enhance message with action-specific details
        if (pendingCommand.actions && pendingCommand.actions.length > 0) {
          const action = pendingCommand.actions[0];

          switch (action.type) {
            case 'add_assignment':
              confirmationMessage = executionResult.assignmentName
                ? `Assignment ${executionResult.assignmentName} has been created.`
                : 'Assignment created successfully.';
              break;

            case 'change_assignment':
              confirmationMessage = 'Assignment updated successfully.';
              break;

            case 'cancel_assignment':
              confirmationMessage = 'Assignment cancelled.';
              break;

            case 'confirm_email':
              confirmationMessage = 'Email sent successfully.';
              break;

            case 'confirm_text':
              confirmationMessage = 'Text message sent.';
              break;

            case 'confirm_call':
              confirmationMessage = 'Call initiated.';
              break;

            case 'emergency_dispatch':
              confirmationMessage = 'Emergency dispatch activated.';
              break;

            case 'missing_key_protocol':
              confirmationMessage = 'Missing key protocol initiated.';
              break;

            case 'check_covers':
              confirmationMessage = executionResult.coverStatus
                ? `Cover check complete. ${executionResult.coverStatus}`
                : 'Cover check complete.';
              break;

            case 'navigate':
              confirmationMessage = `Navigating to ${action.screen}.`;
              break;

            default:
              // Use the execution result message or generic success
              confirmationMessage = executionResult.message || 'Command executed successfully.';
              break;
          }
        }

        setAiResponse(confirmationMessage);

        // 🔊 Speak execution result with specific confirmation
        await speakResponse(confirmationMessage);

        // Log the execution result
        await logVoiceIntent({
          transcription: pendingCommand.originalInput,
          parsedIntent: 'confirmed_command',
          fulfilled: executionResult.success,
          agentResponse: executionResult.agentResponse,
          executedBy: executionResult.executedBy,
        });
      } else {
        const successMessage = 'Command executed successfully.';
        setAiResponse(successMessage);

        // 🔊 Speak success
        await speakResponse(successMessage);
      }
    } catch (error) {
      logger.error('❌ Error executing command:', error);
      const errorMessage = 'Error executing command. Please try again.';
      setAiResponse(errorMessage);

      // 🔊 Speak error
      await speakResponse(errorMessage);

      // Log the error
      await logVoiceIntent({
        transcription: pendingCommand.originalInput,
        parsedIntent: 'command_error',
        fulfilled: false,
        error: error.message,
      });
    } finally {
      setIsProcessing(false);
      setPendingCommand(null);
    }
  };

  const handleCancelCommand = async () => {
    setShowConfirmation(false);
    setPendingCommand(null);
    const cancelMessage = 'Command cancelled.';
    setAiResponse(cancelMessage);

    // 🔊 Speak cancellation
    await speakResponse(cancelMessage);
  };

  const handleEditCommand = async editedText => {
    if (!editedText.trim()) {
      return;
    }

    setShowConfirmation(false);
    setIsProcessing(true);

    try {
      // Reprocess the edited command
      const voiceResponse = await ODVIntelligenceService.processNaturalLanguage(
        editedText,
        {interface: 'voice'},
      );

      if (voiceResponse.requiresConfirmation) {
        // Show confirmation again with new data
        const commandData = {
          originalInput: editedText,
          message: voiceResponse.message,
          confidence:
            voiceResponse.confidence || voiceResponse.analysis?.confidence || 0,
          extractedEntities:
            voiceResponse.extractedEntities ||
            voiceResponse.analysis?.entities ||
            {},
          agentRequired: voiceResponse.agentRequired,
          actions: voiceResponse.actions,
          urgency: voiceResponse.extractedEntities?.urgency || 'normal',
        };

        setPendingCommand(commandData);
        setShowConfirmation(true);
      } else {
        // Execute immediately
        setAiResponse(voiceResponse.message);

        if (voiceResponse.actions) {
          voiceResponse.actions.forEach(action => {
            if (action.type === 'navigate') {
              navigation.navigate(action.screen, action.params);
            }
          });
        }
      }
    } catch (error) {
      logger.error('Error reprocessing edited command:', error);
      setAiResponse('Error processing edited command.');
    } finally {
      setIsProcessing(false);
      setPendingCommand(null);
    }
  };

  /**
   * Handle thumbs up/down feedback for learning
   */
  const handleFeedback = async (wasCorrect) => {
    if (!pendingCommand?.patternKey) {
      logger.warn('⚠️ No pattern key for feedback');
      return;
    }

    try {
      // Record feedback
      await voiceConfidenceService.recordFeedback(
        pendingCommand.patternKey,
        wasCorrect,
        {
          type: pendingCommand.command,
          command: pendingCommand.command,
        }
      );

      logger.debug(wasCorrect ? '👍 Positive feedback recorded' : '👎 Negative feedback recorded');

      // Provide haptic feedback
      Vibration.vibrate(wasCorrect ? [50] : [50, 50, 50]);

      // Close modal and execute if thumbs up
      if (wasCorrect) {
        await handleConfirmCommand();
      } else {
        // Thumbs down - cancel and let user try again
        await handleCancelCommand();
      }
    } catch (error) {
      logger.error('❌ Error recording feedback:', error);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.buttonContainer}>
        <PTTButton
          onPressIn={handlePressIn}
          onPressOut={handleRelease}
          aiMode="opal" // <- Activate Opal Shimmer
          listening={isListening || isProcessing} // <- Adjust animation speed
        />
      </View>

      <VoiceConfirmationModal
        visible={showConfirmation}
        voiceCommand={pendingCommand}
        onConfirm={handleConfirmCommand}
        onCancel={handleCancelCommand}
        onEdit={handleEditCommand}
        onFeedback={handleFeedback}
        onClose={() => setShowConfirmation(false)}
      />

      {/* Response container removed - voice feedback will be audio only */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'flex-start',
    width: '100%',
    height: '100%',
  },
  buttonContainer: {
    position: 'absolute',
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    width: 88,
    height: 88,
  },
  // Response container styles removed - no visual feedback needed
});
