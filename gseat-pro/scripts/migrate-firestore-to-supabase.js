#!/usr/bin/env node

/**
 * Firestore to Supabase Data Migration Script
 * 
 * This script extracts data from Firestore collections and imports them
 * into corresponding Supabase tables, preserving relationships and structure.
 * 
 * Usage: node migrate-firestore-to-supabase.js [collection-name]
 * 
 * If no collection name is provided, it will migrate all collections.
 */

const admin = require('firebase-admin');
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Configuration
const FIREBASE_CONFIG = {
  // Add your Firebase Admin SDK config here
  // You can get this from Firebase Console > Project Settings > Service Accounts
  projectId: 'your-firebase-project-id',
  // privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  // clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
};

const SUPABASE_CONFIG = {
  url: 'https://bmmfmmdpphbndezgugtx.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtbWZtbWRwcGhibmRlemd1Z3R4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUxNzEzMzAsImV4cCI6MjA3MDc0NzMzMH0.esC_sPd7Hs79OmGPBMPxQRcB-bSFB4OV_x-B0wmFZCM'
};

// Collection to Table Mapping
const COLLECTION_TABLE_MAPPING = {
  // Core business entities
  'valets': 'valets',
  'clients': 'clients',
  'assignments': 'assignments',
  'tickets': 'tickets',
  'ratings': 'ratings',
  'badges': 'badges',
  'users': 'users',
  
  // Valet-specific collections
  'valet_badges': 'valet_badges',
  'valet_tickets': 'valet_tickets',
  'valet_invoices': 'valet_invoices',
  'valet_locations': 'valet_locations',
  'valet_wisdom': 'valet_wisdom',
  
  // Assignment-related
  'assignment_messages': 'assignment_messages',
  'assignment_notes': 'assignment_notes',
  'assignment_photos': 'assignment_photos',
  'assignment_status_history': 'assignment_status_history',
  
  // Financial
  'payments': 'payments',
  'payouts': 'payouts',
  'transactions': 'transactions',
  'invoices': 'invoices',
  
  // System
  'notifications': 'notifications',
  'audit_logs': 'audit_logs',
  'error_logs': 'error_logs',
  
  // Voice and Communication
  'voice_channels': 'voice_channels',
  'communications': 'communications',
  
  // Equipment and Resources
  'equipment': 'equipment',
  'equipment_requests': 'equipment_requests',
  
  // Training and Onboarding
  'onboarding': 'onboarding',
  'training_assignments': 'training_assignments',
  
  // Analytics and Intelligence
  'leaderboards': 'leaderboards',
  'platform_activities': 'platform_activities',
  'xp_transactions': 'xp_transactions',
};

class FirestoreToSupabaseMigrator {
  constructor() {
    this.firestore = null;
    this.supabase = null;
    this.migrationLog = [];
  }

