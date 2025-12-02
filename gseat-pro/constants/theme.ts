import {Dimensions} from 'react-native';

const {width, height} = Dimensions.get('window');

export const vegasGold = '#AEA36D';
export const darkBackground = '#121212'; // Common dark theme background
export const darkSurface = '#1E1E1E'; // Slightly lighter surface for cards
export const lightText = '#FFFFFF';
export const darkText = '#000000';
export const lightBackground = '#F5F5F5';
export const lightSurface = '#FFFFFF';
export const successColor = '#4CAF50'; // Green
export const errorColor = '#F44336'; // Red

export const lightColors = {
  primary: vegasGold,
  background: lightBackground,
  card: lightSurface,
  text: darkText,
  border: '#E0E0E0',
  notification: vegasGold, // Example
  success: successColor,
  error: errorColor,
};

export const darkColors = {
  primary: vegasGold,
  background: darkBackground,
  card: darkSurface,
  text: lightText,
  border: '#424242',
  notification: vegasGold, // Example
  success: successColor,
  error: errorColor,
};

export const sizes = {
  // global sizes
  base: 8,
  font: 14,
  radius: 12,
  padding: 24,

  // font sizes
  largeTitle: 40,
  h1: 30,
  h2: 22,
  h3: 16,
  h4: 14,
  body1: 30,
  body2: 22,
  body3: 16,
  body4: 14,
  body5: 12,

  // app dimensions
  width,
  height,
};

export const fonts = {
  largeTitle: {fontSize: sizes.largeTitle},
  h1: {fontSize: sizes.h1, fontWeight: 'bold'},
  h2: {fontSize: sizes.h2, fontWeight: 'bold'},
  h3: {fontSize: sizes.h3, fontWeight: 'bold'},
  h4: {fontSize: sizes.h4, fontWeight: 'bold'},
  body1: {fontSize: sizes.body1},
  body2: {fontSize: sizes.body2},
  body3: {fontSize: sizes.body3},
  body4: {fontSize: sizes.body4},
  body5: {fontSize: sizes.body5},
};

const appTheme = {
  lightColors,
  darkColors,
  sizes,
  fonts,
};

export default appTheme;
