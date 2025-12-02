// /scripts/initializeVoiceChannels.js
// Script to initialize default voice channels in Firestore

import {db} from '../services/auth/authAdapter';
import { supabase, collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc, onSnapshot } from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';

/**
 * Initialize default voice channels in Firestore
 */
async function initializeVoiceChannels() {
  try {
    logger.debug('🎯 Initializing voice channels in Firestore...');

    const channelsToCreate = [
      {
        id: 'odv-central',
        name: 'ODV Central',
        channelName: 'ODV Central',
        description: 'Main communication channel for all ODV team members',
        active: true,
        priority: 10,
        type: 'public',
        isVoiceAI: false,
        accessBadges: ['real_rap_radio_member', 'cert-valet-base'],
        activeUsers: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        settings: {
          allowAnonymous: false,
          requireBadge: true,
          maxUsers: 100,
          recordTransmissions: true,
        }
      },
      {
        id: 'operations',
        name: 'Operations',
        channelName: 'Operations',
        description: 'Operations team coordination channel',
        active: true,
        priority: 8,
        type: 'restricted',
        isVoiceAI: false,
        accessBadges: ['operations-team', 'supervisor', 'architect-001'],
        activeUsers: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        settings: {
          allowAnonymous: false,
          requireBadge: true,
          maxUsers: 50,
          recordTransmissions: true,
        }
      },
      {
        id: 'supervisors',
        name: 'Supervisors',
        channelName: 'Supervisors',
        description: 'Supervisor coordination channel',
        active: true,
        priority: 7,
        type: 'restricted',
        isVoiceAI: false,
        accessBadges: ['supervisor', 'architect-001'],
        activeUsers: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        settings: {
          allowAnonymous: false,
          requireBadge: true,
          maxUsers: 25,
          recordTransmissions: true,
        }
      },
      {
        id: 'architects',
        name: 'Architects',
        channelName: 'Architects',
        description: 'System architects communication channel',
        active: true,
        priority: 9,
        type: 'restricted',
        isVoiceAI: false,
        accessBadges: ['architect-001'],
        activeUsers: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        settings: {
          allowAnonymous: false,
          requireBadge: true,
          maxUsers: 10,
          recordTransmissions: true,
        }
      },
      {
        id: 'voice-ai',
        name: 'Voice AI',
        channelName: 'Voice AI',
        description: 'AI-powered voice assistant channel',
        active: true,
        priority: 6,
        type: 'ai',
        isVoiceAI: true,
        accessBadges: ['real_rap_radio_member', 'cert-valet-base'],
        activeUsers: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        settings: {
          allowAnonymous: false,
          requireBadge: true,
          maxUsers: 1000,
          recordTransmissions: false,
          aiEnabled: true,
        }
      },
    ];

    const voiceChannelsRef = supabase.from('voice_channels');

    for (const channel of channelsToCreate) {
      const channelRef = doc(voiceChannelsRef, channel.id);
      await await channelRef.upsert(channel, {merge: true}).select().single();
      logger.debug(`✅ Created/updated channel: ${channel.name}`);
    }

    logger.debug('🎉 Voice channels initialization complete!');
    return true;
  } catch (error) {
    logger.error('❌ Error initializing voice channels:', error);
    return false;
  }
}

/**
 * Initialize voice presence collection structure
 */
async function initializeVoicePresence() {
  try {
    logger.debug('🎯 Initializing voice presence collection...');

    // Create a sample presence document to establish the collection structure
    const presenceRef = supabase.from('voice_presence');
    const sampleDoc = doc(presenceRef, 'sample');

    await await sampleDoc.upsert({
      userId: 'sample',
      channelId: 'odv-central',
      displayName: 'Sample User',
      online: false,
      lastActivity: new Date().toISOString().select().single(),
      role: 'valet',
      createdAt: new Date().toISOString(),
    });

    logger.debug('✅ Voice presence collection initialized');
    return true;
  } catch (error) {
    logger.error('❌ Error initializing voice presence:', error);
    return false;
  }
}

/**
 * Initialize voice transmissions collection structure
 */
async function initializeVoiceTransmissions() {
  try {
    logger.debug('🎯 Initializing voice transmissions collection...');

    // Create a sample transmission document to establish the collection structure
    const transmissionsRef = supabase.from('voice_transmissions');
    const sampleDoc = doc(transmissionsRef, 'sample');

    await await sampleDoc.upsert({
      channelId: 'odv-central',
      userId: 'sample',
      userName: 'Sample User',
      duration: 0,
      audioUrl: null,
      transcription: 'Sample transmission',
      timestamp: new Date().toISOString().select().single(),
      type: 'voice',
      processed: false,
    });

    logger.debug('✅ Voice transmissions collection initialized');
    return true;
  } catch (error) {
    logger.error('❌ Error initializing voice transmissions:', error);
    return false;
  }
}

/**
 * Main initialization function
 */
async function initializeVoiceSystem() {
  logger.debug('🚀 Starting voice system initialization...');

  const results = await Promise.allSettled([
    initializeVoiceChannels(),
    initializeVoicePresence(),
    initializeVoiceTransmissions(),
  ]);

  const successful = results.filter(
    result => result.status === 'fulfilled' && result.value,
  ).length;
  const total = results.length;

  logger.debug(
    `📊 Voice system initialization complete: ${successful}/${total} successful`,

  if (successful === total) {
    logger.debug('🎉 All voice system components initialized successfully!');
  } else {
    logger.debug('⚠️ Some components failed to initialize. Check logs above.');
  }

  return successful === total;
}

// Export functions for use in other scripts or manual execution
export {
  initializeVoiceChannels,
  initializeVoicePresence,
  initializeVoiceTransmissions,
  initializeVoiceSystem,
};

// If running directly (not imported), execute the initialization
if (require.main === module) {
  initializeVoiceSystem()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      logger.error('Fatal error during initialization:', error);
      process.exit(1);
    });
}
