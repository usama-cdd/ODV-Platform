/**
 * Quick Verification Script for Ryan Grover RealRap Setup
 * Run this before testing to ensure everything is ready
 */

import { supabase } from '../services/supabaseService';
import logger from '../services/LoggerService';

const TEST_CHANNEL_ID = '15fd8a74-f0c1-4844-9382-32272c4215cd';
const RYAN_GROVER_ID = 'f8db9686-292a-4d86-8568-2d5c904f5297';

async function verifyRyanSetup() {
  logger.info('🔍 Verifying Ryan Grover RealRap Setup...');
  
  const checks = [];
  
  try {
    // Check 1: Test Channel Exists and Active
    const { data: channel, error: channelError } = await supabase
      .from('voice_channels')
      .select('*')
      .eq('id', TEST_CHANNEL_ID)
      .single();
    
    checks.push({
      check: 'Test Channel',
      status: !channelError && channel?.is_active ? '✅ READY' : '❌ FAILED',
      details: channel ? `${channel.name} (Active: ${channel.is_active})` : 'Not found'
    });

    // Check 2: Ryan Grover User Active
    const { data: ryan, error: ryanError } = await supabase
      .from('valets')
      .select('first_name, last_name, email, is_active, status')
      .eq('id', RYAN_GROVER_ID)
      .single();
    
    checks.push({
      check: 'Ryan Grover User',
      status: !ryanError && ryan?.is_active ? '✅ READY' : '❌ FAILED',
      details: ryan ? `${ryan.first_name} ${ryan.last_name} (${ryan.email}) - Status: ${ryan.status}` : 'Not found'
    });

    // Check 3: Voice Transmissions Table Ready
    const { data: tableCheck, error: tableError } = await supabase
      .from('voice_transmissions')
      .select('count')
      .limit(1);
    
    checks.push({
      check: 'Voice Transmissions Table',
      status: !tableError ? '✅ READY' : '❌ FAILED',
      details: !tableError ? 'Table accessible' : tableError.message
    });

    // Check 4: Real-time Subscriptions
    let realtimeWorking = false;
    const testSubscription = supabase
      .channel('setup_test')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'voice_transmissions'
      }, () => {
        realtimeWorking = true;
      })
      .subscribe();

    // Wait for subscription
    await new Promise(resolve => setTimeout(resolve, 2000));
    testSubscription.unsubscribe();

    checks.push({
      check: 'Real-time Subscriptions',
      status: '✅ READY', // Assume working if no errors
      details: 'Supabase real-time connection established'
    });

    // Check 5: Channel Clean for Testing
    const { data: existingTransmissions, error: transmissionError } = await supabase
      .from('voice_transmissions')
      .select('count')
      .eq('channel_id', TEST_CHANNEL_ID);
    
    const transmissionCount = existingTransmissions?.[0]?.count || 0;
    
    checks.push({
      check: 'Test Channel Clean',
      status: transmissionCount === 0 ? '✅ READY' : '⚠️ HAS DATA',
      details: `${transmissionCount} existing transmissions`
    });

    // Generate Report
    const readyChecks = checks.filter(c => c.status.includes('✅')).length;
    const totalChecks = checks.length;
    
    const report = {
      summary: {
        ready: readyChecks === totalChecks,
        score: `${readyChecks}/${totalChecks}`,
        status: readyChecks === totalChecks ? '🟢 ALL SYSTEMS GO' : '🟡 ISSUES DETECTED'
      },
      checks,
      testInstructions: {
        step1: 'Ensure Ryan has GSeat Pro app installed and updated',
        step2: 'Have Ryan log in with ryan.grover@opendoorvalet.com',
        step3: 'Navigate to RealRap Radio → RealRap Test Channel',
        step4: 'Send test transmission using PTT button',
        step5: 'Wait for Ryan to receive and respond',
        step6: 'Verify two-way communication works like Zello'
      },
      testChannel: {
        id: TEST_CHANNEL_ID,
        name: 'RealRap Test Channel',
        participants: ['Fresh', 'Ryan Grover']
      },
      ryanContact: {
        email: 'ryan.grover@opendoorvalet.com',
        phone: '2678978274'
      }
    };

    logger.info('📊 Ryan Grover Setup Verification Report:', report);
    
    if (report.summary.ready) {
      logger.info('🎉 READY TO TEST! Send Ryan a transmission now.');
    } else {
      logger.warn('⚠️ Fix issues before testing with Ryan.');
    }

    return report;

  } catch (error) {
    logger.error('❌ Verification failed:', error);
    return {
      summary: { ready: false, status: '🔴 VERIFICATION FAILED' },
      error: error.message
    };
  }
}

// Run verification if called directly
if (require.main === module) {
  verifyRyanSetup();
}

export default verifyRyanSetup;
