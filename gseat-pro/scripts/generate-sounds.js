#!/usr/bin/env node
/**
 * Generate GSEAT Pro Sound Effects using ElevenLabs Sound Effects API
 * Creates all 22 game and PTT sounds for the mobile app
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const ELEVENLABS_API_KEY = 'sk_cd50e406cdf5ac716ffe22cb4e934aaa6f667cc43f455c5f';
const OUTPUT_DIR = path.join(__dirname, '../android/app/src/main/res/raw');

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Sound definitions with prompts for ElevenLabs
const SOUNDS = [
  // Vehicle Status Sounds
  {
    name: 'park_success',
    prompt: 'Short satisfying success chime, like a car being safely parked. Bright, positive tone. 0.5 seconds.',
    duration: 0.5
  },
  {
    name: 'retrieve_start',
    prompt: 'Quick activation beep, like starting to retrieve a vehicle. Energetic, upbeat. Short and punchy.',
    duration: 0.5
  },
  {
    name: 'vehicle_ready',
    prompt: 'Friendly notification sound, vehicle is ready for pickup. Welcoming, clear.',
    duration: 0.5
  },
  {
    name: 'delivery_complete',
    prompt: 'Triumphant completion sound, successful delivery. Victory chime. 0.6 seconds.',
    duration: 0.6
  },
  {
    name: 'return_parked',
    prompt: 'Gentle completion tone, returning vehicle to parked status. Soft, calm.',
    duration: 0.5
  },

  // Gamification Sounds
  {
    name: 'xp_gained',
    prompt: 'Exciting XP gain sound, video game style experience points earned. Ascending tones, rewarding. 0.5 seconds.',
    duration: 0.5
  },
  {
    name: 'level_up',
    prompt: 'Epic level up fanfare, major achievement unlocked. Grand, celebratory. 1.0 second.',
    duration: 1.0
  },
  {
    name: 'badge_earned',
    prompt: 'Special badge unlocked sound, achievement earned. Sparkly, magical. 0.7 seconds.',
    duration: 0.7
  },
  {
    name: 'streak_bonus',
    prompt: 'Fire streak bonus sound, combo multiplier. Energetic, fast-paced. 0.5 seconds.',
    duration: 0.5
  },

  // Additional Status Sounds
  {
    name: 'ticket_created',
    prompt: 'New ticket created notification. Professional, clear beep.',
    duration: 0.5
  },
  {
    name: 'assignment_started',
    prompt: 'Assignment beginning sound, shift has started. Motivating, upbeat. 0.5 seconds.',
    duration: 0.5
  },
  {
    name: 'shift_complete',
    prompt: 'Shift completion fanfare, workday finished. Satisfying, relaxing. 0.8 seconds.',
    duration: 0.8
  },
  {
    name: 'error_sound',
    prompt: 'Gentle error notification, something went wrong. Non-alarming, informative.',
    duration: 0.5
  },
  {
    name: 'success_chime',
    prompt: 'Generic success chime, operation completed. Clean, simple.',
    duration: 0.5
  },

  // OPAL PTT Sounds (AI Assistant - Soft & Friendly)
  {
    name: 'opal_activate',
    prompt: 'Futuristic AI assistant activation sound, like Siri or Alexa. Soft, welcoming beep.',
    duration: 0.5
  },
  {
    name: 'opal_listening',
    prompt: 'Gentle ambient pulse, AI is listening. Soft white noise, subtle rhythm. 0.5 seconds.',
    duration: 0.5
  },
  {
    name: 'opal_processing',
    prompt: 'AI thinking sound, subtle electronic hum. Gentle beeping like R2-D2 but softer. 0.5 seconds.',
    duration: 0.5
  },
  {
    name: 'opal_response',
    prompt: 'Friendly AI response ready chime. Two-tone boop-beep, pleasant notification.',
    duration: 0.5
  },

  // RealRap Radio PTT Sounds (Walkie-Talkie - Classic & Professional)
  {
    name: 'radio_ptt_on',
    prompt: 'Classic walkie-talkie chirp, radio transmission starting. Sharp, clear kerchunk.',
    duration: 0.5
  },
  {
    name: 'radio_ptt_off',
    prompt: 'Radio squelch sound, transmission ending. Brief static click-off.',
    duration: 0.5
  },
  {
    name: 'radio_incoming',
    prompt: 'Alert beep for incoming radio transmission. Double beep, attention-grabbing.',
    duration: 0.5
  },
  {
    name: 'radio_transmission_end',
    prompt: 'Radio transmission complete tone. Short blip, neutral confirmation.',
    duration: 0.5
  }
];

/**
 * Generate a single sound effect using ElevenLabs API
 */
async function generateSound(sound) {
  return new Promise((resolve, reject) => {
    console.log(`🎵 Generating: ${sound.name}.mp3`);
    console.log(`   Prompt: ${sound.prompt}`);

    const postData = JSON.stringify({
      text: sound.prompt,
      duration_seconds: sound.duration,
      prompt_influence: 0.3
    });

    const options = {
      hostname: 'api.elevenlabs.io',
      port: 443,
      path: '/v1/sound-generation',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': ELEVENLABS_API_KEY,
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      const chunks = [];

      res.on('data', (chunk) => {
        chunks.push(chunk);
      });

      res.on('end', () => {
        if (res.statusCode === 200) {
          const audioBuffer = Buffer.concat(chunks);
          const outputPath = path.join(OUTPUT_DIR, `${sound.name}.mp3`);

          fs.writeFileSync(outputPath, audioBuffer);
          console.log(`   ✅ Saved: ${sound.name}.mp3 (${audioBuffer.length} bytes)`);
          resolve();
        } else {
          const error = Buffer.concat(chunks).toString();
          console.error(`   ❌ Failed: ${sound.name} - ${res.statusCode}`);
          console.error(`   Error: ${error}`);
          reject(new Error(`HTTP ${res.statusCode}: ${error}`));
        }
      });
    });

    req.on('error', (error) => {
      console.error(`   ❌ Request failed: ${sound.name}`);
      console.error(`   Error: ${error.message}`);
      reject(error);
    });

    req.write(postData);
    req.end();
  });
}

/**
 * Generate all sounds with rate limiting
 */
async function generateAllSounds() {
  console.log('🎵 GSEAT Pro Sound Effects Generator');
  console.log('=====================================');
  console.log(`📁 Output directory: ${OUTPUT_DIR}`);
  console.log(`🔊 Generating ${SOUNDS.length} sounds...\n`);

  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < SOUNDS.length; i++) {
    const sound = SOUNDS[i];

    try {
      await generateSound(sound);
      successCount++;

      // Rate limiting: Wait 2 seconds between requests
      if (i < SOUNDS.length - 1) {
        console.log('   ⏳ Waiting 2 seconds (rate limit)...\n');
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    } catch (error) {
      failCount++;
      console.error(`   ⚠️  Skipping ${sound.name} due to error\n`);
    }
  }

  console.log('\n=====================================');
  console.log('🎉 Sound Generation Complete!');
  console.log(`✅ Success: ${successCount}/${SOUNDS.length}`);
  console.log(`❌ Failed: ${failCount}/${SOUNDS.length}`);

  if (successCount > 0) {
    console.log('\n📱 Next steps:');
    console.log('1. Rebuild GSEAT Pro app');
    console.log('2. Enable sounds in GameSoundService.js (set isEnabled = true)');
    console.log('3. Test sound playback!');
  }
}

// Run the generator
generateAllSounds().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});
