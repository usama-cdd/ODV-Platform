#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const {execSync} = require('child_process');

function getCorrectLoggerPath(filePath) {
  // Calculate relative path from file to utils/logger/LoggerService.js
  const fileDir = path.dirname(filePath);
  const targetPath = path.resolve('./utils/logger/LoggerService.js');
  const relativePath = path.relative(fileDir, targetPath);

  // Ensure the path starts with ./ or ../
  if (!relativePath.startsWith('.')) {
    return './' + relativePath;
  }
  return relativePath.replace(/\\/g, '/'); // Convert Windows paths to Unix
}

function fixFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      console.log(`⚠ File not found: ${filePath}`);
      return false;
    }

    let content = fs.readFileSync(filePath, 'utf8');
    const originalContent = content;

    const correctPath = getCorrectLoggerPath(filePath);

    // Find and replace incorrect logger import paths
    const loggerImportRegex =
      /import logger from ['"]([^'"]*LoggerService[^'"]*)['"]/g;

    let hasChanges = false;
    content = content.replace(loggerImportRegex, (match, currentPath) => {
      if (currentPath !== correctPath) {
        hasChanges = true;
        console.log(
          `  Fixing path in ${filePath}: ${currentPath} → ${correctPath}`,
        );
        return `import logger from '${correctPath}'`;
      }
      return match;
    });

    if (hasChanges) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`✓ Fixed ${filePath}`);
      return true;
    } else {
      console.log(`- No changes needed for ${filePath}`);
      return false;
    }
  } catch (error) {
    console.error(`✗ Error fixing ${filePath}:`, error.message);
    return false;
  }
}

function findAllFilesWithLoggerImports() {
  try {
    // Use grep to find all files with logger imports
    const grepOutput = execSync(
      'grep -r "import logger from.*LoggerService" . --include="*.js" --include="*.jsx" --include="*.ts" --include="*.tsx"',
      {encoding: 'utf8'},

    const files = grepOutput
      .split('\n')
      .filter(line => line.trim())
      .map(line => line.split(':')[0])
      .filter((file, index, arr) => arr.indexOf(file) === index) // Remove duplicates
      .filter(file => file.startsWith('./'));

    return files;
  } catch (error) {
    console.log('No files found with logger imports or grep error');
    return [];
  }
}

function main() {
  console.log('Finding all files with logger imports...');

  const files = findAllFilesWithLoggerImports();
  console.log(`Found ${files.length} files with logger imports`);

  let fixed = 0;
  let errors = 0;

  files.forEach(filePath => {
    try {
      if (fixFile(filePath)) {
        fixed++;
      }
    } catch (error) {
      console.error(`✗ Error processing ${filePath}:`, error.message);
      errors++;
    }
  });

  console.log('\nSummary:');
  console.log(`✓ Fixed: ${fixed} files`);
  console.log(`✗ Errors: ${errors} files`);
  console.log('Done!');
}

main();
