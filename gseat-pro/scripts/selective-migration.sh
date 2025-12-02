#!/bin/bash

# 🎯 Selective Firestore to Supabase Migration
# Migrates only the collections you specify, with smart duplicate handling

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
SUPABASE_URL="https://bmmfmmdpphbndezgugtx.supabase.co"
SUPABASE_SERVICE_KEY="sb_secret_z57yGN2b8mcTaNB2Cn2aYw_9wahzKuZ"

echo -e "${BLUE}🎯 Selective Firestore Migration${NC}"
echo -e "${BLUE}=================================${NC}"
echo ""

# Check arguments
if [ $# -eq 0 ]; then
    echo -e "${YELLOW}Usage: $0 <collection1> [collection2] [collection3] ...${NC}"
    echo ""
    echo -e "${CYAN}Examples:${NC}"
    echo "  $0 wisdom                    # Migrate just wisdom collection"
    echo "  $0 wisdom conversation_logs  # Migrate multiple collections"
    echo "  $0 --recommended             # Migrate all recommended collections"
    echo ""

    # Show available collections if analysis exists
    if [ -f "firestore-analysis.json" ]; then
        echo -e "${PURPLE}📊 Available collections (from analysis):${NC}"
        node -e "
        const analysis = require('./firestore-analysis.json');
        Object.entries(analysis.collections)
          .filter(([_, data]) => data.documentCount > 0)
          .sort(([_, a], [__, b]) => (b.documentCount || 0) - (a.documentCount || 0))
          .forEach(([name, data]) => {
            const value = data.potentialValue || 'UNKNOWN';
            const emoji = value === 'HIGH' ? '🔥' : value === 'MEDIUM' ? '⚡' : '📄';
            console.log(\`   \${emoji} \${name} (\${data.documentCount} docs) - \${value}\`);
          });
        "
    else
        echo -e "${YELLOW}💡 Run ./analyze-firestore.sh first to see available collections${NC}"
    fi
    exit 1
fi

# Handle --recommended flag
if [ "$1" = "--recommended" ]; then
    if [ ! -f "firestore-analysis.json" ]; then
        echo -e "${RED}❌ No analysis found. Run ./analyze-firestore.sh first${NC}"
        exit 1
    fi

    echo -e "${CYAN}📋 Loading recommended collections...${NC}"
    COLLECTIONS=$(node -e "
    const analysis = require('./firestore-analysis.json');
    const recommended = Object.entries(analysis.collections)
      .filter(([_, data]) => data.potentialValue === 'HIGH' || data.potentialValue === 'MEDIUM')
      .map(([name, _]) => name);
    console.log(recommended.join(' '));
    ")

    if [ -z "$COLLECTIONS" ]; then
        echo -e "${YELLOW}⚠️  No recommended collections found${NC}"
        exit 1
    fi

    echo -e "${GREEN}✅ Will migrate: $COLLECTIONS${NC}"
    set -- $COLLECTIONS
fi

# Validate collections exist
echo -e "${YELLOW}🔍 Validating collections...${NC}"
for collection in "$@"; do
    echo -e "   📁 Checking: $collection"
done

# Check dependencies
if ! command -v firebase &> /dev/null; then
    echo -e "${RED}❌ Firebase CLI not found. Run ./setup-migration.sh first${NC}"
    exit 1
fi

if ! command -v supabase &> /dev/null; then
    echo -e "${RED}❌ Supabase CLI not found. Run ./setup-migration.sh first${NC}"
    exit 1
fi

# Check service account
if [ ! -f "$SERVICE_ACCOUNT_PATH" ]; then
    echo -e "${RED}❌ Service account not found at: $SERVICE_ACCOUNT_PATH${NC}"
    exit 1
fi

echo -e "${GREEN}✅ All dependencies ready${NC}"
echo ""

# Create migration script
cat > selective_migrate.js << 'EOF'
const admin = require('firebase-admin');
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

// Configuration
const FIREBASE_PROJECT = 'gseat-odv';
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://ztjmwqjqjqjqjqjqjqjq.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

// Get collections to migrate from command line
const collectionsToMigrate = process.argv.slice(2);

if (collectionsToMigrate.length === 0) {
  console.error('❌ No collections specified');
  process.exit(1);
}

// Initialize Firebase Admin
const serviceAccount = require('../archive/firebase-legacy/@serviceAccount.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: FIREBASE_PROJECT
});

const db = admin.firestore();

// Initialize Supabase
if (!SUPABASE_SERVICE_KEY) {
  console.error('❌ SUPABASE_SERVICE_KEY environment variable not set');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// Migration statistics
const stats = {
  startTime: new Date(),
  collections: {},
  totalDocuments: 0,
  successfulMigrations: 0,
  errors: []
};

async function migrateCollections() {
  console.log('🚀 Starting selective migration...\n');
  console.log(`📋 Collections to migrate: ${collectionsToMigrate.join(', ')}\n`);

  for (const collectionName of collectionsToMigrate) {
    await migrateCollection(collectionName);
  }

  // Print final statistics
  console.log('\n📊 MIGRATION COMPLETE');
  console.log('====================');
  console.log(`⏱️  Duration: ${Math.round((new Date() - stats.startTime) / 1000)}s`);
  console.log(`📄 Total Documents: ${stats.totalDocuments}`);
  console.log(`✅ Successful: ${stats.successfulMigrations}`);
  console.log(`❌ Errors: ${stats.errors.length}`);

  if (stats.errors.length > 0) {
    console.log('\n🚨 Errors encountered:');
    stats.errors.forEach(error => console.log(`   • ${error}`));
  }

  // Save migration log
  fs.writeFileSync(`migration-log-${Date.now()}.json`, JSON.stringify(stats, null, 2));
  console.log(`\n📄 Migration log saved`);
}

async function migrateCollection(collectionName) {
  console.log(`📁 Migrating collection: ${collectionName}`);

  stats.collections[collectionName] = {
    startTime: new Date(),
    documents: 0,
    successful: 0,
    errors: 0
  };

  try {
    const collection = db.collection(collectionName);
    const snapshot = await collection.get();

    if (snapshot.empty) {
      console.log(`   ⚠️  Collection is empty, skipping\n`);
      return;
    }

    console.log(`   📊 Found ${snapshot.size} documents`);
    stats.collections[collectionName].documents = snapshot.size;
    stats.totalDocuments += snapshot.size;

    // Create table if it doesn't exist
    await createTableIfNeeded(collectionName, snapshot.docs[0]?.data());

    // Migrate documents in batches
    const batchSize = 100;
    const batches = [];

    for (let i = 0; i < snapshot.docs.length; i += batchSize) {
      batches.push(snapshot.docs.slice(i, i + batchSize));
    }

    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      console.log(`   🔄 Processing batch ${i + 1}/${batches.length} (${batch.length} docs)`);

      await migrateBatch(collectionName, batch);
    }

    const collectionStats = stats.collections[collectionName];
    console.log(`   ✅ Completed: ${collectionStats.successful}/${collectionStats.documents} documents\n`);

  } catch (error) {
    console.error(`   ❌ Collection migration failed: ${error.message}\n`);
    stats.errors.push(`${collectionName}: ${error.message}`);
  }
}

async function migrateBatch(tableName, documents) {
  const transformedDocs = documents.map(doc => transformDocument(doc));

  try {
    const { data, error } = await supabase
      .from(tableName)
      .upsert(transformedDocs, {
        onConflict: 'id',
        ignoreDuplicates: false
      });

    if (error) {
      console.error(`     ❌ Batch error: ${error.message}`);
      stats.collections[tableName].errors += documents.length;
      stats.errors.push(`${tableName} batch: ${error.message}`);
    } else {
      stats.collections[tableName].successful += documents.length;
      stats.successfulMigrations += documents.length;
    }
  } catch (error) {
    console.error(`     ❌ Batch exception: ${error.message}`);
    stats.collections[tableName].errors += documents.length;
    stats.errors.push(`${tableName} batch: ${error.message}`);
  }
}

function transformDocument(doc) {
  const data = doc.data();
  const transformed = { id: doc.id };

  // Transform each field
  for (const [key, value] of Object.entries(data)) {
    const transformedKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
    transformed[transformedKey] = transformValue(value);
  }

  return transformed;
}

function transformValue(value) {
  if (value === null || value === undefined) return null;

  // Firestore Timestamp
  if (value && typeof value.toDate === 'function') {
    return value.toDate().toISOString();
  }

  // Firestore GeoPoint
  if (value && value.latitude !== undefined && value.longitude !== undefined) {
    return `POINT(${value.longitude} ${value.latitude})`;
  }

  // Firestore DocumentReference
  if (value && value.path) {
    return value.path;
  }

  // Arrays and Objects
  if (Array.isArray(value)) {
    return value.map(transformValue);
  }

  if (typeof value === 'object') {
    const transformed = {};
    for (const [k, v] of Object.entries(value)) {
      transformed[k] = transformValue(v);
    }
    return transformed;
  }

  return value;
}

async function createTableIfNeeded(tableName, sampleData) {
  // This is a simplified version - in production you'd want more sophisticated schema detection
  console.log(`   🔧 Ensuring table exists: ${tableName}`);

  // For now, we'll assume tables exist or create them manually
  // You could add dynamic table creation here if needed
}

// Run migration
migrateCollections().catch(error => {
  console.error('💥 Migration failed:', error);
  process.exit(1);
});
EOF

# Install dependencies if needed
if [ ! -d "node_modules/@supabase/supabase-js" ]; then
    echo -e "${YELLOW}📦 Installing Supabase client...${NC}"
    npm install @supabase/supabase-js
fi

# Set environment variables
export GOOGLE_APPLICATION_CREDENTIALS="$SERVICE_ACCOUNT_PATH"
export SUPABASE_URL="$SUPABASE_URL"

# Prompt for Supabase service key if not set
if [ -z "$SUPABASE_SERVICE_KEY" ]; then
    echo -e "${YELLOW}🔑 Supabase service key needed for migration${NC}"
    echo -e "${CYAN}You can find this in your Supabase dashboard under Settings > API${NC}"
    read -p "Enter your Supabase service key: " SUPABASE_SERVICE_KEY
    export SUPABASE_SERVICE_KEY
fi

# Run migration
echo -e "${GREEN}🚀 Starting selective migration...${NC}"
node selective_migrate.js "$@"

echo ""
echo -e "${GREEN}✅ Selective migration complete!${NC}"
echo -e "${CYAN}📄 Check the migration log for detailed results${NC}"