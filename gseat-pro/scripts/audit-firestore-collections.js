require('dotenv').config({ path: '../../.env' });
const admin = require('firebase-admin');

// Initialize Firebase Admin
const serviceAccount = {
  type: "service_account",
  project_id: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  client_email: process.env.FIREBASE_CLIENT_EMAIL,
};

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function auditCollections() {
  console.log('🔍 Auditing Firestore collections...\n');

  const collectionsToCheck = [
    'valet_wisdom',
    'SOP_templates',
    'training_assignments',
    'onboarding',
    'valets',
    'clients',
    'assignments',
    'tickets',
    'ratings',
    'badges',
    'users',
    'valet_badges',
    'valet_tickets',
    'valet_invoices',
    'valet_locations',
    'assignment_messages',
    'assignment_notes',
    'assignment_photos',
    'assignment_status_history',
    'payments',
    'payouts',
    'transactions',
    'invoices',
    'notifications',
    'audit_logs',
    'error_logs',
    'voice_channels',
    'communications',
    'equipment',
    'equipment_requests',
    'leaderboards',
    'platform_activities',
    'xp_transactions'
  ];

  const report = [];

  for (const collectionName of collectionsToCheck) {
    try {
      const snapshot = await db.collection(collectionName).limit(5).get();
      const size = snapshot.size;
      const sampleDocs = [];

      snapshot.forEach(doc => {
        sampleDocs.push({
          id: doc.id,
          fields: Object.keys(doc.data())
        });
      });

      // Get full count (expensive!)
      const countSnapshot = await db.collection(collectionName).count().get();
      const totalCount = countSnapshot.data().count;

      report.push({
        collection: collectionName,
        status: 'EXISTS',
        totalCount,
        sampleSize: size,
        sampleDocs,
        hasData: totalCount > 0,
        recommendation: totalCount === 0 ? '❌ DELETE' : totalCount > 100 ? '✅ KEEP' : '⚠️  REVIEW'
      });

      console.log(`${collectionName}: ${totalCount} docs - ${report[report.length - 1].recommendation}`);

    } catch (error) {
      report.push({
        collection: collectionName,
        status: 'NOT_FOUND',
        error: error.message,
        recommendation: '✅ SKIP (does not exist)'
      });
      console.log(`${collectionName}: Not found`);
    }
  }

  console.log('\n📊 Full Report:\n');
  console.log(JSON.stringify(report, null, 2));

  // Save report
  require('fs').writeFileSync('firestore-audit-report.json', JSON.stringify(report, null, 2));
  console.log('\n✅ Report saved to firestore-audit-report.json');
}

auditCollections().then(() => process.exit(0)).catch(err => {
  console.error('❌ Audit failed:', err);
  process.exit(1);
});
