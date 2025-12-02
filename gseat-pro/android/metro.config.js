const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

const config = {
  watchFolders: [],
  resolver: {
    blockList: [
      // Exclude build directories that cause watch errors
      /.*\/android\/build\/.*/,
      /.*\/ios\/build\/.*/,
      /.*\/node_modules\/.*\/android\/build\/.*/,
    ],
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
