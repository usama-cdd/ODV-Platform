/**
 * SoundService - Manage app sound effects
 * Handles playback of alert sounds like the car honk for returning guests
 */

import Sound from 'react-native-sound';
import {Vibration} from 'react-native';
import logger from '../utils/logger/LoggerService.js';

// Enable playback in silence mode
Sound.setCategory('Playback');

class SoundService {
  constructor() {
    this.sounds = {};
    this.isInitialized = false;
  }

  /**
   * Initialize sound files
   */
  initialize() {
    if (this.isInitialized) return;

    try {
      // Load honk sound (for returning guests)
      this.sounds.honk = new Sound('honk.wav', Sound.MAIN_BUNDLE, (error) => {
        if (error) {
          logger.error('Failed to load honk sound:', error);
          return;
        }
        logger.debug('✅ Honk sound loaded successfully');
      });

      // Ticket created sound - Uses coin sound from gamification (loaded below)
      // Reference will be set after gamification sounds load

      // Load laser scan sound (for license plate scanning)
      this.sounds.scannerPing = new Sound('laser_scan.wav', Sound.MAIN_BUNDLE, (error) => {
        if (error) {
          logger.error('Failed to load laser scan sound:', error);
          return;
        }
        logger.debug('✅ Laser scan sound loaded successfully');
      });

      // Load plate detected sound (for successful scan)
      this.sounds.plateDetected = new Sound('success_chime.mp3', Sound.MAIN_BUNDLE, (error) => {
        if (error) {
          logger.error('Failed to load plate detected sound:', error);
          return;
        }
        logger.debug('✅ Plate detected sound loaded successfully');
      });

      // Load success chime (for AI field detection)
      this.sounds.successChime = new Sound('success.wav', Sound.MAIN_BUNDLE, (error) => {
        if (error) {
          logger.error('Failed to load success chime sound:', error);
          return;
        }
        logger.debug('✅ Success chime sound loaded successfully');
      });

      // 🎮 GAMIFICATION SOUNDS - Mario-style feedback
      // Coin sound - XP earned (every action)
      this.sounds.coin = new Sound('gamification_smb_coin.wav', Sound.MAIN_BUNDLE, (error) => {
        if (error) {
          logger.warn('Gamification coin sound not available', error);
          return;
        }
        logger.debug('🪙 Coin sound loaded');
      });

      // 1-up sound - Level up milestone
      this.sounds.levelUp = new Sound('gamification_smb_1up.wav', Sound.MAIN_BUNDLE, (error) => {
        if (error) {
          logger.warn('Gamification 1-up sound not available', error);
          return;
        }
        logger.debug('⬆️ Level up sound loaded');
      });

      // Powerup sound - Badge earned
      this.sounds.badgeEarned = new Sound('gamification_smb_powerup.wav', Sound.MAIN_BUNDLE, (error) => {
        if (error) {
          logger.warn('Gamification powerup sound not available', error);
          return;
        }
        logger.debug('⭐ Badge earned sound loaded');
      });

      // Stage clear - Shift complete with high rating (flagpole sound)
      this.sounds.shiftComplete = new Sound('gamification_smb_flagpole.wav', Sound.MAIN_BUNDLE, (error) => {
        if (error) {
          logger.warn('Gamification stage clear sound not available', error);
          return;
        }
        logger.debug('🎯 Shift complete sound loaded');
      });

      // Stomp - Quick task complete
      this.sounds.taskComplete = new Sound('gamification_smb_stomp.wav', Sound.MAIN_BUNDLE, (error) => {
        if (error) {
          logger.warn('Gamification stomp sound not available', error);
          return;
        }
        logger.debug('✅ Task complete sound loaded');
      });

      // Fireworks - Major achievement
      this.sounds.achievement = new Sound('gamification_smb_fireworks.wav', Sound.MAIN_BUNDLE, (error) => {
        if (error) {
          logger.warn('Gamification fireworks sound not available', error);
          return;
        }
        logger.debug('🎆 Achievement sound loaded');
      });

      // Brick smash - Decline/negative action
      this.sounds.brickSmash = new Sound('gamification_smb_breakblock.wav', Sound.MAIN_BUNDLE, (error) => {
        if (error) {
          logger.warn('Gamification brick smash sound not available', error);
          return;
        }
        logger.debug('🧱 Brick smash sound loaded');
      });

      // Fireball - Action whoosh sound for GSEAT button
      this.sounds.fireball = new Sound('gamification_smb_fireball.wav', Sound.MAIN_BUNDLE, (error) => {
        if (error) {
          logger.warn('Gamification fireball sound not available', error);
          return;
        }
        logger.debug('🔥 Fireball sound loaded');
      });

      this.isInitialized = true;
    } catch (error) {
      logger.error('Error initializing sound service:', error);
    }
  }

