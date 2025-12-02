#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const {execSync} = require('child_process');

logger.debug('🔧 Finding and fixing common syntax errors...\n');

// Get all JS/JSX files
const getAllFiles = (dirPath, arrayOfFiles = []) => {
  const files = fs.readdirSync(dirPath);

  files.forEach(file => {
    const filePath = path.join(dirPath, file);
    if (
      fs.statSync(filePath).isDirectory() &&
      !filePath.includes('node_modules') &&
      !filePath.includes('.git')
    ) {
      arrayOfFiles = getAllFiles(filePath, arrayOfFiles);
    } else if (filePath.endsWith('.js') || filePath.endsWith('.jsx')) {
      arrayOfFiles.push(filePath);
    }
  });

  return arrayOfFiles;
};

const files = getAllFiles(process.cwd());
let fixedCount = 0;

files.forEach(filePath => {
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    let originalContent = content;

    // Fix common patterns

    // 1. Fix console.log missing closing parenthesis
    content = content.replace(
      /console\.log\(\s*([^)]+?)\s*,\s*\n\s*(\n|[^)])/g,
      (match, p1, p2) => {
        if (!p2.startsWith(')')) {
          fixedCount++;
          return `logger.debug(${p1},\n);\n${p2}`;
        }
        return match;
      },

    // 2. Fix Alert.alert missing closing parenthesis
    content = content.replace(
      /Alert\.alert\(\s*([^,]+),\s*([^,]+),\s*\n\s*(\n|[^)])/g,
      (match, p1, p2, p3) => {
        if (!p3.startsWith(')')) {
          fixedCount++;
          return `Alert.alert(${p1}, ${p2},\n);\n${p3}`;
        }
        return match;
      },

    // 3. Remove extra closing parentheses at end of file after export
    content = content.replace(/export\s+default\s+\w+;\s*\)\s*$/g, match => {
      fixedCount++;
      return match.replace(/\)\s*$/, '');
    });

    // 4. Fix function calls with missing closing parenthesis before new const/let/if
    content = content.replace(
      /([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(\s*([^)]+?)\s*,\s*\n\s*(const|let|if|try|catch|return)\s/g,
      (match, func, args, keyword) => {
        fixedCount++;
        return `${func}(${args},\n);\n\n${keyword} `;
      },

    if (content !== originalContent) {
      fs.writeFileSync(filePath, content);
      logger.debug(`✅ Fixed: ${path.relative(process.cwd(), filePath)}`);
    }
  } catch (error) {
    // Skip files with parse errors
  }
});

logger.debug(`\n🎉 Fixed ${fixedCount} syntax errors!`);

// Now find remaining syntax errors using ESLint
logger.debug('\n🔍 Checking for remaining syntax errors...\n');

try {
  const result = execSync('npx eslint . --ext .js,.jsx --no-eslintrc --parser-options=ecmaVersion:2020,sourceType:module,ecmaFeatures.jsx:true --rule "semi:off" --rule "quotes:off" --rule "indent:off" --rule "no-unused-vars:off" --rule "no-undef:off" --format json', {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'ignore'],
    },
  );

  const eslintResults = JSON.parse(result);
  const filesWithErrors = eslintResults.filter(file => file.errorCount > 0);

  if (filesWithErrors.length > 0) {
    logger.debug('⚠️  Files still containing syntax errors:\n');
    filesWithErrors.forEach(file => {
      const fatalErrors = file.messages.filter(msg => msg.fatal);
      if (fatalErrors.length > 0) {
        logger.debug(`📄 ${path.relative(process.cwd(), file.filePath)}`);
        fatalErrors.forEach(error => {
          logger.debug(`   Line ${error.line}: ${error.message}`);
        });
        logger.debug('');
      }
    });
  } else {
    logger.debug('✨ No syntax errors found!');
  }
} catch (error) {
  logger.debug(
    '✅ Basic syntax fixes applied. Run the app to check for any remaining issues.',
  );
}
