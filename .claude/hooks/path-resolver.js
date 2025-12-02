#!/usr/bin/env node

/**
 * Path Resolver Hook for Claude Code
 * Resolves and validates file paths for NOW.md maintenance system
 */

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Get the argument passed (expected to be the maintenance script name)
const scriptName = process.argv[2];

if (!scriptName) {
  console.error('Error: No script name provided');
  process.exit(1);
}

// Define the base paths
const projectRoot = path.resolve(__dirname, '../..');
const possiblePaths = [
  path.join(projectRoot, '.claude', 'hooks', scriptName),
  path.join(projectRoot, 'scripts', scriptName),
  path.join(projectRoot, scriptName),
];

// Try to find the script
let resolvedPath = null;
for (const possiblePath of possiblePaths) {
  if (fs.existsSync(possiblePath)) {
    resolvedPath = possiblePath;
    break;
  }
}

if (!resolvedPath) {
  console.error(`Error: Could not find script: ${scriptName}`);
  console.error('Searched in:');
  possiblePaths.forEach(p => console.error(`  - ${p}`));
  process.exit(1);
}

// Output the resolved path for the caller
console.log(resolvedPath);
process.exit(0);