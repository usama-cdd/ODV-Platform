/**
 * DTMFSoundToggle - Toggle button for phone dialer sounds
 * 
 * Allows users to enable/disable DTMF sounds in phone interface
 * 
 * @author ODV Platform Team
 */

import React, { useState, useEffect } from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import DTMFSoundService from '../../services/DTMFSoundService';
import logger from '../../utils/logger/LoggerService';

const DTMFSoundToggle = ({ style }) => {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isAvailable, setIsAvailable] = useState(false);

  useEffect(() => {
    checkAvailability();
  }, []);

  const checkAvailability = async () => {
    try {
      await DTMFSoundService.initialize();
      // In React Native, DTMF is always available (uses haptic feedback)
      setIsAvailable(true);
      setSoundEnabled(DTMFSoundService.isEnabled);
    } catch (error) {
      logger.debug('DTMF initialization failed:', error);
      setIsAvailable(false);
    }
  };

  const toggleSound = () => {
    const newState = !soundEnabled;
    setSoundEnabled(newState);
    DTMFSoundService.setEnabled(newState);
    
    // Play a test tone when enabling
    if (newState) {
      DTMFSoundService.playTone('5').catch(() => {
        // Ignore errors
      });
    }
    
    logger.debug(`🔊 DTMF sounds ${newState ? 'enabled' : 'disabled'}`);
  };

  // Don't render if DTMF is not available
  if (!isAvailable) {
    return null;
  }

  return (
    <TouchableOpacity
      style={[styles.container, style]}
      onPress={toggleSound}
      activeOpacity={0.7}
    >
      <Icon
        name={soundEnabled ? 'volume-high' : 'volume-off'}
        size={20}
        color={soundEnabled ? '#D4AF37' : '#666'}
      />
      <Text style={[styles.text, { color: soundEnabled ? '#D4AF37' : '#666' }]}>
        Sounds
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.3)',
  },
  text: {
    marginLeft: 6,
    fontSize: 12,
    fontWeight: '600',
  },
});

export default DTMFSoundToggle;