  async initialize() {
    try {
      // Initialize Firebase Admin
      if (!admin.apps.length) {
        admin.initializeApp({
          credential: admin.credential.cert(FIREBASE_CONFIG),
        });
      }
      this.firestore = admin.firestore();

      // Initialize Supabase
      this.supabase = createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.key);

      console.log('✅ Initialized Firebase and Supabase connections');
    } catch (error) {
      console.error('❌ Failed to initialize connections:', error);
      throw error;
    }
  }

  async migrateCollection(collectionName) {
    const tableName = COLLECTION_TABLE_MAPPING[collectionName];
    if (!tableName) {
      console.warn(`⚠️  No table mapping found for collection: ${collectionName}`);
      return;
    }

    console.log(`🔄 Migrating ${collectionName} → ${tableName}`);

    try {
      // Get all documents from Firestore collection
      const snapshot = await this.firestore.collection(collectionName).get();
      const documents = [];

      snapshot.forEach(doc => {
        const data = doc.data();
        documents.push({
          id: doc.id,
          ...this.transformFirestoreData(data),
          created_at: data.created_at || data.createdAt || new Date().toISOString(),
          updated_at: data.updated_at || data.updatedAt || new Date().toISOString(),
        });
      });

      console.log(`📊 Found ${documents.length} documents in ${collectionName}`);

      if (documents.length === 0) {
        console.log(`⏭️  Skipping empty collection: ${collectionName}`);
        return;
      }

      // Batch insert into Supabase
      const batchSize = 100;
      let successCount = 0;
      let errorCount = 0;

      for (let i = 0; i < documents.length; i += batchSize) {
        const batch = documents.slice(i, i + batchSize);
        
        try {
          const { data, error } = await this.supabase
            .from(tableName)
            .upsert(batch, { onConflict: 'id' });

          if (error) {
            console.error(`❌ Batch error for ${tableName}:`, error);
            errorCount += batch.length;
          } else {
            successCount += batch.length;
            console.log(`✅ Migrated batch ${Math.floor(i/batchSize) + 1} (${batch.length} records)`);
          }
        } catch (batchError) {
          console.error(`❌ Batch exception for ${tableName}:`, batchError);
          errorCount += batch.length;
        }
      }

      const result = {
        collection: collectionName,
        table: tableName,
        total: documents.length,
        success: successCount,
        errors: errorCount,
        timestamp: new Date().toISOString()
      };

      this.migrationLog.push(result);
      console.log(`✅ Migration complete: ${successCount}/${documents.length} records migrated to ${tableName}`);

    } catch (error) {
      console.error(`❌ Failed to migrate ${collectionName}:`, error);
      this.migrationLog.push({
        collection: collectionName,
        table: tableName,
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  transformFirestoreData(data) {
    // Transform Firestore-specific data types to Supabase-compatible formats
    const transformed = {};

    for (const [key, value] of Object.entries(data)) {
      if (value === null || value === undefined) {
        transformed[key] = null;
      } else if (value instanceof admin.firestore.Timestamp) {
        // Convert Firestore Timestamp to ISO string
        transformed[key] = value.toDate().toISOString();
      } else if (value instanceof admin.firestore.GeoPoint) {
        // Convert GeoPoint to PostGIS point format
        transformed[key] = `POINT(${value.longitude} ${value.latitude})`;
      } else if (Array.isArray(value)) {
        // Handle arrays (Supabase supports JSON arrays)
        transformed[key] = value;
      } else if (typeof value === 'object' && value.constructor === Object) {
        // Handle nested objects (convert to JSONB)
        transformed[key] = value;
      } else {
        transformed[key] = value;
      }
    }

    return transformed;
  }

  async migrateAll() {
    console.log('🚀 Starting full Firestore to Supabase migration...');
    
    const collections = Object.keys(COLLECTION_TABLE_MAPPING);
    
    for (const collection of collections) {
      await this.migrateCollection(collection);
      // Add small delay between collections to avoid rate limits
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    this.saveMigrationLog();
    this.printSummary();
  }

  saveMigrationLog() {
    const logPath = path.join(__dirname, `migration-log-${Date.now()}.json`);
    fs.writeFileSync(logPath, JSON.stringify(this.migrationLog, null, 2));
    console.log(`📝 Migration log saved to: ${logPath}`);
  }

  printSummary() {
    console.log('\n📊 Migration Summary:');
    console.log('='.repeat(50));
    
    let totalRecords = 0;
    let totalSuccess = 0;
    let totalErrors = 0;

    this.migrationLog.forEach(log => {
      if (log.total) {
        totalRecords += log.total;
        totalSuccess += log.success || 0;
        totalErrors += log.errors || 0;
        console.log(`${log.collection} → ${log.table}: ${log.success || 0}/${log.total} ✅`);
      } else if (log.error) {
        console.log(`${log.collection} → ${log.table}: ERROR - ${log.error} ❌`);
      }
    });

    console.log('='.repeat(50));
    console.log(`Total Records: ${totalRecords}`);
    console.log(`Successful: ${totalSuccess}`);
    console.log(`Errors: ${totalErrors}`);
    console.log(`Success Rate: ${((totalSuccess / totalRecords) * 100).toFixed(2)}%`);
  }
}

// Main execution
async function main() {
  const migrator = new FirestoreToSupabaseMigrator();
  
  try {
    await migrator.initialize();
    
    const collectionName = process.argv[2];
    
    if (collectionName) {
      console.log(`🎯 Migrating specific collection: ${collectionName}`);
      await migrator.migrateCollection(collectionName);
    } else {
      console.log('🌍 Migrating all collections...');
      await migrator.migrateAll();
    }
    
  } catch (error) {
    console.error('💥 Migration failed:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = FirestoreToSupabaseMigrator;
