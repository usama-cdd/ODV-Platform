/**
 * FloatingPTTButton
 * Floating push-to-talk button that works ABOVE modals
 *
 * Features:
 * - Floats above all content (zIndex: 9999)
 * - Context-aware (knows which modal is open)
 * - Can fill form fields via voice
 * - Draggable positioning
 *
 * Usage:
 *   <FloatingPTTButton />
 *
 * In modals, set context:
 *   screenContextService.setModalContext('TicketCreationModal', {...}, {
 *     vehicleColor: colorInputRef,
 *     vehicleMake: makeInputRef
 *   });
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Animated,
  PanResponder,
  StyleSheet,
  Dimensions,
} from 'react-native';
import PTTButton from './PTTButton';
import OpalVoiceService from '../../services/voice/OpalVoiceService';
import screenContextService from '../../services/voice/ScreenContextService';
import logger from '../../utils/logger/LoggerService';
import { useUser } from '../../contexts/UserContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const FloatingPTTButton = ({ userId, visible = true }) => {
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Get user context for real-time badge/permission updates
  const userContext = useUser();

  // Draggable position
  const pan = useRef(new Animated.ValueXY({
    x: SCREEN_WIDTH - 90,  // Start at right side
    y: SCREEN_HEIGHT - 150, // Near bottom
  })).current;

  // Create pan responder for dragging
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false, // Don't capture immediately
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // Only start dragging if moved more than 5 pixels
        return Math.abs(gestureState.dx) > 5 || Math.abs(gestureState.dy) > 5;
      },
      onPanResponderGrant: () => {
        pan.setOffset({
          x: pan.x._value,
          y: pan.y._value,
        });
      },
      onPanResponderMove: Animated.event(
        [null, { dx: pan.x, dy: pan.y }],
        { useNativeDriver: false }
      ),
      onPanResponderRelease: (evt, gestureState) => {
        pan.flattenOffset();

        // Snap to edges if close
        const finalX = pan.x._value;
        const finalY = pan.y._value;

        // Ensure button stays on screen
        const newX = Math.max(10, Math.min(SCREEN_WIDTH - 90, finalX));
        const newY = Math.max(50, Math.min(SCREEN_HEIGHT - 100, finalY));

        Animated.spring(pan, {
          toValue: { x: newX, y: newY },
          useNativeDriver: false,
        }).start();
      },
    })
  ).current;

  /**
   * Handle PTT press (start recording)
   */
  const handlePressIn = async () => {
    logger.debug('🎤 FloatingPTT: Recording started');
    setListening(true);

    try {
      await OpalVoiceService.startRecording();
    } catch (error) {
      logger.error('FloatingPTT: Start recording error:', error);
      setListening(false);
    }
  };

  /**
   * Handle PTT release (process voice)
   */
  const handlePressOut = async () {
    logger.debug('🎤 FloatingPTT: Recording stopped');
    setListening(false);
    setProcessing(true);

    try {
      const result = await OpalVoiceService.stopRecording();

      if (result.transcription) {
        await processModalVoiceCommand(result.transcription);
      }
    } catch (error) {
      logger.error('FloatingPTT: Process voice error:', error);
    } finally {
      setProcessing(false);
    }
  };

  /**
   * Process voice command with modal context
   */
  const processModalVoiceCommand = async (transcription) => {
    const context = await screenContextService.getFullContext();

    logger.debug('🎭 Processing with modal context:', {
      modal: context.currentModal,
      fields: context.voiceFillableFields?.length || 0,
      transcription,
    });

    // If in a modal with fillable fields, try to map voice to fields
    if (context.currentModal && context.voiceFillableFields?.length > 0) {
      await mapVoiceToFormFields(transcription, context);
    }

    // Also process as regular voice command (might be a command, not just field data)
    // Pass userContext for real-time badge/permission checking
    await OpalVoiceService.processVoiceCommand(
      transcription,
      userContext
    );
  };

  /**
   * Map voice transcription to form fields
   *
   * Examples:
   * - "Red Tesla Model 3" → vehicleColor: Red, vehicleMake: Tesla, vehicleModel: Model 3
   * - "License plate ABC123" → licensePlate: ABC123
   * - "Customer John Smith" → customerName: John Smith
   */
  const mapVoiceToFormFields = async (transcription, context) => {
    const normalized = transcription.toLowerCase();
    let filled = false;

    for (const field of context.voiceFillableFields) {
      const { name, voiceKeys } = field;

      // Check if any voice key matches
      for (const key of voiceKeys) {
        if (normalized.includes(key.toLowerCase())) {
          // Extract value after the key
          const value = extractValueAfterKey(transcription, key);

          if (value) {
            const success = await screenContextService.fillFormField(name, value);

            if (success) {
              filled = true;
              logger.debug(`✅ Filled ${name}: ${value}`);
            }
          }
        }
      }
    }

    // Special case: Full vehicle description
    if (!filled && /\b(car|vehicle|auto)\b/i.test(normalized)) {
      await parseVehicleDescription(transcription);
    }

    return filled;
  };

  /**
   * Extract value after a key phrase
   * Example: "License plate ABC123" → "ABC123"
   */
  const extractValueAfterKey = (text, key) => {
    const regex = new RegExp(`${key}\\s+([\\w\\s-]+)`, 'i');
    const match = text.match(regex);

    if (match && match[1]) {
      return match[1].trim();
    }

    // If key is at start, return everything after
    if (text.toLowerCase().startsWith(key.toLowerCase())) {
      return text.substring(key.length).trim();
    }

    return null;
  };

  /**
   * Parse full vehicle description
   * Example: "Red Tesla Model 3" → color: Red, make: Tesla, model: Model 3
   */
  const parseVehicleDescription = async (text) => {
    // Color detection
    const colors = ['red', 'blue', 'black', 'white', 'silver', 'gray', 'grey', 'green', 'yellow'];
    const colorMatch = colors.find(c => text.toLowerCase().includes(c));

    if (colorMatch) {
      await screenContextService.fillFormField('vehicleColor', colorMatch);
    }

    // Make detection (common brands)
    const makes = ['tesla', 'toyota', 'honda', 'ford', 'chevy', 'bmw', 'mercedes', 'audi', 'lexus'];
    const makeMatch = makes.find(m => text.toLowerCase().includes(m));

    if (makeMatch) {
      await screenContextService.fillFormField('vehicleMake', makeMatch);
    }

    // Try to extract model (word after make)
    if (makeMatch) {
      const makeIndex = text.toLowerCase().indexOf(makeMatch);
      const afterMake = text.substring(makeIndex + makeMatch.length).trim();
      const modelMatch = afterMake.split(' ')[0];

      if (modelMatch && modelMatch.length > 1) {
        await screenContextService.fillFormField('vehicleModel', modelMatch);
      }
    }
  };

  if (!visible) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.floatingContainer,
        {
          transform: [
            { translateX: pan.x },
            { translateY: pan.y },
          ],
        },
      ]}
      {...panResponder.panHandlers}
    >
      <PTTButton
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        aiMode="opal"
        listening={listening}
        processing={processing}
        style={styles.pttButton}
      />

      {/* Visual feedback when in modal context */}
      {screenContextService.currentModal && (
        <View style={styles.modalIndicator}>
          <View style={styles.modalDot} />
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    zIndex: 9999, // Float above EVERYTHING (including modals)
    elevation: 9999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  pttButton: {
    width: 70,
    height: 70,
  },
  modalIndicator: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  modalDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFF',
  },
});

export default FloatingPTTButton;
