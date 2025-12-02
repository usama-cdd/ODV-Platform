// /components/voice/QuickConversationModal.jsx

import React, {useState} from 'react';
import {
  View,
  Text,
  Modal,
  FlatList,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const MOCK_USERS = [
  {id: 'user1', name: 'John D.', online: true},
  {id: 'user2', name: 'Sarah M.', online: true},
  {id: 'user3', name: 'Mike T.', online: false},
  {id: 'voice-ai', name: 'Voice AI', online: true},
];

export default function QuickConversationModal({
  visible,
  onClose,
  onStartConversation,
}) {
  const [selectedUsers, setSelectedUsers] = useState([]);

  const toggleUser = userId => {
    if (selectedUsers.includes(userId)) {
      setSelectedUsers(selectedUsers.filter(id => id !== userId));
    } else {
      setSelectedUsers([...selectedUsers, userId]);
    }
  };

  const handleStart = () => {
    if (selectedUsers.length > 0) {
      onStartConversation(selectedUsers);
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.title}>New Conversation</Text>
            <TouchableOpacity onPress={onClose}>
              <Icon name="close" size={24} color="#AEA36D" />
            </TouchableOpacity>
          </View>

          <FlatList
            data={MOCK_USERS}
            keyExtractor={item => item.id}
            renderItem={({item}) => (
              <TouchableOpacity
                style={styles.userRow}
                onPress={() => toggleUser(item.id)}>
                <View style={styles.checkbox}>
                  {selectedUsers.includes(item.id) && (
                    <Icon name="check" size={16} color="#AEA36D" />
                  )}
                </View>
                <Text style={styles.userName}>{item.name}</Text>
                {item.online && <View style={styles.onlineDot} />}
              </TouchableOpacity>
            )}
          />

          <TouchableOpacity style={styles.startButton} onPress={handleStart}>
            <Text style={styles.startButtonText}>Start Conversation</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1A1A1A',
    width: '85%',
    maxHeight: '80%',
    borderRadius: 10,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    color: '#AEA36D',
    fontSize: 18,
    fontWeight: 'bold',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 1,
    borderColor: '#AEA36D',
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    flex: 1,
    color: '#FFF',
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
  },
  startButton: {
    marginTop: 12,
    backgroundColor: '#AEA36D',
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  startButtonText: {
    color: '#1A1A1A',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
