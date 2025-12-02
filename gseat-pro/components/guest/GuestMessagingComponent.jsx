// Migrated from Firebase to pure Supabase
// components/guest/GuestMessagingComponent.jsx
// Messaging component for guest ticket screen

import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import supabaseService from '../../services/supabase/SupabaseService';
import { auth } from '../../services/auth/authAdapter';
import logger from '../../utils/logger/LoggerService.js';

const GuestMessagingComponent = ({
  ticketId,
  guestPhone,
  valetId,
  locationName,
}) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showMessaging, setShowMessaging] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const flatListRef = useRef(null);

  useEffect(() => {
    if (showMessaging && ticketId) {
      loadMessages();
      subscribeToMessages();
      markMessagesAsRead();
    }
  }, [showMessaging, ticketId]);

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

          // Count unread messages
          const unread = formattedMessages.filter(
            msg => msg.sender === 'valet' && !msg.readByGuest,
          ).length;
          setUnreadCount(unread);

          // Scroll to bottom on new message
          if (flatListRef.current && formattedMessages.length > messages.length) {
            setTimeout(() => {
              flatListRef.current?.scrollToEnd({animated: true});
            }, 100);
          }
        },
        onError: error => {
          logger.error('Error subscribing to messages:', error);
        },
      }
    );

    return unsubscribe;
  };

  // Load initial messages
  const loadMessages = async () => {
    try {
      setLoading(true);
      const messageList = await supabaseService.getMany(
        `tickets/${ticketId}/messages`,
        {},
        {orderBy: {field: 'timestamp', direction: 'asc'}}
      );

      const formattedMessages = messageList.map(msg => ({
        ...msg,
        timestamp: msg.timestamp ? new Date(msg.timestamp) : null,
      }));

      setMessages(formattedMessages);
    } catch (error) {
      logger.error('Error loading messages:', error);
    } finally {
      setLoading(false);
    }
  };

  // Mark valet messages as read by guest
  const markMessagesAsRead = async () => {
    try {
      const unreadMessages = await supabaseService.getMany(
        `tickets/${ticketId}/messages`,
        {
          sender: 'valet',
          readByGuest: false,
        }
      );

      for (const message of unreadMessages) {
        await supabaseService.update(`tickets/${ticketId}/messages`, message.id, {
          readByGuest: true,
          readAt: new Date().toISOString(),
        });
      }
    } catch (error) {
      logger.error('Error marking messages as read:', error);
    }
  };

  // Send a message
  const sendMessage = async () => {
    if (!newMessage.trim()) {
      return;
    }

    const messageText = newMessage.trim();

    try {
      setSending(true);
      setNewMessage(''); // Clear input immediately for better UX

      const messageData = {
        text: messageText,
        sender: 'guest',
        senderPhone: guestPhone,
        recipientId: valetId,
        timestamp: new Date().toISOString(),
        readByValet: false,
        readByGuest: true,
        ticketId,
      };

      // Add message to Supabase
      await supabaseService.create(`tickets/${ticketId}/messages`, messageData);

      // Update ticket with last message info
      await supabaseService.update('tickets', ticketId, {
        lastMessage: messageText,
        lastMessageTime: new Date().toISOString(),
        lastMessageSender: 'guest',
        hasUnreadMessages: true,
      });

      // Send push notification to valet
      await sendNotificationToValet(messageText);
    } catch (error) {
      logger.error('Error sending message:', error);
      Alert.alert('Error', 'Failed to send message. Please try again.');
      setNewMessage(messageText); // Restore message on error
    } finally {
      setSending(false);
    }
  };

  // Send push notification to valet
  const sendNotificationToValet = async messageText => {
    try {
      // This would call a Firebase Function to send push notification
      // For now, we'll just log it
      logger.debug('Sending notification to valet:', valetId, messageText);
    } catch (error) {
      logger.error('Error sending notification:', error);
    }
  };

  // Quick message templates
  const quickMessages = [
    'How long until my car is ready?',
    'Please bring my car out front',
    "I'm running 5 minutes late",
    'Can you turn on the AC?',
    'Thank you!',
  ];

  const handleQuickMessage = message => {
    setNewMessage(message);
  };

  // Render individual message
  const renderMessage = ({item}) => {
    const isGuest = item.sender === 'guest';

    return (
      <View
        style={[
          styles.messageBubble,
          isGuest ? styles.guestMessage : styles.valetMessage,
        ]}>
        <Text
          style={[
            styles.messageText,
            isGuest ? styles.guestMessageText : styles.valetMessageText,
          ]}>
          {item.text}
        </Text>
        <Text
          style={[
            styles.messageTime,
            isGuest ? styles.guestMessageTime : styles.valetMessageTime,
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

  // Toggle messaging view
  if (!showMessaging) {
    return (
      <TouchableOpacity
        style={styles.messagingButton}
        onPress={() => setShowMessaging(true)}>
        <View style={styles.messagingButtonContent}>
          <Ionicons name="chatbubble-outline" size={20} color={COLORS.darkBg} />
          <Text style={styles.messagingButtonText}>Message Valet</Text>
          {unreadCount > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>{unreadCount}</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Messages</Text>
        <TouchableOpacity
          onPress={() => setShowMessaging(false)}
          style={styles.closeButton}>
          <Ionicons name="close" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Info Banner */}
      <View style={styles.infoBanner}>
        <Ionicons
          name="information-circle-outline"
          size={16}
          color={COLORS.vegasGold}
        />
        <Text style={styles.infoBannerText}>
          Messages with your valet at {locationName}
        </Text>
      </View>

      {/* Messages List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={COLORS.vegasGold} />
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={item => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messagesList}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons
                name="chatbubbles-outline"
                size={48}
                color={COLORS.textSecondary}
              />
              <Text style={styles.emptyText}>No messages yet</Text>
              <Text style={styles.emptySubtext}>
                Send a message to your valet
              </Text>
            </View>
          }
        />
      )}

      {/* Quick Messages */}
      <View style={styles.quickMessagesContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.quickMessagesScroll}>
          {quickMessages.map((message, index) => (
            <TouchableOpacity
              key={index}
              style={styles.quickMessageButton}
              onPress={() => handleQuickMessage(message)}>
              <Text style={styles.quickMessageText}>{message}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Input Area */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.inputContainer}>
        <TextInput
          style={styles.messageInput}
          placeholder="Type a message..."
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
          onPress={sendMessage}
          disabled={!newMessage.trim() || sending}>
          {sending ? (
            <ActivityIndicator size="small" color={COLORS.darkBg} />
          ) : (
            <Ionicons name="send" size={20} color={COLORS.darkBg} />
          )}
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    marginVertical: 20,
    maxHeight: 500,
    overflow: 'hidden',
  },
  messagingButton: {
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
    paddingVertical: 12,
    marginVertical: 12,
  },
  messagingButtonContent: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  messagingButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  unreadBadge: {
    backgroundColor: COLORS.error,
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  unreadBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: 'bold',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  closeButton: {
    padding: 4,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    padding: 12,
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 8,
  },
  infoBannerText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginLeft: 8,
    flex: 1,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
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
    alignSelf: 'flex-end',
    backgroundColor: COLORS.vegasGold,
  },
  valetMessage: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  messageText: {
    fontSize: 14,
  },
  guestMessageText: {
    color: COLORS.darkBg,
  },
  valetMessageText: {
    color: COLORS.textPrimary,
  },
  messageTime: {
    fontSize: 10,
    marginTop: 4,
  },
  guestMessageTime: {
    color: 'rgba(0, 0, 0, 0.6)',
  },
  valetMessageTime: {
    color: COLORS.textSecondary,
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    marginTop: 12,
  },
  emptySubtext: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 4,
  },
  quickMessagesContainer: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
    paddingVertical: 8,
  },
  quickMessagesScroll: {
    paddingHorizontal: 16,
  },
  quickMessageButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    marginRight: 8,
  },
  quickMessageText: {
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
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 8,
    maxHeight: 100,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.vegasGold,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
});

export default GuestMessagingComponent;
