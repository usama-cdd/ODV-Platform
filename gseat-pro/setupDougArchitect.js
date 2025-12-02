#!/usr/bin/env node

/**
 * Setup Doug as Architect with Maxed Stats
 */

const admin = require('firebase-admin');
const path = require('path');

// Try to find service account in various locations
const possiblePaths = [
  './serviceAccount.json',
  '../serviceAccount.json',
  './google-services.json',
  '../google-services.json',
  './firebase-service-account.json',
  '../firebase-service-account.json',
];

let serviceAccount = null;
for (const filePath of possiblePaths) {
  try {
    serviceAccount = require(filePath);
    console.log(`✅ Found service account at: ${filePath}`);
    break;
  } catch (e) {
    // Continue to next path
  }
}

if (!serviceAccount) {
  // Try to initialize with default credentials or existing app
  try {
    if (admin.apps.length === 0) {
      admin.initializeApp({
        projectId: 'gseat-odv',
      });
    }
    console.log('✅ Using default Firebase credentials');
  } catch (error) {
    console.error(
      '❌ Could not initialize Firebase Admin. Please ensure you have proper credentials.',
    );
    console.log(
      'Set GOOGLE_APPLICATION_CREDENTIALS or place serviceAccount.json in current directory',
    );
    process.exit(1);
  }
} else {
  // Initialize with service account
  try {
    if (admin.apps.length === 0) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: serviceAccount.project_id,
      });
    }
  } catch (error) {
    console.error('❌ Error initializing with service account:', error);
    process.exit(1);
  }
}

const db = admin.firestore;

async function setupDougArchitect() {
  console.log('🏗️ Setting up Doug as Architect with maxed stats...');

  try {
    // Search for Doug's profile
    const usersQuery = await db
      .collection('users')
      .where('email', '==', 'doug@opendoorvalet.com')
      .get();

    let userDocRef;
    let currentData = {};

    if (usersQuery.empty) {
      console.log('❌ No existing profile found, creating new one...');
      // Create a new document with auto-generated ID
      userDocRef = db.collection('users').doc();
    } else {
      const userDoc = usersQuery.docs[0];
      userDocRef = userDoc.ref;
      currentData = userDoc.data;
      console.log('✅ Found existing profile, updating...');
    }

    // Define maxed architect profile
    const maxedArchitectProfile = {
      // Basic Info
      email: 'doug@opendoorvalet.com',
      name: 'Doug (ODV Architect)',
      displayName: 'Doug - Architect',
      role: 'architect',

      // Architect Badges
      badges: [
        'architect',
        'council',
        'garage-all',
        'cert-valet-base',
        'cert-valet-advanced',
        'cert-valet-master',
        'real_rap_radio_member',
        'realrap_radio_certified',
        'garage-ops',
        'vegas-jack-access',
        'admin-access',
        'full-system-access',
        'harvey-ai-access',
        'newman-access',
        'marty-access',
        'claims-management',
      ],

      // Access Levels
      accessLevel: 'architect',
      isOwner: true,
      isAdmin: true,
      isArchitect: true,

      // Claims Access
      claimsAccess: true,
      canManageClaims: true,
      canProcessClaims: true,
      canApproveClaims: true,

      // Maxed Stats
      level: 100,
      xp: 1000000, // 1M XP
      powerScore: 100,

      // All Attributes at 100
      attributes: {
        strength: 100,
        dexterity: 100,
        intelligence: 100,
        charisma: 100,
        wisdom: 100,
        constitution: 100,
        luck: 100,
        leadership: 100,
      },

      // Valet Stats (maxed)
      valetStats: {
        totalAssignments: 1000,
        successfulAssignments: 1000,
        averageRating: 5.0,
        totalEarnings: 100000,
        efficiency: 100,
        reliability: 100,
        customerSatisfaction: 100,
      },

      // Garage Access
      accessibleGarages: ['all'],
      garagePermissions: {
        all: true,
        manage: true,
        assign: true,
        review: true,
      },

      // System Permissions
      systemPermissions: {
        fullAccess: true,
        canCreateUsers: true,
        canModifySystem: true,
        canAccessAnalytics: true,
        canManageFinance: true,
        canManageContracts: true,
      },

      // Timestamps
      createdAt:
        currentData.createdAt || admin.new Date().toISOString(),
      lastUpdated: admin.new Date().toISOString(),
      lastLoginAt: admin.new Date().toISOString(),

      // Metadata
      platform: 'gseat-pro',
      mobileUser: true,
      updatedBy: 'setupDougArchitect_script',
      profileVersion: '2.0',
    };

    // Merge with existing data to preserve any custom fields
    const finalProfile = {
      ...currentData,
      ...maxedArchitectProfile,
    };

    // Save the profile
    await userDocRef.set(finalProfile, {merge: true});

    console.log("🎉 Doug's architect profile setup completed!");
    console.log('📊 Profile Summary:');
    console.log('  - Role: Architect');
    console.log('  - Level: 100');
    console.log('  - XP: 1,000,000');
    console.log('  - Power Score: 100');
    console.log('  - All Attributes: 100');
    console.log('  - Badges:', finalProfile.badges.length);
    console.log('  - Claims Access: ✅');
    console.log('  - Full System Access: ✅');

    return true;
  } catch (error) {
    console.error("❌ Error setting up Doug's profile:", error);
    return false;
  }
}

// Run the setup
setupDougArchitect()
  .then(success => {
    if (success) {
      console.log('\n✅ Setup completed successfully!');
      console.log('📱 Please restart the GSeat-Pro app to see all changes.');
    } else {
      console.log('\n❌ Setup failed. Check the error messages above.');
    }
    process.exit(success ? 0 : 1);
  })
  .catch(error => {
    console.error('\n❌ Unexpected error:', error);
    process.exit(1);
  });
