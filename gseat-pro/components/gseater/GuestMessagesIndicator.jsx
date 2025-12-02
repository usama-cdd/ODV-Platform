// Migrated from Firebase to pure Supabase
// components/gseater/GuestMessagesIndicator.jsx
// Shows unread guest messages in ticket list and ticket details

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  FlatList,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import supabaseService from '../../services/supabase/SupabaseService';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';

const GuestMessagesIndicator = ({ticketId, guestPhone, style}) => {
  const [unreadCount, setUnreadCount] = useState(0);
  const [messages, setMessages] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (ticketId) {
      subscribeToMessages();
    }
  }, [ticketId]);

  // Subscribe to real-time message updates
  const subscribeToMessages = () => {
    const unsubscribe = supabaseService.subscribeToCollection(
      `tickets/${ticketId}/messages`,
      {
        orderBy: {field: 'timestamp', direction: 'asc'},
        callback: messageList => {
          const formattedMessages = messageList.map(msg => ({
            ...msg,
            timestamp: msg.timestamp ? new Date(msg.timestamp) : null,
          }));
          setMessages(formattedMessages);

          // Count unread messages from guest
          const unread = formattedMessages.filter(
            msg => msg.sender === 'guest' && !msg.readByValet,
          ).length;
          setUnreadCount(unread);
        },
        onError: error => {
          logger.error('Error subscribing to messages:', error);
        },
      }
    );

    return unsubscribe;
  };

  // Mark guest messages as read
  const markMessagesAsRead = async () => {
    try {
      const unreadMessages = await supabaseService.getMany(
        `tickets/${ticketId}/messages`,
        {
          sender: 'guest',
          readByValet: false,
        }
      );

      for (const message of unreadMessages) {
        await supabaseService.update(`tickets/${ticketId}/messages`, message.id, {
          readByValet: true,
          readByValetAt: new Date().toISOString(),
        });
      }
    } catch (error) {
      logger.error('Error marking messages as read:', error);
    }
  };

  // Send reply message
  const sendReply = async () => {
    if (!newMessage.trim()) {
      return;
    }

    try {
      setSending(true);
      const messageText = newMessage.trim();
      setNewMessage('');

      const { data: { user: currentUser } } = await supabase.auth.getUser();
      const messageData = {
        text: messageText,
        sender: 'valet',
        senderId: currentUser.id,
        senderName: currentUser.user_metadata?.name || currentUser.email || 'Valet',
        recipientPhone: guestPhone,
        timestamp: new Date().toISOString(),
        readByValet: true,
        readByGuest: false,
        ticketId,
      };

      await supabaseService.create(`tickets/${ticketId}/messages`, messageData);

      // Update ticket
      await supabaseService.update('tickets', ticketId, {
        lastMessage: messageText,
        lastMessageTime: new Date().toISOString(),
        lastMessageSender: 'valet',
        hasUnreadMessages: true,
      });
    } catch (error) {
      logger.error('Error sending reply:', error);
      Alert.alert('Error', 'Failed to send message');
      // Keep the message text for retry
    } finally {
      setSending(false);
    }
  };

  // Handle opening messages modal
  const handleOpenMessages = () => {
    setShowModal(true);
    markMessagesAsRead();
  };

  // Quick reply templates
  const quickReplies = [
    'Your vehicle will be ready in 5 minutes',
    "I'm preparing your vehicle now",
    'Your car is ready for pickup',
    "No problem, I'll take care of it",
    'Thank you for choosing our service',
  ];

  // Render message item
  const renderMessage = ({item}) => {
    const isValet = item.sender === 'valet';

    return (
      <View
        style={[
          styles.messageBubble,
          isValet ? styles.valetMessage : styles.guestMessage,
        ]}>
        <Text
          style={[
            styles.messageText,
            isValet ? styles.valetMessageText : styles.guestMessageText,
          ]}>
          {item.text}
        </Text>
        <Text
          style={[
            styles.messageTime,
            isValet ? styles.valetMessageTime : styles.guestMessageTime,
          ]}>
          {item.timestamp
            ? item.timestamp.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'Sending...'}
        </Text>
      </View>
    );
  };

  if (unreadCount === 0) {
    return (
      <TouchableOpacity
        style={[styles.messageButton, style]}
        onPress={handleOpenMessages}>
        <Ionicons
          name="chatbubble-outline"
          size={16}
          color={COLORS.textSecondary}
        />
      </TouchableOpacity>
    );
  }

  return (
    <>
      <TouchableOpacity
        style={[styles.messageButton, styles.messageButtonWithBadge, style]}
        onPress={handleOpenMessages}>
        <Ionicons name="chatbubble" size={16} color={COLORS.vegasGold} />
        <View style={styles.unreadBadge}>
          <Text style={styles.unreadBadgeText}>{unreadCount}</Text>
        </View>
      </TouchableOpacity>

      <Modal
        visible={showModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Guest Messages</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Messages List */}
            <FlatList
              data={messages}
              keyExtractor={item => item.id}
              renderItem={renderMessage}
              contentContainerStyle={styles.messagesList}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>No messages yet</Text>
                </View>
              }
            />

            {/* Quick Replies */}
            <View style={styles.quickRepliesContainer}>
              <Text style={styles.quickRepliesTitle}>Quick Replies:</Text>
              <View style={styles.quickRepliesGrid}>
                {quickReplies.map((reply, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.quickReplyButton}
                    onPress={() => setNewMessage(reply)}>
                    <Text style={styles.quickReplyText}>{reply}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Input Area */}
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              style={styles.inputContainer}>
              <TextInput
                style={styles.messageInput}
                placeholder="Type your reply..."
                placeholderTextColor={COLORS.textSecondary}
                value={newMessage}
                onChangeText={setNewMessage}
                multiline
                maxLength={500}
              />
              <TouchableOpacity
                style={[
                  styles.sendButton,
                  (!newMessage.trim() || sending) && styles.sendButtonDisabled,
                ]}
                onPress={sendReply}
                disabled={!newMessage.trim() || sending}>
                {sending ? (
                  <ActivityIndicator size="small" color={COLORS.darkBg} />
                ) : (
                  <Ionicons name="send" size={16} color={COLORS.darkBg} />
                )}
              </TouchableOpacity>
            </KeyboardAvoidingView>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  messageButton: {
    padding: 8,
    borderRadius: 16,
    backgroundColor: COLORS.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  messageButtonWithBadge: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  unreadBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: COLORS.error,
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unreadBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    maxHeight: '80%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  messagesList: {
    padding: 16,
    flexGrow: 1,
  },
  messageBubble: {
    maxWidth: '80%',
    marginVertical: 4,
    padding: 12,
    borderRadius: 16,
  },
  guestMessage: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  valetMessage: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.vegasGold,
  },
  messageText: {
    fontSize: 14,
  },
  guestMessageText: {
    color: COLORS.textPrimary,
  },
  valetMessageText: {
    color: COLORS.darkBg,
  },
  messageTime: {
    fontSize: 10,
    marginTop: 4,
  },
  guestMessageTime: {
    color: COLORS.textSecondary,
  },
  valetMessageTime: {
    color: 'rgba(0, 0, 0, 0.6)',
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 16,
  },
  quickRepliesContainer: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
    padding: 16,
  },
  quickRepliesTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  quickRepliesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickReplyButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginRight: 8,
    marginBottom: 8,
  },
  quickReplyText: {
    color: COLORS.vegasGold,
    fontSize: 12,
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
    alignItems: 'flex-end',
  },
  messageInput: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    maxHeight: 80,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  sendButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.vegasGold,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
});

export default GuestMessagesIndicator;
