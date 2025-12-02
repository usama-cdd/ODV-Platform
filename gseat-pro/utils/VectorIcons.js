/**
 * VectorIcons.js - Comprehensive vector icons compatibility layer
 *
 * This file provides a unified interface for all vector icons used in the app,
 * regardless of whether they come from @expo/vector-icons or react-native-vector-icons.
 *
 * It directly exports all icon components to avoid import path resolution issues.
 */

// Import all required icon sets from react-native-vector-icons
import IoniconsOriginal from 'react-native-vector-icons/Ionicons';
import FontAwesomeOriginal from 'react-native-vector-icons/FontAwesome';
import FontAwesome5Original from 'react-native-vector-icons/FontAwesome5';
import FontAwesome6Original from 'react-native-vector-icons/FontAwesome6';
import MaterialCommunityIconsOriginal from 'react-native-vector-icons/MaterialCommunityIcons';
import MaterialIconsOriginal from 'react-native-vector-icons/MaterialIcons';
import OcticonsOriginal from 'react-native-vector-icons/Octicons';
import EntypoOriginal from 'react-native-vector-icons/Entypo';
import FeatherOriginal from 'react-native-vector-icons/Feather';
import AntDesignOriginal from 'react-native-vector-icons/AntDesign';
import FoundationOriginal from 'react-native-vector-icons/Foundation';
import EvilIconsOriginal from 'react-native-vector-icons/EvilIcons';
import SimpleLineIconsOriginal from 'react-native-vector-icons/SimpleLineIcons';
import ZocialOriginal from 'react-native-vector-icons/Zocial';
import FontistoOriginal from 'react-native-vector-icons/Fontisto';

// Export icons with the same interface as @expo/vector-icons
export const Ionicons = IoniconsOriginal;
export const FontAwesome = FontAwesomeOriginal;
export const FontAwesome5 = FontAwesome5Original;
export const FontAwesome6 = FontAwesome6Original;
export const MaterialCommunityIcons = MaterialCommunityIconsOriginal;
export const MaterialIcons = MaterialIconsOriginal;
export const Octicons = OcticonsOriginal;
export const Entypo = EntypoOriginal;
export const Feather = FeatherOriginal;
export const AntDesign = AntDesignOriginal;
export const Foundation = FoundationOriginal;
export const EvilIcons = EvilIconsOriginal;
export const SimpleLineIcons = SimpleLineIconsOriginal;
export const Zocial = ZocialOriginal;
export const Fontisto = FontistoOriginal;

// Default export for backward compatibility
export default {
  Ionicons,
  FontAwesome,
  FontAwesome5,
  FontAwesome6,
  MaterialCommunityIcons,
  MaterialIcons,
  Octicons,
  Entypo,
  Feather,
  AntDesign,
  Foundation,
  EvilIcons,
  SimpleLineIcons,
  Zocial,
  Fontisto,
};
