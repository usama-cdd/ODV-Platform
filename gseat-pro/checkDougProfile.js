#!/usr/bin/env node

const admin = require('firebase-admin');

// Initialize Firebase Admin
try {
  const serviceAccount = require('./google-services.json');
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: serviceAccount.project_id,
  });
} catch (error) {
  console.error('❌ Error loading service account:', error);
  process.exit(1);
}

const db = admin.firestore;

async function findAndFixDoug() {
  console.log('🔍 Searching for doug@opendoorvalet.com...');

  // Search users collection by email
  const usersQuery = await db
    .collection('users')
    .where('email', '==', 'doug@opendoorvalet.com')
    .get();

  if (usersQuery.empty) {
    console.log('❌ No user found with email doug@opendoorvalet.com');
    return;
  }

  const userDoc = usersQuery.docs[0];
  const userData = userDoc.data;

  console.log('✅ Found profile:', {
    id: userDoc.id,
    email: userData.email,
    name: userData.name,
    role: userData.role,
    badges: userData.badges || [],
    accessLevel: userData.accessLevel,
  });

  // Check if profile needs updating
  const hasArchitectBadge =
    userData.badges && userData.badges.includes('architect');
  const hasCouncilBadge =
    userData.badges && userData.badges.includes('council');
  const isArchitectRole = userData.role === 'architect';
  const needsUpdate =
    !hasArchitectBadge || !hasCouncilBadge || !isArchitectRole;

  if (needsUpdate) {
    console.log('🔧 Updating profile with architect access...');

    const currentBadges = userData.badges || [];
    const architectBadges = [
      'architect',
      'council',
      'garage-all',
      'cert-valet-base',
      'admin-access',
      'full-system-access',
    ];

    const updatedBadges = [...new Set([...currentBadges, ...architectBadges])];

    await db.collection('users').doc(userDoc.id).update({
      role: 'architect',
      badges: updatedBadges,
      accessLevel: 'architect',
      isOwner: true,
      isAdmin: true,
      lastUpdated: admin.new Date().toISOString(),
      updatedBy: 'checkDougProfile_script',
    });

    console.log('✅ Profile updated with badges:', updatedBadges);
  } else {
    console.log('✅ Profile already has architect access');
  }

  console.log('📋 Final profile status:', {
    role: userData.role,
    badges: userData.badges || [],
    accessLevel: userData.accessLevel,
    needsUpdate: needsUpdate,
  });
}

findAndFixDoug()
  .then(() => {
    console.log('✅ Doug profile check completed');
    process.exit(0);
  })
  .catch(error => {
    console.error('❌ Error:', error);
    process.exit(1);
  });