  /**
   * Play honk sound with vibration
   * Double honk for returning guests: HONK HONK!
   */
  playHonkHonk() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      // Play first honk at MAX VOLUME
      if (this.sounds.honk) {
        this.sounds.honk.setVolume(1.0); // Maximum volume
        this.sounds.honk.play((success) => {
          if (!success) {
            logger.error('Failed to play honk sound');
          }
        });

        // Play second honk after 500ms
        setTimeout(() => {
          if (this.sounds.honk) {
            this.sounds.honk.setVolume(1.0); // Maximum volume
            this.sounds.honk.play();
          }
        }, 500);
      }

      // Vibrate in honk pattern: BUZZ BUZZ (double honk)
      // Pattern: [wait, vibrate, wait, vibrate]
      Vibration.vibrate([0, 300, 200, 300]);

      logger.debug('🚗 HONK HONK! Guest returning alert played');
    } catch (error) {
      logger.error('Error playing honk honk:', error);
    }
  }

  /**
   * Play voice announcement for vehicle request
   * Uses ElevenLabs voice synthesis for natural speech
   * @param {Object} ticket - Ticket data
   * @param {boolean} useVoice - If true, use voice announcement; if false, use honk
   */
  async playVehicleRequestAnnouncement(ticket, useVoice = false) {
    try {
      if (useVoice) {
        // Import ElevenLabs service dynamically
        const ElevenLabsVoiceService = require('./voice/ElevenLabsVoiceService').default;

        // Build announcement text
        const vehicleInfo = ticket.vehicle_make && ticket.vehicle_model
          ? `${ticket.vehicle_make} ${ticket.vehicle_model}`
          : ticket.vehicle || 'vehicle';

        const parkingInfo = ticket.parking_location || 'the lot';
        const spotInfo = ticket.parking_spot ? ` spot ${ticket.parking_spot}` : '';
        const ticketNum = ticket.ticket_number || ticket.id?.substring(0, 8);

        const announcement = `Vehicle request. ${vehicleInfo}, ticket number ${ticketNum}, parked at ${parkingInfo}${spotInfo}.`;

        logger.info('🎤 Playing voice announcement:', announcement);

        // Play voice announcement
        await ElevenLabsVoiceService.speak(announcement, 'opal', {
          priority: 'high',
          interrupt: true
        });

        // Gentle vibration for voice mode
        Vibration.vibrate(200);
      } else {
        // Fallback to classic honk honk with STRONG vibration
        logger.info('🚨 VEHICLE REQUEST - Playing alert with vibration');

        // STRONG vibration pattern: [wait, vibrate, wait, vibrate, wait, vibrate]
        // This creates 3 strong buzzes
        Vibration.vibrate([0, 400, 200, 400, 200, 400]);

        // Play honk honk sound
        this.playHonkHonk();
      }
    } catch (error) {
      logger.error('Error playing vehicle request announcement:', error);
      // Fallback to honk if voice fails
      this.playHonkHonk();
    }
  }

  /**
   * Play single honk
   */
  playHonk() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.honk) {
        this.sounds.honk.play((success) => {
          if (!success) {
            logger.error('Failed to play honk sound');
          }
        });
      }

      // Single vibration
      Vibration.vibrate(300);

      logger.debug('🚗 HONK! Alert played');
    } catch (error) {
      logger.error('Error playing honk:', error);
    }
  }

  /**
   * Play urgent peep-peep-peep for overdue vehicle requests
   * Triple short beeps with persistent vibration
   */
  playUrgentPeep() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      // Play three quick honks (higher pitch effect by reducing gaps)
      if (this.sounds.honk) {
        // First peep
        this.sounds.honk.play((success) => {
          if (!success) {
            logger.error('Failed to play peep 1');
          }
        });

        // Second peep after 250ms
        setTimeout(() => {
          if (this.sounds.honk) {
            this.sounds.honk.play();
          }
        }, 250);

        // Third peep after 500ms
        setTimeout(() => {
          if (this.sounds.honk) {
            this.sounds.honk.play();
          }
        }, 500);
      }

      // Urgent vibration pattern: PEEP PEEP PEEP (triple buzz)
      // Pattern: [wait, vibrate, wait, vibrate, wait, vibrate]
      Vibration.vibrate([0, 200, 100, 200, 100, 200]);

      logger.debug('⚠️ PEEP PEEP PEEP! Urgent overdue alert played');
    } catch (error) {
      logger.error('Error playing urgent peep:', error);
    }
  }

  /**
   * Start persistent vibration for critical alerts
   * Vibrates continuously until stopped
   */
  startPersistentVibration() {
    try {
      // Infinite vibration pattern: [vibrate, pause, vibrate, pause, ...]
      // Pattern repeats indefinitely with true parameter
      Vibration.vibrate([0, 500, 500], true);
      logger.debug('📳 Persistent vibration started');
    } catch (error) {
      logger.error('Error starting persistent vibration:', error);
    }
  }

  /**
   * Play ticket created sound - Mario coin! 🪙
   * XP earned when creating a ticket
   */
  playTicketCreated() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      // Use Mario coin sound for ticket creation
      if (this.sounds.coin) {
        // Check if sound is loaded before playing
        if (!this.sounds.coin.isLoaded()) {
          logger.warn('Coin sound not yet loaded, waiting...');
          // Try again after a short delay
          setTimeout(() => {
            if (this.sounds.coin && this.sounds.coin.isLoaded()) {
              this.sounds.coin.setVolume(1.0);
              this.sounds.coin.play((success) => {
                if (!success) {
                  logger.error('Failed to play ticket created coin sound');
                } else {
                  logger.debug('🪙 Ding! Ticket created');
                }
              });
            }
          }, 100);
          return;
        }

        // Sound is loaded, play it
        this.sounds.coin.setVolume(1.0);
        this.sounds.coin.play((success) => {
          if (!success) {
            logger.error('Failed to play ticket created coin sound');
          } else {
            logger.debug('🪙 Ding! Ticket created');
          }
        });
      } else {
        logger.warn('Coin sound not available for ticket creation');
      }
    } catch (error) {
      logger.error('Error playing ticket created sound:', error);
    }
  }

  /**
   * Play scanner ping sound
   * Subtle radar/sonar beep for active scanning
   */
  playScannerPing() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.scannerPing) {
        this.sounds.scannerPing.play((success) => {
          if (!success) {
            logger.error('Failed to play scanner ping sound');
          }
        });
      }

      logger.debug('📡 Scanner ping played');
    } catch (error) {
      logger.error('Error playing scanner ping:', error);
    }
  }

  /**
   * Play plate detected sound with haptic feedback
   * Satisfying success chime + vibration when license plate is detected
   */
  playPlateDetected() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.plateDetected) {
        this.sounds.plateDetected.play((success) => {
          if (!success) {
            logger.error('Failed to play plate detected sound');
          }
        });
      }

      // Success vibration pattern: Double tap
      // Pattern: [wait, vibrate, wait, vibrate]
      Vibration.vibrate([0, 100, 100, 100]);

      logger.debug('✅ Plate detected sound played');
    } catch (error) {
      logger.error('Error playing plate detected sound:', error);
    }
  }

  /**
   * Play success chime
   * Quick satisfying chime for AI field detection (plate, make, model, color)
   */
  playSuccessChime() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.successChime) {
        this.sounds.successChime.play((success) => {
          if (!success) {
            logger.error('Failed to play success chime');
          }
        });
      }

      logger.debug('✨ Success chime played');
    } catch (error) {
      logger.error('Error playing success chime:', error);
    }
  }

  // ============================================
  // 🎮 GAMIFICATION SOUND METHODS
  // ============================================

  /**
   * Play coin sound - XP earned
   * Usage: Every assignment completion, ticket created, task done
   */
  playCoin() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.coin) {
        this.sounds.coin.play((success) => {
          if (!success) {
            logger.warn('Failed to play coin sound');
          }
        });
        logger.debug('🪙 Coin! XP earned');
      }
    } catch (error) {
      logger.error('Error playing coin sound:', error);
    }
  }

  /**
   * Play parking confirmation sound
   * Usage: When valet parks a vehicle (pin dropped on map)
   */
  playParkingSound() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.coin) {
        this.sounds.coin.setVolume(0.8); // Slightly quieter than alerts
        this.sounds.coin.play((success) => {
          if (!success) {
            logger.warn('Failed to play parking sound');
          }
        });
        logger.debug('🅿️🪙 Vehicle parked! Coin sound played');
      }

      // Quick satisfying vibration
      Vibration.vibrate(100);
    } catch (error) {
      logger.error('Error playing parking sound:', error);
    }
  }

  /**
   * Play level up sound - Major milestone
   * Usage: Valet reaches new level (e.g., Level 5 → Level 6)
   */
  playLevelUp() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.levelUp) {
        this.sounds.levelUp.play((success) => {
          if (!success) {
            logger.warn('Failed to play level up sound');
          }
        });

        // Celebratory vibration pattern
        Vibration.vibrate([0, 100, 50, 100, 50, 100]);

        logger.debug('⬆️ LEVEL UP! New level reached');
      }
    } catch (error) {
      logger.error('Error playing level up sound:', error);
    }
  }

  /**
   * Play badge earned sound - New badge unlocked
   * Usage: First ticket, 10 tickets in a day, VIP master, etc.
   */
  playBadgeEarned() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.badgeEarned) {
        this.sounds.badgeEarned.play((success) => {
          if (!success) {
            logger.warn('Failed to play badge earned sound');
          }
        });

        // Badge earned vibration
        Vibration.vibrate([0, 150, 100, 150]);

        logger.debug('⭐ Badge earned!');
      }
    } catch (error) {
      logger.error('Error playing badge earned sound:', error);
    }
  }

  /**
   * Play shift complete sound - Assignment finished with high rating
   * Usage: End of shift with 4+ star rating
   */
  playShiftComplete() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.shiftComplete) {
        this.sounds.shiftComplete.play((success) => {
          if (!success) {
            logger.warn('Failed to play shift complete sound');
          }
        });

        // Victory vibration pattern
        Vibration.vibrate([0, 200, 100, 200, 100, 200]);

        logger.debug('🎯 Shift complete! Stage cleared');
      }
    } catch (error) {
      logger.error('Error playing shift complete sound:', error);
    }
  }

  /**
   * Play task complete sound - Quick action completed
   * Usage: Photo captured, license plate scanned, quick task done
   */
  playTaskComplete() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.taskComplete) {
        this.sounds.taskComplete.play((success) => {
          if (!success) {
            logger.warn('Failed to play task complete sound');
          }
        });

        logger.debug('✅ Task complete!');
      }
    } catch (error) {
      logger.error('Error playing task complete sound:', error);
    }
  }

  /**
   * Play achievement sound - Major accomplishment
   * Usage: 10 badges in one day, 100th ticket, VIP customer served
   */
  playAchievement() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.achievement) {
        this.sounds.achievement.play((success) => {
          if (!success) {
            logger.warn('Failed to play achievement sound');
          }
        });

        // Epic achievement vibration
        Vibration.vibrate([0, 100, 50, 100, 50, 100, 50, 300]);

        logger.debug('🎆 ACHIEVEMENT UNLOCKED!');
      }
    } catch (error) {
      logger.error('Error playing achievement sound:', error);
    }
  }

  /**
   * Play brick smash sound - Decline/negative action
   * Usage: Assignment declined, shift dropped, negative action
   */
  playBrickSmash() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.brickSmash) {
        this.sounds.brickSmash.play((success) => {
          if (!success) {
            logger.warn('Failed to play brick smash sound');
          }
        });

        // Decline vibration pattern - single solid buzz
        Vibration.vibrate(200);

        logger.debug('🧱 Brick smash!');
      }
    } catch (error) {
      logger.error('Error playing brick smash sound:', error);
    }
  }

  /**
   * Play fireball sound - Action whoosh for GSEAT button 🔥
   * Usage: When submitting ticket with GSEAT button
   */
  playSplash() {
    try {
      if (!this.isInitialized) {
        this.initialize();
      }

      if (this.sounds.fireball) {
        this.sounds.fireball.play((success) => {
          if (!success) {
            logger.warn('Failed to play fireball sound');
          }
        });

        logger.debug('🔥 FIREBALL! GSEAT button pressed');
      }
    } catch (error) {
      logger.error('Error playing fireball sound:', error);
    }
  }

  /**
   * Stop all sounds and vibrations
   */
  stopAll() {
    try {
      Object.values(this.sounds).forEach(sound => {
        if (sound && sound.stop) {
          sound.stop();
        }
      });
      Vibration.cancel();
      logger.debug('🔇 All sounds and vibrations stopped');
    } catch (error) {
      logger.error('Error stopping sounds:', error);
    }
  }

  /**
   * Release all sounds (cleanup)
   */
  release() {
    try {
      Object.values(this.sounds).forEach(sound => {
        if (sound && sound.release) {
          sound.release();
        }
      });
      this.sounds = {};
      this.isInitialized = false;
    } catch (error) {
      logger.error('Error releasing sounds:', error);
    }
  }
}

export default new SoundService();
