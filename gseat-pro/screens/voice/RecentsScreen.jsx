import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import QuickConversationModal from '../../components/voice/QuickConversationModal';

// Mock data for recent conversations
const MOCK_RECENTS = [
  {
    id: 'conv1',
    participants: [
      {id: 'user1', name: 'John D.'},
      {id: 'user2', name: 'Sarah M.'},
    ],
    lastMessage: 'ETA 5 minutes',
    timestamp: '10:30 AM',
    unread: 2,
  },
  {
    id: 'conv2',
    participants: [
      {id: 'user3', name: 'Mike T.'},
      {id: 'voice-ai', name: 'Voice AI'},
    ],
    lastMessage: "I'll check the schedule",
    timestamp: 'Yesterday',
    unread: 0,
  },
  {
    id: 'conv3',
    participants: [
      {id: 'user1', name: 'John D.'},
      {id: 'user3', name: 'Mike T.'},
      {id: 'voice-ai', name: 'Voice AI'},
    ],
    lastMessage: 'Parking spot confirmed',
    timestamp: 'Mon',
    unread: 0,
  },
];

const RecentsScreen = () => {
  const [recents, setRecents] = useState(MOCK_RECENTS);
  const [modalVisible, setModalVisible] = useState(false);

  // Handle starting a new conversation
  const handleStartConversation = selectedUserIds => {
    // Create a new conversation with selected users
    const newConversation = {
      id: `conv${recents.length + 1}`,
      participants: selectedUserIds.map(id => {
        // Find user details from the mock users in QuickConversationModal
        const mockUsers = [
          {id: 'user1', name: 'John D.'},
          {id: 'user2', name: 'Sarah M.'},
          {id: 'user3', name: 'Mike T.'},
          {id: 'voice-ai', name: 'Voice AI'},
        ];
        const user = mockUsers.find(user => user.id === id);
        return {id, name: user?.name || 'Unknown User'};
      }),
      lastMessage: 'New conversation started',
      timestamp: 'Now',
      unread: 0,
    };

    // Add the new conversation to the top of the list
    setRecents([newConversation, ...recents]);
    setModalVisible(false);
  };

  // Render each conversation item
  const renderItem = ({item}) => {
    // Get participant names for display
    const participantNames = item.participants.map(p => p.name).join(', ');

    return (
      <TouchableOpacity style={styles.conversationItem}>
        <View style={styles.conversationAvatar}>
          <Icon name="account-group" size={24} color="#AEA36D" />
        </View>
        <View style={styles.conversationContent}>
          <View style={styles.conversationHeader}>
            <Text style={styles.conversationTitle}>{participantNames}</Text>
            <Text style={styles.conversationTime}>{item.timestamp}</Text>
          </View>
          <View style={styles.conversationFooter}>
            <Text style={styles.conversationMessage} numberOfLines={1}>
              {item.lastMessage}
            </Text>
            {item.unread > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadText}>{item.unread}</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Recent Conversations</Text>
      </View>

      <FlatList
        data={recents}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
      />

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setModalVisible(true)}>
        <Icon name="message-plus" size={24} color="#111" />
      </TouchableOpacity>

      {/* Quick Conversation Modal */}
      <QuickConversationModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onStartConversation={handleStartConversation}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  header: {
    height: 60,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#AEA36D',
  },
  listContent: {
    paddingBottom: 80, // Space for FAB
  },
  conversationItem: {
    flexDirection: 'row',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  conversationAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  conversationContent: {
    flex: 1,
    justifyContent: 'center',
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  conversationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  conversationTime: {
    fontSize: 12,
    color: '#999',
  },
  conversationFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  conversationMessage: {
    flex: 1,
    fontSize: 14,
    color: '#CCC',
  },
  unreadBadge: {
    backgroundColor: '#AEA36D',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  unreadText: {
    color: '#111',
    fontSize: 12,
    fontWeight: 'bold',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#AEA36D',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
});

export default RecentsScreen;
