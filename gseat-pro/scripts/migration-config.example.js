/**
 * Firebase to Supabase Migration Configuration
 * 
 * Copy this file to migration-config.js and fill in your Firebase credentials
 */

module.exports = {
  firebase: {
    // Get this from Firebase Console > Project Settings > Service Accounts > Generate new private key
    projectId: 'your-firebase-project-id',
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n') || 'your-private-key',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || 'your-client-email@your-project.iam.gserviceaccount.com',
  },
  
  supabase: {
    url: 'https://bmmfmmdpphbndezgugtx.supabase.co',
    // Use service role key for admin operations (not anon key)
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || 'your-service-role-key',
  },

  // Migration settings
  settings: {
    batchSize: 100,
    delayBetweenBatches: 100, // milliseconds
    delayBetweenCollections: 1000, // milliseconds
    skipEmptyCollections: true,
    createBackups: true,
  },

  // Custom field mappings for specific collections
  fieldMappings: {
    valets: {
      'firestore_field': 'supabase_field',
      'createdAt': 'created_at',
      'updatedAt': 'updated_at',
    },
    assignments: {
      'createdAt': 'created_at',
      'updatedAt': 'updated_at',
      'assignedAt': 'assigned_at',
      'completedAt': 'completed_at',
    },
    // Add more collection-specific mappings as needed
  },

  // Collections to prioritize (migrate first)
  priorityCollections: [
    'users',
    'valets', 
    'clients',
    'assignments',
    'tickets',
  ],

  // Collections to skip during migration
  skipCollections: [
    'temp_data',
    'test_collection',
    // Add any collections you want to skip
  ],

  // Data transformation rules
  transformations: {
    // Convert Firestore timestamps to ISO strings
    timestamps: true,
    
    // Convert GeoPoints to PostGIS format
    geopoints: true,
    
    // Handle nested objects as JSONB
    nestedObjects: true,
    
    // Custom transformation functions
    custom: {
      // Example: Transform phone numbers
      phone: (value) => {
        if (typeof value === 'string' && value.startsWith('+')) {
          return value;
        }
        return value ? `+1${value.replace(/\D/g, '')}` : null;
      },
      
      // Example: Normalize email addresses
      email: (value) => {
        return typeof value === 'string' ? value.toLowerCase().trim() : value;
      },
    }
  }
};
