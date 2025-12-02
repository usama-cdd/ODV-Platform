/**
 * G-Seat Pro Color Theme
 * Vegas Gold standard with dark mode support
 */

export const colors = {
  // Primary Vegas Gold
  primary: '#AEA36D',
  primaryLight: '#C4B98A',
  primaryDark: '#8D8456',

  // Backgrounds
  background: '#000000',
  backgroundLight: '#1A1A1A',
  backgroundCard: '#111111',
  backgroundElevated: '#222222',

  // Text
  text: '#FFFFFF',
  textSecondary: '#B0B0B0',
  textMuted: '#808080',
  textDark: '#333333',

  // Status colors
  success: '#4CAF50',
  error: '#F44336',
  warning: '#FF9800',
  info: '#2196F3',

  // Semantic colors
  danger: '#DC3545',
  safe: '#28A745',
  neutral: '#6C757D',

  // Borders and dividers
  border: '#333333',
  borderLight: '#555555',
  divider: '#2A2A2A',

  // Overlays
  overlay: 'rgba(0, 0, 0, 0.7)',
  overlayLight: 'rgba(0, 0, 0, 0.5)',

  // Special purpose
  link: '#4A90E2',
  shadow: 'rgba(0, 0, 0, 0.3)',

  // Badge specific
  badgeBronze: '#CD7F32',
  badgeSilver: '#C0C0C0',
  badgeGold: '#FFD700',
  badgePlatinum: '#E5E4E2',
  badgeDiamond: '#B9F2FF',

  // Activity indicators
  active: '#4CAF50',
  inactive: '#666666',
  pending: '#FF9800',

  // Gradients (for use with LinearGradient)
  gradientPrimary: ['#AEA36D', '#8D8456'],
  gradientSuccess: ['#4CAF50', '#388E3C'],
  gradientDanger: ['#F44336', '#D32F2F'],
  gradientInfo: ['#2196F3', '#1976D2'],
  gradientDark: ['#333333', '#000000'],

  // Chart colors
  chart: {
    primary: '#AEA36D',
    secondary: '#4A90E2',
    tertiary: '#4CAF50',
    quaternary: '#FF9800',
    quinary: '#9C27B0',
  },

  // Social media brand colors
  social: {
    facebook: '#1877F2',
    twitter: '#1DA1F2',
    instagram: '#E4405F',
    linkedin: '#0A66C2',
    youtube: '#FF0000',
  },
};

// Export individual colors for convenience
export const {
  primary,
  primaryLight,
  primaryDark,
  background,
  backgroundLight,
  backgroundCard,
  text,
  textSecondary,
  textMuted,
  success,
  error,
  warning,
  info,
} = colors;

// Helper function to get color with opacity
export const withOpacity = (color, opacity) => {
  const hex = color.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

// Theme object for styled components or theme providers
export const theme = {
  colors,
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  borderRadius: {
    sm: 4,
    md: 8,
    lg: 12,
    xl: 16,
    full: 9999,
  },
  fontSize: {
    xs: 10,
    sm: 12,
    md: 14,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },
  fontWeight: {
    light: '300',
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    heavy: '800',
  },
  shadow: {
    sm: {
      shadowColor: '#000',
      shadowOffset: {width: 0, height: 1},
      shadowOpacity: 0.2,
      shadowRadius: 1.41,
      elevation: 2,
    },
    md: {
      shadowColor: '#000',
      shadowOffset: {width: 0, height: 2},
      shadowOpacity: 0.25,
      shadowRadius: 3.84,
      elevation: 5,
    },
    lg: {
      shadowColor: '#000',
      shadowOffset: {width: 0, height: 4},
      shadowOpacity: 0.3,
      shadowRadius: 4.65,
      elevation: 8,
    },
  },
};

export default theme;
