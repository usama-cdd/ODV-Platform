#!/usr/bin/env node

/**
 * Path Resolver Hook
 * Dynamically resolves the correct path for hooks regardless of environment
 * Works on both local machines and Runpod
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Check which path exists
const POSSIBLE_PATHS = [
  '/workspace/odv-platform',
  '/home/fresh4lyph/odv-platform', 
  process.cwd(),
  path.resolve(__dirname, '../..')
];

function findProjectRoot() {
  for (const testPath of POSSIBLE_PATHS) {
    if (fs.existsSync(path.join(testPath, '.claude', 'hooks'))) {
      return testPath;
    }
  }
  // Fallback to current working directory
  return process.cwd();
}

const PROJECT_ROOT = findProjectRoot();
const HOOK_NAME = process.argv[2];
const ARGS = process.argv.slice(3).join(' ');

if (!HOOK_NAME) {
  console.error('Usage: node path-resolver.js <hook-name> [args...]');
  process.exit(1);
}

const hookPath = path.join(PROJECT_ROOT, '.claude', 'hooks', HOOK_NAME);

if (!fs.existsSync(hookPath)) {
  console.error(`Hook not found: ${hookPath}`);
  process.exit(1);
}

// Execute the actual hook with resolved path
try {
  const result = execSync(`node "${hookPath}" ${ARGS}`, {
    stdio: 'inherit',
    env: { ...process.env, PROJECT_ROOT }
  });
} catch (error) {
  // Let the original hook handle its own errors
  process.exit(error.status || 1);
}