module.exports = {
  root: true,
  extends: '@react-native',
  ignorePatterns: [
    'archive/**/*',
    'node_modules/**/*',
    'android/**/*',
    'ios/**/*',
    '*.log'
  ],
  rules: {
    // Temporarily relax while cleaning up
    'react-hooks/exhaustive-deps': 'warn',
    'no-unused-vars': 'warn',
    '@typescript-eslint/no-unused-vars': 'warn',
    // Keep strict for critical issues
    'no-undef': 'error',
    'react/jsx-no-undef': 'error',
    'no-dupe-keys': 'error',
    'no-dupe-class-members': 'error'
  },
  overrides: [
    {
      files: ['**/__tests__/**/*', '**/*.test.js', '**/*.test.tsx', '**/e2e/**/*'],
      env: {
        jest: true
      },
      globals: {
        device: 'readonly',
        element: 'readonly',
        by: 'readonly',
        waitFor: 'readonly',
        testHelpers: 'readonly'
      },
      rules: {
        'no-undef': 'warn' // Relax for test files
      }
    }
  ]
};
