/**
 * Seed Doug's Wallet Demo Data
 * Creates pending assignments with luxury green/gold vibes
 * Email: doug@opendoorvalet.com
 */

// Use the existing app's Supabase configuration
const { supabase } = require('../utils/supabase');

async function seedDougWalletDemo() {
  console.log('🎯 Seeding Doug\'s Wallet Demo Data...');

  try {
    // 1. Find or create Doug's valet profile
    let { data: doug, error: dougError } = await supabase
      .from('valets')
      .select('*')
      .eq('email', 'doug@opendoorvalet.com')
      .single();

    if (dougError || !doug) {
      console.log('Creating Doug\'s valet profile...');
      const { data: newDoug, error: createError } = await supabase
        .from('valets')
        .insert({
          first_name: 'Doug',
          last_name: 'ODV',
          email: 'doug@opendoorvalet.com',
          phone: '+1-555-ODV-DEMO',
          status: 'active',
          level: 15,
          total_xp: 2500,
          total_earnings: 0,
          cash_tips: 0,
          card_tips: 0,
          hire_date: '2024-01-01',
          position: 'Senior Valet',
          department: 'Operations'
        })
        .select()
        .single();

      if (createError) {
        throw createError;
      }
      doug = newDoug;
    }

    console.log(`✅ Doug's valet profile ready: ${doug.id}`);

    // 2. Give Doug a PRO badge (70/30 split)
    const { error: badgeError } = await supabase
      .from('badge_assignments')
      .upsert({
        user_id: doug.id,
        badge_id: 'pro-valet-badge',
        status: 'active',
        earned_at: new Date().toISOString(),
        metadata: {
          tier: 3,
          breaking_bread_percentage: 0.70,
          demo_account: true
        }
      });

    if (badgeError) {
      console.warn('Badge assignment warning:', badgeError);
    }

    // 3. Create luxury clients
    const clients = [
      {
        name: 'Tesla Showroom Austin',
        location: 'Downtown Austin',
        type: 'automotive_luxury',
        payout_method: 'dots'
      },
      {
        name: 'BMW Experience Center',
        location: 'The Domain',
        type: 'automotive_luxury', 
        payout_method: 'dots'
      },
      {
        name: 'Mercedes-Benz Gallery',
        location: 'South Austin',
        type: 'automotive_luxury',
        payout_method: 'dots'
      },
      {
        name: 'Porsche Austin',
        location: 'North Austin',
        type: 'automotive_luxury',
        payout_method: 'dots'
      }
    ];

    const clientIds = [];
    for (const client of clients) {
      const { data: existingClient } = await supabase
        .from('clients')
        .select('id')
        .eq('name', client.name)
        .single();

      if (existingClient) {
        clientIds.push(existingClient.id);
      } else {
        const { data: newClient, error: clientError } = await supabase
          .from('clients')
          .insert(client)
          .select('id')
          .single();

        if (clientError) {
          console.warn(`Client creation warning for ${client.name}:`, clientError);
        } else {
          clientIds.push(newClient.id);
        }
      }
    }

    console.log(`✅ Created ${clientIds.length} luxury clients`);

    // 4. Create pending assignments with LUXURY MONEY
    const assignments = [
      {
        valet_id: doug.id,
        client_id: clientIds[0],
        shift_date: '2025-10-20',
        actual_start_time: '2025-10-20T10:00:00Z',
        actual_end_time: '2025-10-20T18:00:00Z',
        hours_worked: 8,
        scheduled_hours: 8,
        status: 'approved', // READY FOR PAYOUT!
        service_type: 'paid_valet',
        base_rate: 30,
        total_earnings: 240,
        valet_earnings: 168, // 70% of $240
        valet_payout: 168,
        tips: 35, // Cash tips
        cc_tips: 45, // Card tips
        approved_for_payout: true,
        valet_payout_status: 'approved',
        completed_at: '2025-10-20T18:00:00Z'
      },
      {
        valet_id: doug.id,
        client_id: clientIds[1],
        shift_date: '2025-10-21',
        actual_start_time: '2025-10-21T12:00:00Z',
        actual_end_time: '2025-10-21T20:00:00Z',
        hours_worked: 8,
        scheduled_hours: 8,
        status: 'approved',
        service_type: 'curbside_sales',
        base_rate: 35,
        total_earnings: 280,
        valet_earnings: 196, // 70% of $280
        valet_payout: 196,
        tips: 50,
        cc_tips: 30,
        approved_for_payout: true,
        valet_payout_status: 'approved',
        completed_at: '2025-10-21T20:00:00Z'
      },
      {
        valet_id: doug.id,
        client_id: clientIds[2],
        shift_date: '2025-10-22',
        actual_start_time: '2025-10-22T09:00:00Z',
        actual_end_time: '2025-10-22T17:00:00Z',
        hours_worked: 8,
        scheduled_hours: 8,
        status: 'completed',
        service_type: 'paid_valet',
        base_rate: 32,
        total_earnings: 256,
        valet_earnings: 179.2, // 70% of $256
        valet_payout: 179.2,
        tips: 25,
        cc_tips: 40,
        approved_for_payout: false,
        valet_payout_status: 'pending',
        completed_at: '2025-10-22T17:00:00Z'
      },
      {
        valet_id: doug.id,
        client_id: clientIds[3],
        shift_date: '2025-10-23',
        actual_start_time: '2025-10-23T11:00:00Z',
        actual_end_time: '2025-10-23T19:00:00Z',
        hours_worked: 8,
        scheduled_hours: 8,
        status: 'approved',
        service_type: 'paid_valet',
        base_rate: 28,
        total_earnings: 224,
        valet_earnings: 156.8, // 70% of $224
        valet_payout: 156.8,
        tips: 40,
        cc_tips: 35,
        approved_for_payout: true,
        valet_payout_status: 'approved',
        completed_at: '2025-10-23T19:00:00Z'
      }
    ];

    // Delete existing demo assignments
    await supabase
      .from('assignments')
      .delete()
      .eq('valet_id', doug.id);

    // Insert new assignments
    const { data: createdAssignments, error: assignmentError } = await supabase
      .from('assignments')
      .insert(assignments)
      .select();

    if (assignmentError) {
      throw assignmentError;
    }

    console.log(`✅ Created ${createdAssignments.length} luxury assignments`);

    // 5. Calculate totals
    const approvedAssignments = assignments.filter(a => a.valet_payout_status === 'approved');
    const totalPending = approvedAssignments.reduce((sum, a) => 
      sum + a.valet_earnings + a.tips + a.cc_tips, 0
    );

    console.log('\n🎉 DOUG\'S LUXURY WALLET DEMO READY!');
    console.log('=====================================');
    console.log(`👤 Valet: Doug ODV (${doug.email})`);
    console.log(`🏆 Level: ${doug.level} | XP: ${doug.total_xp}`);
    console.log(`💰 Total Pending: $${totalPending.toFixed(2)}`);
    console.log(`📋 Ready Assignments: ${approvedAssignments.length}`);
    console.log(`🎯 Badge Tier: PRO (70/30 split)`);
    console.log('\n💸 CASHOUT OPTIONS:');
    console.log(`   🔥 Instant: $${(totalPending * 0.78).toFixed(2)} (22% fee)`);
    console.log(`   🚀 Express: $${(totalPending * 0.82).toFixed(2)} (18% fee) - POPULAR`);
    console.log(`   ✅ NET 12:  $${totalPending.toFixed(2)} (0% fee) - RECOMMENDED`);
    console.log('\n🎨 LUXURY GREEN & GOLD VIBES ACTIVATED!');

  } catch (error) {
    console.error('❌ Error seeding Doug\'s wallet demo:', error);
    throw error;
  }
}

// Run the seeding
if (require.main === module) {
  seedDougWalletDemo()
    .then(() => {
      console.log('\n✅ Demo seeding complete!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Demo seeding failed:', error);
      process.exit(1);
    });
}

module.exports = { seedDougWalletDemo };
