import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const formatTime = timestamp => {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
};

const VoiceLogEntry = ({transmission}) => {
  const isAI = transmission.userId === 'voice-ai' || transmission.isAI;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <Icon
            name={isAI ? 'robot' : 'account-circle'}
            size={16}
            color={isAI ? '#4FC3F7' : '#AEA36D'}
          />
          <Text style={[styles.userName, isAI && styles.aiName]}>
            {transmission.userName}
          </Text>
        </View>
        <Text style={styles.timestamp}>
          {formatTime(transmission.timestamp)}
        </Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.transcription}>{transmission.transcription}</Text>
      </View>

      {!isAI && transmission.duration > 0 && (
        <View style={styles.footer}>
          <Text style={styles.duration}>
            {transmission.duration.toFixed(1)}s
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#AEA36D',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userName: {
    color: '#AEA36D',
    fontWeight: 'bold',
    fontSize: 14,
    marginLeft: 5,
  },
  aiName: {
    color: '#4FC3F7',
  },
  timestamp: {
    color: '#888888',
    fontSize: 12,
  },
  content: {
    marginBottom: 5,
  },
  transcription: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 20,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  duration: {
    color: '#888888',
    fontSize: 12,
  },
});

export default VoiceLogEntry;
