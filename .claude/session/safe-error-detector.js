#!/usr/bin/env node

// Safe Error Detector - READ ONLY, NO MODIFICATIONS
// This script only detects and reports errors without fixing anything

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔍 SAFE ERROR DETECTOR - READ ONLY MODE');
console.log('=' .repeat(50));

// Check for stop signal
if (fs.existsSync('.claude/session/STOP_SIGNAL')) {
  console.log('🛑 STOP SIGNAL DETECTED - Aborting all operations');
  process.exit(1);
}

function findJSFiles(dir) {
  const files = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        files.push(...findJSFiles(fullPath));
      } else if (entry.name.match(/\.(js|jsx|ts|tsx)$/)) {
        files.push(fullPath);
      }
    }
  } catch (err) {
    // Skip directories we can't read
  }
  return files;
}

function checkSyntax(filePath) {
  try {
    // Use Node.js built-in syntax check (safe, read-only)
    execSync(`node -c "${filePath}"`, { stdio: 'pipe' });
    return null; // No error
  } catch (error) {
    return error.stderr.toString().trim();
  }
}

// Main execution
const bricksDir = 'bricksOS';
const bricks = fs.readdirSync(bricksDir, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
  .map(entry => entry.name);

console.log(`Found ${bricks.length} bricks to check`);

const results = {
  clean: [],
  errors: {},
  totalFiles: 0,
  totalErrors: 0
};

for (const brick of bricks) {
  const brickPath = path.join(bricksDir, brick);
  const hasCertification = fs.existsSync(path.join(brickPath, 'CERTIFIED.md'));
  
  console.log(`\n📁 ${brick} ${hasCertification ? '✅' : '❓'}`);
  
  const files = findJSFiles(brickPath);
  results.totalFiles += files.length;
  
  let brickErrors = [];
  
  for (const file of files) {
    const error = checkSyntax(file);
    if (error) {
      brickErrors.push({ file, error });
      console.log(`  ❌ ${file.replace(brickPath + '/', '')}: ${error.split('\n')[0]}`);
    }
  }
  
  if (brickErrors.length === 0) {
    results.clean.push(brick);
    console.log(`  ✅ ${files.length} files - NO ERRORS`);
  } else {
    results.errors[brick] = brickErrors;
    results.totalErrors += brickErrors.length;
    console.log(`  ❌ ${brickErrors.length} errors in ${files.length} files`);
  }
}

// Summary report
console.log('\n' + '=' .repeat(50));
console.log('📊 SUMMARY REPORT');
console.log('=' .repeat(50));
console.log(`Total bricks: ${bricks.length}`);
console.log(`Clean bricks: ${results.clean.length}`);
console.log(`Bricks with errors: ${Object.keys(results.errors).length}`);
console.log(`Total files checked: ${results.totalFiles}`);
console.log(`Total errors: ${results.totalErrors}`);

if (Object.keys(results.errors).length > 0) {
  console.log('\n🚨 BRICKS WITH ERRORS:');
  for (const [brick, errors] of Object.entries(results.errors)) {
    const hasCert = fs.existsSync(path.join(bricksDir, brick, 'CERTIFIED.md'));
    console.log(`  ${brick}: ${errors.length} errors ${hasCert ? '(FALSELY CERTIFIED!)' : '(uncertified)'}`);
  }
}

// Save results to file (read-only report)
const report = {
  timestamp: new Date().toISOString(),
  mode: 'READ_ONLY_DETECTION',
  totalBricks: bricks.length,
  cleanBricks: results.clean.length,
  errorBricks: Object.keys(results.errors).length,
  totalFiles: results.totalFiles,
  totalErrors: results.totalErrors,
  cleanList: results.clean,
  errorDetails: results.errors
};

fs.writeFileSync('.claude/session/error-report.json', JSON.stringify(report, null, 2));
console.log('\n📄 Report saved to .claude/session/error-report.json');

if (results.totalErrors > 0) {
  console.log(`\n⚠️  Found ${results.totalErrors} syntax errors across ${Object.keys(results.errors).length} bricks`);
  console.log('🛑 NO FIXES APPLIED - This is a read-only detection tool');
} else {
  console.log('\n🎉 All bricks are clean!');
}