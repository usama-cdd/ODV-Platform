#!/bin/bash

# 🔍 Firestore Collection Analyzer
# Analyzes your Firestore collections to help decide what's worth migrating

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Configuration
FIREBASE_PROJECT="gseat-odv"
SERVICE_ACCOUNT_PATH="../serviceAccount.json"
ANALYSIS_OUTPUT="firestore-analysis.json"

echo -e "${BLUE}🔍 Firestore Collection Analyzer${NC}"
echo -e "${BLUE}===================================${NC}"
echo ""

# Check if Firebase CLI is installed
if ! command -v firebase &> /dev/null; then
    echo -e "${RED}❌ Firebase CLI not found. Installing...${NC}"
    npm install -g firebase-tools
fi

# Check if service account exists
if [ ! -f "$SERVICE_ACCOUNT_PATH" ]; then
    echo -e "${RED}❌ Service account not found at: $SERVICE_ACCOUNT_PATH${NC}"
    echo "Please ensure your Firebase service account is in the correct location."
    exit 1
fi

# Set Firebase project
echo -e "${YELLOW}🔧 Setting Firebase project to: $FIREBASE_PROJECT${NC}"
export GOOGLE_APPLICATION_CREDENTIALS="$SERVICE_ACCOUNT_PATH"

# Create analysis script
cat > analyze_collections.js << 'EOF'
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
EOF

# Install firebase-admin if needed
if [ ! -d "node_modules/firebase-admin" ]; then
    echo -e "${YELLOW}📦 Installing firebase-admin...${NC}"
    npm install firebase-admin
fi

# Run analysis
echo -e "${GREEN}🚀 Running Firestore analysis...${NC}"
node analyze_collections.js

echo ""
echo -e "${GREEN}✅ Analysis complete!${NC}"
echo -e "${CYAN}📄 Check firestore-analysis.json for detailed results${NC}"
echo ""
echo -e "${PURPLE}🎯 Next steps:${NC}"
echo -e "   1. Review the analysis results above"
echo -e "   2. Check firestore-analysis.json for detailed data"
echo -e "   3. Run selective migration with: ./selective-migration.sh [collection-names]"
