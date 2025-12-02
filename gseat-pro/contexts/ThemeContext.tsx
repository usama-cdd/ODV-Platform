import React, {createContext, useContext, useState, ReactNode} from 'react';
import {useColorScheme} from 'react-native';
import appTheme, {lightColors, darkColors} from '../constants/theme';
import logger from '../utils/logger/LoggerService.js';

interface ThemeContextProps {
  isDarkMode: boolean;
  colors: typeof lightColors | typeof darkColors;
  toggleTheme?: () => void; // Optional: If you want manual switching later
  theme: typeof appTheme;
}

export const ThemeContext = createContext<ThemeContextProps>({
  isDarkMode: false,
  colors: lightColors,
  theme: appTheme,
});

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({children}) => {
  const colorScheme = useColorScheme();
  logger.debug('--- Detected colorScheme:', colorScheme); // Log detected scheme

  // FORCE DARK MODE for testing
  const isDarkMode = true; // Hardcoded to true instead of colorScheme === 'dark'
  logger.debug('--- Using forced dark mode');

  const colors = isDarkMode ? darkColors : lightColors;

  const themeValue = {
    isDarkMode,
    colors,
    theme: appTheme, // Provide the full theme object
  };

  return (
    <ThemeContext.Provider value={themeValue}>{children}</ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
