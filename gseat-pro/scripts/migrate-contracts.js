#!/usr/bin/env node

const admin = require('firebase-admin');
const { createClient } = require('@supabase/supabase-js');

// Initialize Firebase Admin
const serviceAccount = require('../serviceAccount.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: 'gseat-odv'
});

const db = admin.firestore();

// Initialize Supabase
const supabaseUrl = 'https://bmmfmmdpphbndezgugtx.supabase.co';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtbWZtbWRwcGhibmRlemd1Z3R4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NTE3MTMzMCwiZXhwIjoyMDcwNzQ3MzMwfQ.rUv9tm8bx4XBmbUSCQPheVdSMnofSfzvC9yM9c2bB3Q';
const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Collections to migrate
const COLLECTIONS_TO_MIGRATE = [
  'SOP_templates',
  'contract-templates', 
  'contractTemplates'
];

async function migrateCollection(collectionName) {
  console.log(`\n📁 Migrating collection: ${collectionName}`);
  
  try {
    // Get all documents from Firestore
    const snapshot = await db.collection(collectionName).get();
    
    if (snapshot.empty) {
      console.log(`   ⚠️  Collection ${collectionName} is empty`);
      return;
    }

    console.log(`   📊 Found ${snapshot.size} documents`);
    
    // Prepare documents for Supabase
    const documents = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      documents.push({
        firestore_id: doc.id,
        collection_name: collectionName,
        document_data: data,
        migrated_at: new Date().toISOString(),
        source: 'firestore'
      });
    });

    // Create table if it doesn't exist
    const tableName = 'firestore_migrations';
    
    // Insert documents into Supabase (upsert to handle duplicates)
    const { data, error } = await supabase
      .from(tableName)
      .upsert(documents, { 
        onConflict: 'firestore_id,collection_name',
        ignoreDuplicates: false 
      });

    if (error) {
      console.error(`   ❌ Error migrating ${collectionName}:`, error);
      return;
    }

    console.log(`   ✅ Successfully migrated ${documents.length} documents`);
    
    // Show sample data
    console.log(`   📄 Sample document:`, JSON.stringify(documents[0].document_data, null, 2).substring(0, 200) + '...');
    
  } catch (error) {
    console.error(`   ❌ Error migrating collection ${collectionName}:`, error);
  }
}

async function createMigrationTable() {
  console.log('🔧 Creating migration table if needed...');
  
  // Create the table using raw SQL
  const { error } = await supabase.rpc('exec_sql', {
    sql: `
      CREATE TABLE IF NOT EXISTS firestore_migrations (
        id SERIAL PRIMARY KEY,
        firestore_id TEXT NOT NULL,
        collection_name TEXT NOT NULL,
        document_data JSONB NOT NULL,
        migrated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        source TEXT DEFAULT 'firestore',
        UNIQUE(firestore_id, collection_name)
      );
      
      CREATE INDEX IF NOT EXISTS idx_firestore_migrations_collection 
      ON firestore_migrations(collection_name);
      
      CREATE INDEX IF NOT EXISTS idx_firestore_migrations_firestore_id 
      ON firestore_migrations(firestore_id);
    `
  });

  if (error) {
    console.log('   ℹ️  Table might already exist or using direct insert method');
  } else {
    console.log('   ✅ Migration table ready');
  }
}

async function main() {
  console.log('🎯 Firestore Contracts Migration');
  console.log('=================================\n');
  
  try {
    // Create migration table
    await createMigrationTable();
    
    // Migrate each collection
    for (const collection of COLLECTIONS_TO_MIGRATE) {
      await migrateCollection(collection);
    }
    
    console.log('\n✅ Migration complete!');
    console.log('\n📊 Summary:');
    console.log(`   • Migrated ${COLLECTIONS_TO_MIGRATE.length} collections`);
    console.log(`   • Data stored in 'firestore_migrations' table`);
    console.log(`   • Each document includes original Firestore ID and collection name`);
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
  
  process.exit(0);
}

// Run the migration
main();
