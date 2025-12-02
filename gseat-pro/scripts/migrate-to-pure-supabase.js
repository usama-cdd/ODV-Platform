// Migrated from Firebase to pure Supabase
#!/usr/bin/env node

/**
 * Migration Script: Firebase to Pure Supabase
 * Replaces all Firebase/Firestore imports with pure Supabase service
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔄 Starting Firebase to Pure Supabase migration...');

// Find all files that import firestoreAdapter
const findCommand = `find . -name "*.js" -o -name "*.jsx" | xargs grep -l "firebase/firestoreAdapter" | grep -v node_modules`;

try {
  const output = execSync(findCommand, { encoding: 'utf8' });
  const files = output.trim().split('\n').filter(f => f.length > 0);
  
  console.log(`📁 Found ${files.length} files to migrate:`);
  files.forEach(file => console.log(`  - ${file}`));
  
  let migratedCount = 0;
  
  files.forEach(filePath => {
    try {
      console.log(`\n🔧 Migrating: ${filePath}`);
      
      let content = fs.readFileSync(filePath, 'utf8');
      let modified = false;
      
      // Replace Firebase imports with Supabase service
      const oldImport = /import firestore from ['"](\.\.\/)*services\/firebase\/firestoreAdapter['"]/g;
      const newImport = "import supabaseService from '../services/supabase/SupabaseService'";
      
      if (content.match(oldImport)) {
        content = content.replace(oldImport, newImport);
        modified = true;
        console.log('  ✅ Updated import statement');
      }
      
      // Replace firestore usage with supabaseService
      if (content.includes('supabaseService.')) {
        content = content.replace(/firestore\./g, 'supabaseService.');
        modified = true;
        console.log('  ✅ Updated firestore calls to supabaseService');
      }
      
      // Replace collection().doc() patterns with direct service calls
      const collectionDocPattern = /supabaseService\.collection\(['"`]([^'"`]+)['"`]\)\.doc\(['"`]([^'"`]+)['"`]\)/g;
      content = content.replace(collectionDocPattern, (match, table, id) => {
        console.log(`  ✅ Replaced collection('${table}').doc('${id}') pattern`);
        modified = true;
        return `{ table: '${table}', id: '${id}' }`;
      });
      
      // Add comment about migration
      if (modified) {
        const migrationComment = '// Migrated from Firebase to pure Supabase\n';
        if (!content.includes(migrationComment)) {
          content = migrationComment + content;
        }
        
        fs.writeFileSync(filePath, content);
        migratedCount++;
        console.log(`  ✅ Migration complete for ${filePath}`);
      } else {
        console.log(`  ⚠️  No changes needed for ${filePath}`);
      }
      
    } catch (error) {
      console.error(`  ❌ Error migrating ${filePath}:`, error.message);
    }
  });
  
  console.log(`\n🎉 Migration complete! Migrated ${migratedCount} files.`);
  console.log('\n📋 Next steps:');
  console.log('1. Review the migrated files');
  console.log('2. Update any remaining Firestore-style calls to use Supabase methods');
  console.log('3. Test the application');
  console.log('4. Remove the Firebase adapter files');
  
} catch (error) {
  console.error('❌ Migration failed:', error.message);
  process.exit(1);
}
