// Custom implementation to fix FontAwesome issues
import React from 'react';
import FontAwesomeOriginal from 'react-native-vector-icons/FontAwesome';
import FontAwesome5Original from 'react-native-vector-icons/FontAwesome5';
import FontAwesome6Original from 'react-native-vector-icons/FontAwesome6';
import FoundationOriginal from 'react-native-vector-icons/Foundation';

// Export the components directly
export const FontAwesome = FontAwesomeOriginal;
export const FontAwesome5 = FontAwesome5Original;
export const FontAwesome6 = FontAwesome6Original;
export const Foundation = FoundationOriginal;

// Default export for backward compatibility
export default {
  FontAwesome,
  FontAwesome5,
  FontAwesome6,
  Foundation,
};
