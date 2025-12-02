/**
 * Create roster badges for Doug's user account
 * Run with: node scripts/createDougRosterBadges.js
 */

const admin = require('firebase-admin');

// Initialize Firebase Admin if not already initialized
if (!admin.apps.length) {
  const serviceAccount = require('../../serviceAccount.json');
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore;

const DOUG_USER_ID = '2QiIf8hgInOH9tISPkbxU0snezv1';

async function createRosterBadge(userId, clientId, clientName) {
  try {
    const badgeId = `roster_${userId}_${clientId}`;

    const badge = {
      id: badgeId,
      type: 'roster',
      category: 'authorization',
      name: `${clientName} Roster`,
      description: `Account certification for ${clientName}`,
      valetId: userId,
      clientId: clientId,
      tier: 'silver',
      track: 'hospitality',
      xp: 50,
      issuedDate: admin.new Date().toISOString(),
      status: 'active',
      metadata: {
        accountCertification: true,
        clientName: clientName,
        clientType: 'standard',
        role: 'admin',
      },
      accessRules: {
        grants: [
          `client:${clientId}:access`,
          `client:${clientId}:schedule:view`,
          `client:${clientId}:assignments:claim`,
        ],
        requiresApproval: false,
      },
    };

    // Save to user's badges subcollection
    await db
      .collection('users')
      .doc(userId)
      .collection('badges')
      .doc(badgeId)
      .set(badge);

    console.log(`✅ Created roster badge for ${clientName}`);
    return true;
  } catch (error) {
    console.error(`❌ Error creating badge for ${clientName}:`, error);
    return false;
  }
}

async function main() {
  console.log('🚀 Creating roster badges for Doug...\n');

  // Sample clients - replace with actual client IDs from your Firestore
  const clients = [
    {id: 'bellagio', name: 'Bellagio'},
    {id: 'aria', name: 'Aria Resort & Casino'},
    {id: 'mgm-grand', name: 'MGM Grand'},
    {id: 'wynn', name: 'Wynn Las Vegas'},
    {id: 'venetian', name: 'The Venetian'},
  ];

  let successCount = 0;

  for (const client of clients) {
    const success = await createRosterBadge(
      DOUG_USER_ID,
      client.id,
      client.name,
    );
    if (success) {
      successCount++;
    }
  }

  console.log(`\n🎉 Created ${successCount}/${clients.length} roster badges`);
  console.log(
    '📱 Now restart your GSeat Pro app to see locations and radio channels!',
  );

  process.exit(0);
}

main().catch(console.error);
