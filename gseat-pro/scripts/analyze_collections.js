const admin = require('firebase-admin');
const fs = require('fs');

// Initialize Firebase Admin
const serviceAccount = require('../serviceAccount.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: 'gseat-odv'
});

const db = admin.firestore();

async function analyzeCollections() {
  console.log('🔍 Analyzing Firestore collections...\n');
  
  const analysis = {
    timestamp: new Date().toISOString(),
    collections: {},
    summary: {
      totalCollections: 0,
      totalDocuments: 0,
      collectionsWithData: 0,
      emptyCollections: 0
    }
  };

  try {
    // Get all collections
    const collections = await db.listCollections();
    analysis.summary.totalCollections = collections.length;
    
    console.log(`Found ${collections.length} collections:\n`);

    for (const collection of collections) {
      const collectionName = collection.id;
      console.log(`📁 Analyzing: ${collectionName}`);
      
      try {
        // Get collection size and sample documents
        const snapshot = await collection.limit(5).get();
        const totalDocs = (await collection.count().get()).data().count;
        
        const sampleDocs = [];
        const fieldTypes = new Set();
        
        snapshot.forEach(doc => {
          const data = doc.data();
          sampleDocs.push({
            id: doc.id,
            fields: Object.keys(data),
            sampleData: Object.fromEntries(
              Object.entries(data).slice(0, 3).map(([key, value]) => [
                key, 
                typeof value === 'object' ? `[${typeof value}]` : String(value).substring(0, 50)
              ])
            )
          });
          
          // Track field types
          Object.values(data).forEach(value => {
            fieldTypes.add(typeof value);
          });
        });

        analysis.collections[collectionName] = {
          documentCount: totalDocs,
          hasData: totalDocs > 0,
          sampleDocuments: sampleDocs,
          fieldTypes: Array.from(fieldTypes),
          potentialValue: assessCollectionValue(collectionName, totalDocs, sampleDocs)
        };

        analysis.summary.totalDocuments += totalDocs;
        if (totalDocs > 0) {
          analysis.summary.collectionsWithData++;
        } else {
          analysis.summary.emptyCollections++;
        }

        console.log(`   📊 Documents: ${totalDocs}`);
        console.log(`   🏷️  Sample fields: ${sampleDocs[0]?.fields?.slice(0, 5).join(', ') || 'None'}`);
        console.log(`   💡 Value: ${analysis.collections[collectionName].potentialValue}\n`);
        
      } catch (error) {
        console.log(`   ❌ Error analyzing: ${error.message}\n`);
        analysis.collections[collectionName] = {
          error: error.message,
          potentialValue: 'UNKNOWN'
        };
      }
    }

    // Save analysis
    fs.writeFileSync('firestore-analysis.json', JSON.stringify(analysis, null, 2));
    
    console.log('\n📊 ANALYSIS SUMMARY');
    console.log('==================');
    console.log(`Total Collections: ${analysis.summary.totalCollections}`);
    console.log(`Collections with Data: ${analysis.summary.collectionsWithData}`);
    console.log(`Empty Collections: ${analysis.summary.emptyCollections}`);
    console.log(`Total Documents: ${analysis.summary.totalDocuments}`);
    
    console.log('\n🎯 RECOMMENDED FOR MIGRATION:');
    Object.entries(analysis.collections)
      .filter(([_, data]) => data.potentialValue === 'HIGH' || data.potentialValue === 'MEDIUM')
      .sort(([_, a], [__, b]) => (b.documentCount || 0) - (a.documentCount || 0))
      .forEach(([name, data]) => {
        console.log(`   ✅ ${name} (${data.documentCount} docs) - ${data.potentialValue} value`);
      });
    
    console.log('\n⚠️  SKIP MIGRATION:');
    Object.entries(analysis.collections)
      .filter(([_, data]) => data.potentialValue === 'LOW' || data.potentialValue === 'SKIP')
      .forEach(([name, data]) => {
        console.log(`   ❌ ${name} (${data.documentCount || 0} docs) - ${data.potentialValue} value`);
      });

    console.log(`\n📄 Full analysis saved to: firestore-analysis.json`);
    
  } catch (error) {
    console.error('❌ Analysis failed:', error);
    process.exit(1);
  }
  
  process.exit(0);
}

function assessCollectionValue(name, docCount, sampleDocs) {
  // No data = skip
  if (docCount === 0) return 'SKIP';
  
  // High value collections (unique data we want to preserve)
  const highValue = [
    'wisdom', 'conversation_logs', 'chat_logs', 'ai_conversations',
    'system_logs', 'audit_logs', 'user_feedback', 'analytics',
    'custom_configurations', 'business_rules', 'templates'
  ];
  
  // Medium value (might be useful)
  const mediumValue = [
    'notifications', 'voice_channels', 'equipment', 'equipment_requests',
    'ratings', 'reviews', 'leaderboards', 'achievements'
  ];
  
  // Low value (we have better sources)
  const lowValue = [
    'assignments', 'products', 'client_shifts', 'users', 'valets', 
    'clients', 'transactions', 'payments', 'payouts'
  ];
  
  const lowerName = name.toLowerCase();
  
  if (highValue.some(term => lowerName.includes(term))) {
    return 'HIGH';
  }
  
  if (mediumValue.some(term => lowerName.includes(term))) {
    return 'MEDIUM';
  }
  
  if (lowValue.some(term => lowerName.includes(term))) {
    return 'LOW';
  }
  
  // Unknown collections with decent data
  if (docCount > 100) return 'MEDIUM';
  if (docCount > 10) return 'LOW';
  
  return 'SKIP';
}

analyzeCollections();
