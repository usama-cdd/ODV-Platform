import React, {useState, useEffect} from 'react';
import {View, Text, StyleSheet, FlatList} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// Mock data - would be replaced with Firestore data in production
const MOCK_USERS = [
  {
    id: 'user1',
    name: 'John D.',
    role: 'valet',
    status: 'active',
    lastActive: new Date().toISOString(),
    channels: ['general', 'operations'],
  },
  {
    id: 'user2',
    name: 'Sarah M.',
    role: 'kot',
    status: 'active',
    lastActive: new Date().toISOString(),
    channels: ['general', 'operations'],
  },
  {
    id: 'user3',
    name: 'Mike T.',
    role: 'valet',
    status: 'away',
    lastActive: new Date(Date.now() - 300000).toISOString(),
    channels: ['general', 'operations'],
  },
  {
    id: 'voice-ai',
    name: 'Voice',
    role: 'ai',
    status: 'active',
    lastActive: new Date().toISOString(),
    channels: ['voice-ai'],
    isAI: true,
  },
];

const VoicePresenceList = ({channelId}) => {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    // Filter users by channel
    // In production, this would be a Firestore query
    const filteredUsers = MOCK_USERS.filter(
      u =>
        u.channels.includes(channelId) || (channelId === 'voice-ai' && u.isAI),
    );

    setUsers(filteredUsers);
  }, [channelId]);

  const renderUserItem = ({item}) => {
    const isAI = item.isAI || item.role === 'ai';
    const statusColor = item.status === 'active' ? '#4CAF50' : '#FFC107';

    return (
      <View style={styles.userItem}>
        <View style={styles.userInfo}>
          <View
            style={[styles.statusIndicator, {backgroundColor: statusColor}]}
          />
          <Icon
            name={isAI ? 'robot' : 'account-circle'}
            size={20}
            color={isAI ? '#4FC3F7' : '#AEA36D'}
          />
          <Text style={[styles.userName, isAI && styles.aiName]}>
            {item.name}
          </Text>
        </View>

        <View style={styles.roleContainer}>
          <Text style={styles.roleText}>
            {isAI ? 'AI' : item.role.toUpperCase()}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Active Users ({users.length})</Text>

      {users.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No active users in this channel</Text>
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={item => item.id}
          renderItem={renderUserItem}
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
    paddingBottom: 5,
  },
  userItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  userName: {
    color: '#FFFFFF',
    fontSize: 14,
    marginLeft: 5,
  },
  aiName: {
    color: '#4FC3F7',
  },
  roleContainer: {
    backgroundColor: '#333333',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  roleText: {
    color: '#AEA36D',
    fontSize: 10,
    fontWeight: 'bold',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  emptyText: {
    color: '#666666',
    fontSize: 14,
  },
});

export default VoicePresenceList;
