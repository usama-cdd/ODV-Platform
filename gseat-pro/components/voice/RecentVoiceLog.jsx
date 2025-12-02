import React, {useState, useEffect} from 'react';
import {View, Text, StyleSheet, FlatList} from 'react-native';
import VoiceLogEntry from './VoiceLogEntry';

// Mock data - would be replaced with Firestore data in production
const MOCK_TRANSMISSIONS = [
  {
    id: '1',
    userId: 'user1',
    userName: 'John D.',
    channelId: 'general',
    timestamp: new Date(Date.now() - 120000).toISOString(),
    duration: 8.5,
    transcription:
      'I need backup at the west entrance, we have a line forming.',
  },
  {
    id: '2',
    userId: 'user2',
    userName: 'Sarah M.',
    channelId: 'general',
    timestamp: new Date(Date.now() - 180000).toISOString(),
    duration: 5.2,
    transcription: 'Copy that, sending two valets your way.',
  },
  {
    id: '3',
    userId: 'voice-ai',
    userName: 'Voice',
    channelId: 'voice-ai',
    timestamp: new Date(Date.now() - 240000).toISOString(),
    duration: 0,
    transcription:
      'There are 12 active valets on shift right now. 3 are on break.',
    isAI: true,
  },
  {
    id: '4',
    userId: 'user3',
    userName: 'Mike T.',
    channelId: 'operations',
    timestamp: new Date(Date.now() - 300000).toISOString(),
    duration: 12.1,
    transcription:
      'We need to restock water bottles at the north station, running low.',
  },
];

const RecentVoiceLog = ({channelId}) => {
  const [transmissions, setTransmissions] = useState([]);

  useEffect(() => {
    // Filter transmissions by channel
    // In production, this would be a Firestore query
    const filteredTransmissions = MOCK_TRANSMISSIONS.filter(
      t => t.channelId === channelId || channelId === 'all',
    ).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    setTransmissions(filteredTransmissions);
  }, [channelId]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Recent Transmissions</Text>

      {transmissions.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No recent transmissions</Text>
        </View>
      ) : (
        <FlatList
          data={transmissions}
          keyExtractor={item => item.id}
          renderItem={({item}) => <VoiceLogEntry transmission={item} />}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#222222',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#333333',
  },
  title: {
    color: '#AEA36D',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  listContent: {
    paddingBottom: 10,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    color: '#666666',
    fontSize: 14,
  },
});

export default RecentVoiceLog;
