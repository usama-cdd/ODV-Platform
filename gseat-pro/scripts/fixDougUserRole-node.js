// Fix Doug's User Role Script (Node.js version)
// This script ensures Doug (doug@opendoorvalet.com) has the proper architect role and badges

const admin = require('firebase-admin');
const path = require('path');

// Initialize Firebase Admin SDK
const serviceAccountPath = path.join(__dirname, '../google-services.json');

try {
  const serviceAccount = require(serviceAccountPath);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: serviceAccount.project_id,
  });
} catch (error) {
  logger.error('❌ Error loading service account key:', error);
  logger.debug(
    'Please ensure google-services.json exists in the gseat-pro directory',
  );
  process.exit(1);
}

const db = admin.firestore;

// Doug's complete profile with all access
const DOUG_PROFILE = {
  name: 'Doug (ODV Owner)',
  email: 'doug@opendoorvalet.com',
  role: 'architect',
  badges: [
    'architect-001',
    'council-member',
    'garage-all',
    'cert-valet-base',
    'real_rap_radio_member',
    'realrap_radio_certified',
    'garage-ops',
    'admin-access',
  ],
  accessLevel: 'architect',
  isOwner: true,
  isAdmin: true,
  platform: 'gseat-pro',
  mobileUser: true,
  updatedAt: admin.new Date().toISOString(),
  lastLoginAt: admin.new Date().toISOString(),
};

async function fixDougUserRole() {
  logger.debug('🔧 Starting Doug user role fix...');

  try {
    // Step 1: Find Doug's user document by email
    logger.debug("📋 Searching for Doug's user profile...");

    const usersQuery = await db
      .collection('users')
      .where('email', '==', 'doug@opendoorvalet.com')
      .limit(1)
      .get();

    if (usersQuery.empty) {
      logger.debug('⚠️ No user found with email doug@opendoorvalet.com');
      logger.debug("❌ Could not find Doug's user profile");
      logger.debug(
        'Please sign in with doug@opendoorvalet.com first to create the profile',
      );
      return;
    }

    // Found Doug's profile
    const userDoc = usersQuery.docs[0];
    const userId = userDoc.id;
    const currentData = userDoc.data;

    logger.debug(`✅ Found Doug's profile with UID: ${userId}`);
    logger.debug('Current profile:', {
      name: currentData.name,
      email: currentData.email,
      role: currentData.role,
      badges: currentData.badges?.length || 0,
    });

    await updateDougProfile(userId);
  } catch (error) {
    logger.error("❌ Error fixing Doug's user role:", error);
  }
}

async function updateDougProfile(userId) {
  try {
    // Update the user profile
    await db.collection('users').doc(userId).update(DOUG_PROFILE);

    logger.debug("\n✅ Successfully updated Doug's profile:");
    logger.debug('  - Role: architect');
    logger.debug('  - Badges:', DOUG_PROFILE.badges.length);
    logger.debug('  - Access Level: architect');
    logger.debug('  - Owner Status: true');
    logger.debug('  - Admin Status: true');

    // Verify the update
    const updatedDoc = await db.collection('users').doc(userId).get();
    const updatedData = updatedDoc.data;

    logger.debug('\n📊 Verification:');
    logger.debug('  - Email:', updatedData.email);
    logger.debug('  - Role:', updatedData.role);
    logger.debug('  - Badges:', updatedData.badges?.length || 0);
    logger.debug('  - Is Owner:', updatedData.isOwner);
    logger.debug('  - Is Admin:', updatedData.isAdmin);

    logger.debug("\n🎉 Doug's user role has been fixed successfully!");
    logger.debug('🔄 Please restart the GSeat-Pro app to see the changes.');
  } catch (error) {
    logger.error("❌ Error updating Doug's profile:", error);
  }
}

// Run the fix
fixDougUserRole()
  .then(() => {
    logger.debug('\n✅ Script completed');
    process.exit(0);
  })
  .catch(error => {
    logger.error('\n❌ Script failed:', error);
    process.exit(1);
  });
