/**
 * Script to fix vector icons imports across the project
 * This script replaces all @expo/vector-icons imports with our custom VectorIcons compatibility layer
 */

const fs = require('fs');
const path = require('path');
const {execSync} = require('child_process');

// Get all JS and JSX files in the project
const findCommand =
  'find /home/fresh4lyph/odv-platform/valet-pro -type f -name "*.js" -o -name "*.jsx" | grep -v "node_modules" | grep -v "scripts/fix-vector-icons.js"';
const files = execSync(findCommand).toString().trim().split('\n');

// Counter for modified files
let modifiedCount = 0;

files.forEach(filePath => {
  if (!filePath) {
    return;
  }

  try {
    // Read file content
    const content = fs.readFileSync(filePath, 'utf8');

    // Check if file contains @expo/vector-icons imports
    if (content.includes('@expo/vector-icons')) {
      // Replace imports
      const newContent = content.replace(
        /import\s+\{\s*([^}]+)\s*\}\s+from\s+['"]@expo\/vector-icons['"]/g,
        "import { $1 } from '../../utils/VectorIcons'",
      );

      // Fix relative paths based on file location
      let fixedContent = newContent;
      const relativePath = path.relative(
        path.dirname(filePath),
        '/home/fresh4lyph/odv-platform/valet-pro/utils',
      );
      const properPath = relativePath.startsWith('.')
        ? relativePath
        : './' + relativePath;

      fixedContent = newContent.replace(
        /from\s+['"]\.\.\/\.\.\/utils\/VectorIcons['"]/g,
        `from '${properPath}/VectorIcons'`,
      );

      // Write updated content back to file
      fs.writeFileSync(filePath, fixedContent);
      modifiedCount++;
      logger.debug(`Updated: ${filePath}`);
    }
  } catch (error) {
    logger.error(`Error processing ${filePath}:`, error);
  }
});

logger.debug(`\nDone! Modified ${modifiedCount} files.`);
