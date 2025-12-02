#!/usr/bin/env node

/**
 * Migration Validation Script
 * 
 * Validates that data was successfully migrated from Firestore to Supabase
 * by comparing record counts and sampling data integrity.
 */

const admin = require('firebase-admin');
const { createClient } = require('@supabase/supabase-js');

// Use the same config as migration script
const FIREBASE_CONFIG = require('./migration-config.js').firebase;
const SUPABASE_CONFIG = require('./migration-config.js').supabase;

const COLLECTION_TABLE_MAPPING = {
  'valets': 'valets',
  'clients': 'clients', 
  'assignments': 'assignments',
  'tickets': 'tickets',
  'ratings': 'ratings',
  'badges': 'badges',
  'users': 'users',
  'valet_badges': 'valet_badges',
  'assignment_messages': 'assignment_messages',
  'payments': 'payments',
  'notifications': 'notifications',
};

class MigrationValidator {
  constructor() {
    this.firestore = null;
    this.supabase = null;
    this.validationResults = [];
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
      this.supabase = createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.serviceRoleKey);

      console.log('✅ Initialized connections for validation');
    } catch (error) {
      console.error('❌ Failed to initialize:', error);
      throw error;
    }
  }

  async validateCollection(collectionName) {
    const tableName = COLLECTION_TABLE_MAPPING[collectionName];
    if (!tableName) {
      console.warn(`⚠️  No table mapping for: ${collectionName}`);
      return;
    }

    console.log(`🔍 Validating ${collectionName} → ${tableName}`);

    try {
      // Count Firestore documents
      const firestoreSnapshot = await this.firestore.collection(collectionName).get();
      const firestoreCount = firestoreSnapshot.size;

      // Count Supabase records
      const { count: supabaseCount, error } = await this.supabase
        .from(tableName)
        .select('*', { count: 'exact', head: true });

      if (error) {
        throw error;
      }

      // Compare counts
      const countMatch = firestoreCount === supabaseCount;
      const result = {
        collection: collectionName,
        table: tableName,
        firestore_count: firestoreCount,
        supabase_count: supabaseCount,
        count_match: countMatch,
        success_rate: firestoreCount > 0 ? ((supabaseCount / firestoreCount) * 100).toFixed(2) : 100,
      };

      // Sample data validation (check first 5 records)
      if (firestoreCount > 0) {
        const sampleValidation = await this.validateSampleData(collectionName, tableName);
        result.sample_validation = sampleValidation;
      }

      this.validationResults.push(result);

      const status = countMatch ? '✅' : '⚠️';
      console.log(`${status} ${collectionName}: ${supabaseCount}/${firestoreCount} records (${result.success_rate}%)`);

    } catch (error) {
      console.error(`❌ Validation failed for ${collectionName}:`, error.message);
      this.validationResults.push({
        collection: collectionName,
        table: tableName,
        error: error.message,
      });
    }
  }

  async validateSampleData(collectionName, tableName) {
    try {
      // Get first 5 documents from Firestore
      const firestoreSnapshot = await this.firestore
        .collection(collectionName)
        .limit(5)
        .get();

      const firestoreDocs = [];
      firestoreSnapshot.forEach(doc => {
        firestoreDocs.push({ id: doc.id, ...doc.data() });
      });

      if (firestoreDocs.length === 0) {
        return { status: 'empty_collection' };
      }

      // Get corresponding records from Supabase
      const ids = firestoreDocs.map(doc => doc.id);
      const { data: supabaseRecords, error } = await this.supabase
        .from(tableName)
        .select('*')
        .in('id', ids);

      if (error) {
        return { status: 'error', message: error.message };
      }

      // Compare sample data
      const matches = [];
      const mismatches = [];

      firestoreDocs.forEach(firestoreDoc => {
        const supabaseRecord = supabaseRecords.find(r => r.id === firestoreDoc.id);
        
        if (!supabaseRecord) {
          mismatches.push({ id: firestoreDoc.id, issue: 'missing_in_supabase' });
          return;
        }

        // Check key fields
        const keyFields = ['id', 'created_at', 'updated_at', 'name', 'email', 'status'];
        const fieldComparison = {};

        keyFields.forEach(field => {
          const firestoreValue = this.normalizeValue(firestoreDoc[field] || firestoreDoc[this.camelToSnake(field)]);
          const supabaseValue = this.normalizeValue(supabaseRecord[field] || supabaseRecord[this.snakeToCamel(field)]);
          
          fieldComparison[field] = {
            firestore: firestoreValue,
            supabase: supabaseValue,
            match: firestoreValue === supabaseValue
          };
        });

        const allFieldsMatch = Object.values(fieldComparison).every(f => f.match);
        
        if (allFieldsMatch) {
          matches.push(firestoreDoc.id);
        } else {
          mismatches.push({ 
            id: firestoreDoc.id, 
            issue: 'field_mismatch',
            fields: fieldComparison 
          });
        }
      });

      return {
        status: 'completed',
        total_sampled: firestoreDocs.length,
        matches: matches.length,
        mismatches: mismatches.length,
        sample_accuracy: ((matches.length / firestoreDocs.length) * 100).toFixed(2),
        issues: mismatches.length > 0 ? mismatches : undefined
      };

    } catch (error) {
      return { status: 'error', message: error.message };
    }
  }

  normalizeValue(value) {
    if (value === null || value === undefined) return null;
    if (value instanceof admin.firestore.Timestamp) {
      return value.toDate().toISOString();
    }
    if (typeof value === 'string') {
      return value.trim();
    }
    return value;
  }

  camelToSnake(str) {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
  }

  snakeToCamel(str) {
    return str.replace(/_([a-z])/g, (match, letter) => letter.toUpperCase());
  }

  async validateAll() {
    console.log('🔍 Starting migration validation...\n');

    const collections = Object.keys(COLLECTION_TABLE_MAPPING);
    
    for (const collection of collections) {
      await this.validateCollection(collection);
      // Small delay between validations
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    this.printValidationSummary();
  }

  printValidationSummary() {
    console.log('\n📊 Validation Summary:');
    console.log('='.repeat(70));

    let totalFirestore = 0;
    let totalSupabase = 0;
    let perfectMatches = 0;
    let partialMatches = 0;
    let failures = 0;

    this.validationResults.forEach(result => {
      if (result.error) {
        console.log(`❌ ${result.collection}: ERROR - ${result.error}`);
        failures++;
      } else {
        totalFirestore += result.firestore_count;
        totalSupabase += result.supabase_count;
        
        if (result.count_match) {
          perfectMatches++;
          console.log(`✅ ${result.collection}: ${result.supabase_count} records (100%)`);
        } else {
          partialMatches++;
          console.log(`⚠️  ${result.collection}: ${result.supabase_count}/${result.firestore_count} records (${result.success_rate}%)`);
        }

        // Show sample validation results
        if (result.sample_validation && result.sample_validation.status === 'completed') {
          const sv = result.sample_validation;
          if (sv.mismatches > 0) {
            console.log(`   📝 Sample check: ${sv.matches}/${sv.total_sampled} accurate (${sv.sample_accuracy}%)`);
          }
        }
      }
    });

    console.log('='.repeat(70));
    console.log(`Collections Validated: ${this.validationResults.length}`);
    console.log(`Perfect Matches: ${perfectMatches}`);
    console.log(`Partial Matches: ${partialMatches}`);
    console.log(`Failures: ${failures}`);
    console.log(`Total Records - Firestore: ${totalFirestore}, Supabase: ${totalSupabase}`);
    
    if (totalFirestore > 0) {
      const overallSuccessRate = ((totalSupabase / totalFirestore) * 100).toFixed(2);
      console.log(`Overall Success Rate: ${overallSuccessRate}%`);
    }

    // Save detailed results
    const fs = require('fs');
    const path = require('path');
    const logPath = path.join(__dirname, `validation-results-${Date.now()}.json`);
    fs.writeFileSync(logPath, JSON.stringify(this.validationResults, null, 2));
    console.log(`\n📝 Detailed results saved to: ${logPath}`);
  }
}

// Main execution
async function main() {
  const validator = new MigrationValidator();
  
  try {
    await validator.initialize();
    
    const collectionName = process.argv[2];
    
    if (collectionName) {
      console.log(`🎯 Validating specific collection: ${collectionName}`);
      await validator.validateCollection(collectionName);
    } else {
      await validator.validateAll();
    }
    
  } catch (error) {
    console.error('💥 Validation failed:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = MigrationValidator;
