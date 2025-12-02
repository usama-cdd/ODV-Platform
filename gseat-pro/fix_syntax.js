#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const {execSync} = require('child_process');

// Function to recursively find all JS/JSX files
function findJSFiles(dir, files = []) {
  const items = fs.readdirSync(dir);

  for (const item of items) {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);

    if (
      stat.isDirectory() &&
      !item.startsWith('.') &&
      item !== 'node_modules'
    ) {
      findJSFiles(fullPath, files);
    } else if (
      stat.isFile() &&
      (item.endsWith('.js') || item.endsWith('.jsx'))
    ) {
      files.push(fullPath);
    }
  }

  return files;
}

// Function to fix malformed Alert.alert calls
function fixAlertCalls(content) {
  // Pattern: Alert.alert('title', 'message',\n);\n[
  const alertPattern = /Alert\.alert\(([^,]+),\s*([^,]+),\s*\n\);\s*\n\[/g;
  return content.replace(alertPattern, (match, title, message) => {
    return `Alert.alert(\n      ${title},\n      ${message},\n      [`;
  });
}

// Function to fix malformed console.log calls
function fixConsoleCalls(content) {
  // Pattern: logger.debug('message',\n);\nother_content,\n);
  const consolePattern =
    /console\.log\(([^,]+),\s*\n\);\s*\n([^,]+),\s*\n\s*\);/g;
  return content.replace(consolePattern, (match, firstArg, secondArg) => {
    return `logger.debug(\n        ${firstArg},\n        ${secondArg},\n      );`;
  });

  // Another pattern: logger.debug('message',\n);\n );
  const consolePattern2 = /console\.log\(([^,]+),\s*\n\);\s*\n\s*\);/g;
  content = content.replace(consolePattern2, (match, arg) => {
    return `logger.debug(${arg});`;
  });

  return content;
}

// Function to fix extra closing parentheses
function fixExtraParens(content) {
  // Pattern: Alert.alert(...,\n);\n );
  const extraParenPattern = /Alert\.alert\(([^)]+)\),\s*\n\);\s*\n\s*\);/g;
  return content.replace(extraParenPattern, (match, args) => {
    return `Alert.alert(${args});`;
  });
}

// Main function to process files
function processFile(filePath) {
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    const originalContent = content;

    content = fixAlertCalls(content);
    content = fixConsoleCalls(content);
    content = fixExtraParens(content);

    if (content !== originalContent) {
      fs.writeFileSync(filePath, content);
      logger.debug(`Fixed: ${filePath}`);
      return true;
    }

    return false;
  } catch (error) {
    logger.error(`Error processing ${filePath}:`, error.message);
    return false;
  }
}

// Main execution
function main() {
  const currentDir = process.cwd();
  logger.debug(`Scanning for JS/JSX files in: ${currentDir}`);

  const jsFiles = findJSFiles(currentDir);
  logger.debug(`Found ${jsFiles.length} JS/JSX files`);
  logger.debug('First few files:', jsFiles.slice(0, 5));

  let fixedCount = 0;

  for (const file of jsFiles) {
    if (processFile(file)) {
      fixedCount++;
    }
  }

  logger.debug(`\nFixed ${fixedCount} files`);

  // Test the bundle after fixes
  logger.debug('\nTesting bundle...');
  try {
    execSync(
      'npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output /tmp/test.bundle --assets-dest /tmp/test-assets',
      {stdio: 'inherit'},
    );
    logger.debug('✅ Bundle test passed!');
  } catch (error) {
    logger.debug('❌ Bundle test failed, manual fixes may be needed');
  }
}

if (require.main === module) {
  main();
}
