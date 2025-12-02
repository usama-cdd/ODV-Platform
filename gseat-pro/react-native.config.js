module.exports = {
  project: {
    android: {
      packageName: 'gseat.pro',
    },
    ios: {},
  },
  dependencies: {
    // Let autolinking handle all packages automatically
    // Removed manual configurations that were causing build issues
  },
  assets: [
    './node_modules/react-native-vector-icons/Fonts',
    './android/app/src/main/assets/fonts/',
    './assets/sounds',
  ],
};
