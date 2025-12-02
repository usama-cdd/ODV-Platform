// /components/voice/UnifiedFeed.jsx

import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  FlatList,
  TextInput,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import VoiceLogEntry from './VoiceLogEntry';
import {fetchUnifiedFeed} from '../../services/voice/unifiedFeedService';
import {sendTextMessage} from '../../services/voice/sendTextService';
import logger from '../../utils/logger/LoggerService.js';

export default function UnifiedFeed({channelId}) {
  const [feedItems, setFeedItems] = useState([]);
  const [textInput, setTextInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const flatListRef = useRef(null);

  useEffect(() => {
    const fetchFeed = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchUnifiedFeed(channelId);
        setFeedItems(data);
      } catch (err) {
        logger.error('Error fetching feed:', err);
        setError('Could not load messages. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchFeed();

    // Set up periodic refresh (every 30 seconds)
    const refreshInterval = setInterval(fetchFeed, 30000);
    return () => clearInterval(refreshInterval);
  }, [channelId]);

  const handleSendText = async () => {
    if (!textInput.trim()) {
      return;
    }

    const messageContent = textInput.trim();
    setTextInput('');
    setSending(true);

    try {
      // Send message to Firestore
      const newMessage = await sendTextMessage(channelId, messageContent);

      // Optimistically add to feed
      setFeedItems(prev => [newMessage, ...prev]);

      // Scroll to bottom to show new message
      if (flatListRef.current) {
        flatListRef.current.scrollToOffset({offset: 0, animated: true});
      }
    } catch (err) {
      logger.error('Error sending message:', err);
      setError('Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const renderItem = ({item}) => {
    if (item.type === 'voice') {
      return <VoiceLogEntry transmission={item} />;
    } else if (item.type === 'text') {
      return (
        <View style={styles.textBubble}>
          <TextInput
            style={styles.textContent}
            editable={false}
            value={item.content}
          />
        </View>
      );
    } else {
      return null;
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FlatList
        data={feedItems}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        inverted // So newest messages are at bottom
      />

      {/* Loading indicator */}
      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color="#AEA36D" size="small" />
        </View>
      )}

      {/* Error message */}
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Text input bar */}
      <View style={styles.inputBar}>
        <TextInput
          style={styles.textInput}
          placeholder="Type a reply..."
          placeholderTextColor="#666"
          value={textInput}
          onChangeText={setTextInput}
          onSubmitEditing={handleSendText}
          returnKeyType="send"
          editable={!sending}
        />
        <TouchableOpacity
          style={styles.sendButton}
          onPress={handleSendText}
          disabled={sending || !textInput.trim()}>
          {sending ? (
            <ActivityIndicator size="small" color="#AEA36D" />
          ) : (
            <Icon name="send" size={20} color="#AEA36D" />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  listContent: {
    padding: 10,
  },
  textBubble: {
    backgroundColor: '#333',
    padding: 10,
    borderRadius: 8,
    marginVertical: 4,
    maxWidth: '80%',
    alignSelf: 'flex-start',
  },
  textContent: {
    color: '#FFF',
    fontSize: 14,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderTopColor: '#AEA36D',
    borderTopWidth: 1,
    backgroundColor: '#222',
  },
  textInput: {
    flex: 1,
    height: 40,
    paddingHorizontal: 12,
    paddingRight: 40,
    color: '#FFF',
    backgroundColor: '#2A2A2A',
    borderRadius: 20,
  },
  sendButton: {
    position: 'absolute',
    right: 16,
    height: 40,
    width: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    padding: 10,
    alignItems: 'center',
  },
  errorContainer: {
    padding: 10,
    backgroundColor: 'rgba(255, 0, 0, 0.1)',
    borderRadius: 5,
    margin: 10,
  },
  errorText: {
    color: '#FF6B6B',
    textAlign: 'center',
  },
});
