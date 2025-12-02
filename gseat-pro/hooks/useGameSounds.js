/**
 * useGameSounds Hook - Easy integration of game sounds in React components
 * Provides convenient methods for playing valet gamification sounds
 */

import { useEffect, useCallback } from 'react';
import GameSoundService from '../services/GameSoundService';
import logger from '../utils/logger/LoggerService';

export const useGameSounds = () => {
  // Initialize sound service when hook is first used
  useEffect(() => {
    GameSoundService.initialize();
    
    return () => {
      // Cleanup is handled by the service singleton
    };
  }, []);

  // ===========================================
  // VEHICLE STATUS SOUNDS
  // ===========================================

  const playParkedSound = useCallback(() => {
    GameSoundService.playParkedSound();
  }, []);

  const playRetrievedSound = useCallback(() => {
    GameSoundService.playRetrievedSound();
  }, []);

  const playReadySound = useCallback(() => {
    GameSoundService.playReadySound();
  }, []);

  const playDeliveredSound = useCallback(() => {
    GameSoundService.playDeliveredSound();
  }, []);

  const playReturnedToParkedSound = useCallback(() => {
    GameSoundService.playReturnedToParkedSound();
  }, []);

  // ===========================================
  // GAMIFICATION SOUNDS
  // ===========================================

  const playXPGainedSound = useCallback((xpAmount) => {
    GameSoundService.playXPGainedSound(xpAmount);
  }, []);

  const playLevelUpSound = useCallback((newLevel) => {
    GameSoundService.playLevelUpSound(newLevel);
  }, []);

  const playBadgeEarnedSound = useCallback((badgeName) => {
    GameSoundService.playBadgeEarnedSound(badgeName);
  }, []);

  const playStreakBonusSound = useCallback((streakCount) => {
    GameSoundService.playStreakBonusSound(streakCount);
  }, []);

  // ===========================================
  // ADDITIONAL GAME SOUNDS
  // ===========================================

  const playTicketCreatedSound = useCallback(() => {
    GameSoundService.playTicketCreatedSound();
  }, []);

  const playAssignmentStartedSound = useCallback(() => {
    GameSoundService.playAssignmentStartedSound();
  }, []);

  const playShiftCompleteSound = useCallback(() => {
    GameSoundService.playShiftCompleteSound();
  }, []);

  const playSuccessSound = useCallback(() => {
    GameSoundService.playSuccessSound();
  }, []);

  const playErrorSound = useCallback(() => {
    GameSoundService.playErrorSound();
  }, []);

  // ===========================================
  // PTT & VOICE INTERACTION SOUNDS
  // ===========================================

  const playOpalActivateSound = useCallback(() => {
    GameSoundService.playOpalActivateSound();
  }, []);

  const playOpalListeningSound = useCallback(() => {
    GameSoundService.playOpalListeningSound();
  }, []);

  const playOpalProcessingSound = useCallback(() => {
    GameSoundService.playOpalProcessingSound();
  }, []);

  const playOpalResponseSound = useCallback(() => {
    GameSoundService.playOpalResponseSound();
  }, []);

  const playRadioPTTOnSound = useCallback(() => {
    GameSoundService.playRadioPTTOnSound();
  }, []);

  const playRadioPTTOffSound = useCallback(() => {
    GameSoundService.playRadioPTTOffSound();
  }, []);

  const playRadioIncomingSound = useCallback(() => {
    GameSoundService.playRadioIncomingSound();
  }, []);

  const playRadioTransmissionEndSound = useCallback(() => {
    GameSoundService.playRadioTransmissionEndSound();
  }, []);

  // ===========================================
  // CONVENIENCE METHODS
  // ===========================================

  /**
   * Play appropriate sound based on vehicle status change
   */
  const playVehicleStatusSound = useCallback((fromStatus, toStatus) => {
    logger.debug(`🎵 Vehicle status change: ${fromStatus} → ${toStatus}`);
    
    switch (toStatus?.toLowerCase()) {
      case 'parked':
        if (fromStatus && fromStatus !== 'pending') {
          playReturnedToParkedSound(); // Returned to parked
        } else {
          playParkedSound(); // Initially parked
        }
        break;
      case 'retrieved':
        playRetrievedSound();
        break;
      case 'ready':
        playReadySound();
        break;
      case 'delivered':
        playDeliveredSound();
        break;
      default:
        logger.debug(`🎵 No sound mapped for status: ${toStatus}`);
    }
  }, [playParkedSound, playRetrievedSound, playReadySound, playDeliveredSound, playReturnedToParkedSound]);

  /**
   * Play sound with XP feedback
   */
  const playActionWithXP = useCallback((actionType, xpGained = 0) => {
    // Play the action sound first
    switch (actionType) {
      case 'park':
        playParkedSound();
        break;
      case 'retrieve':
        playRetrievedSound();
        break;
      case 'ready':
        playReadySound();
        break;
      case 'deliver':
        playDeliveredSound();
        break;
      case 'ticket_created':
        playTicketCreatedSound();
        break;
      default:
        playSuccessSound();
    }

    // Play XP sound after a short delay if XP was gained
    if (xpGained > 0) {
      setTimeout(() => {
        playXPGainedSound(xpGained);
      }, 500);
    }
  }, [playParkedSound, playRetrievedSound, playReadySound, playDeliveredSound, playTicketCreatedSound, playSuccessSound, playXPGainedSound]);

  // ===========================================
  // SETTINGS METHODS
  // ===========================================

  const setSoundsEnabled = useCallback(async (enabled) => {
    await GameSoundService.setEnabled(enabled);
  }, []);

  const setSoundVolume = useCallback(async (volume) => {
    await GameSoundService.setVolume(volume);
  }, []);

  const getSoundSettings = useCallback(() => {
    return GameSoundService.getSettings();
  }, []);

  // ===========================================
  // RETURN HOOK INTERFACE
  // ===========================================

  return {
    // Vehicle Status Sounds
    playParkedSound,
    playRetrievedSound,
    playReadySound,
    playDeliveredSound,
    playReturnedToParkedSound,

    // Gamification Sounds
    playXPGainedSound,
    playLevelUpSound,
    playBadgeEarnedSound,
    playStreakBonusSound,

    // Additional Sounds
    playTicketCreatedSound,
    playAssignmentStartedSound,
    playShiftCompleteSound,
    playSuccessSound,
    playErrorSound,

    // PTT & Voice Interaction Sounds
    playOpalActivateSound,
    playOpalListeningSound,
    playOpalProcessingSound,
    playOpalResponseSound,
    playRadioPTTOnSound,
    playRadioPTTOffSound,
    playRadioIncomingSound,
    playRadioTransmissionEndSound,

    // Convenience Methods
    playVehicleStatusSound,
    playActionWithXP,

    // Settings
    setSoundsEnabled,
    setSoundVolume,
    getSoundSettings
  };
};

export default useGameSounds;
