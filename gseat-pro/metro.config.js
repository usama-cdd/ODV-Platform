const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');
const path = require('path');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  watcher: {
    // Use node watcher instead of watchman if permission issues occur
    watchman: {
      deferStates: ['hg.update'],
    },
  },
  watchFolders: [
    // Add Lots directory to watchFolders (now sourced from odv-truest)
    path.resolve(__dirname, '../odv-truest/src/lots'),
    // Add BricksOS directory for cross-platform shared logic
    path.resolve(__dirname, '../bricksOS'),
  ],
  resolver: {
    // Block problematic directories that cause watch errors
    blockList: [
      /.*\/android\/build\/.*/,
      /.*\/ios\/build\/.*/,
      /.*\/node_modules\/.*\/android\/build\/.*/,
    ],
    // Allow imports from parent directories
    disableHierarchicalLookup: false,
    // Add node_modules from parent directory
    nodeModulesPaths: [
      path.resolve(__dirname, './node_modules'),
      path.resolve(__dirname, '../node_modules'),
    ],
    // Configure alias resolution
    extraNodeModules: {
      '@': path.resolve(__dirname, './'),
    },
    // Map Firebase imports to Supabase adapters
    resolveRequest: (context, moduleName, platform) => {
      // Redirect odv-truest imports to gseat-pro equivalents
      if (moduleName.includes('../../../odv-truest/src/lib/supabase')) {
        return {
          filePath: path.resolve(__dirname, './utils/supabase.js'),
          type: 'sourceFile',
        };
      }

      // Handle @/lib/supabase imports
      if (moduleName === '@/lib/supabase') {
        return {
          filePath: path.resolve(__dirname, './lib/supabase.js'),
          type: 'sourceFile',
        };
      }

      // Redirect Firebase Firestore imports to our adapter
      if (moduleName === '@/services/firebase/firestoreAdapter') {
        return {
          filePath: path.resolve(__dirname, './services/firebase/firestoreAdapter.js'),
          type: 'sourceFile',
        };
      }

      // Redirect Firebase Auth imports to our adapter
      if (moduleName === '@/services/auth/authAdapter') {
        return {
          filePath: path.resolve(__dirname, './services/auth/authAdapter.js'),
          type: 'sourceFile',
        };
      }

      // Redirect Firebase Storage imports to our adapter
      if (moduleName === '@/services/firebase/storageAdapter') {
        return {
          filePath: path.resolve(__dirname, './services/firebase/storageAdapter.js'),
          type: 'sourceFile',
        };
      }

      const shimMap = {
        'expo-notifications': './shims/expo-notifications.js',
        'expo-device': './shims/expo-device.js',
        'expo-constants': './shims/expo-constants.js',
        'expo-haptics': './shims/expo-haptics.js',
        'expo-speech': './shims/expo-speech.js',
        'expo-av': './shims/expo-av.js',
        'expo-location': './shims/expo-location.js',
        '@invertase/react-native-apple-authentication': './shims/apple-auth.js',
      };

      if (shimMap[moduleName]) {
        return {
          filePath: path.resolve(__dirname, shimMap[moduleName]),
          type: 'sourceFile',
        };
      }

      // Default resolution for other modules
      return context.resolveRequest(context, moduleName, platform);
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
