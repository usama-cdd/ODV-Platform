import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  Alert,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import AIAssistantService from '../../services/AIAssistantService';
import {AuthService as UnifiedAuthService} from '../../services/UnifiedAuthService.js';
import BrandedHeader from '../../components/common/BrandedHeader';
import logger from '../../utils/logger/LoggerService.js';

const {width, height} = Dimensions.get('window');

export default function AIAssistantScreen({navigation}) {
  const VEGAS_GOLD = '#AEA36D';

  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const flatListRef = useRef(null);
  const messagesRef = useRef([]);
  const sessionContextRef = useRef({
    quickHelpSelections: [],
    lastTrigger: 'welcome',
    lastVoiceConfidence: null,
  });

  // Quick help suggestions
  const quickHelp = [
    {
      id: 1,
      text: 'How do I check in to an assignment?',
      icon: 'map-marker-check',
    },
    {id: 2, text: 'Where can I see my earnings?', icon: 'cash'},
    {id: 3, text: 'How do I request time off?', icon: 'calendar-clock'},
    {id: 4, text: 'What badges can I earn?', icon: 'medal'},
    {id: 5, text: 'How do I report an incident?', icon: 'alert-circle'},
    {id: 6, text: 'How do I contact my manager?', icon: 'phone'},
  ];

  useEffect(() => {
    initializeChat();
  }, []);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const initializeChat = () => {
    const welcomeMessage = {
      id: Date.now().toString(),
      text: "Hi! I'm your AI assistant. I can help you with any questions about the app, policies, or procedures. What would you like to know?",
      isUser: false,
      timestamp: new Date(),
      type: 'welcome',
    };
    setMessages([welcomeMessage]);
    messagesRef.current = [welcomeMessage];
    sessionContextRef.current = {
      quickHelpSelections: [],
      lastTrigger: 'welcome',
      lastVoiceConfidence: null,
    };
  };

  const sendMessage = async (messageText, options = {}) => {
    const trimmedText = messageText.trim();
    if (!trimmedText) {
      return;
    }

    const triggerSource = options.source || 'manual';
    const previousMessagesCount = messagesRef.current.length;

    const userMessage = {
      id: Date.now().toString(),
      text: trimmedText,
      isUser: true,
      timestamp: new Date(),
      trigger: triggerSource,
    };

    setMessages(prev => {
      const updated = [...prev, userMessage];
      messagesRef.current = updated;
      return updated;
    });
    setInputText('');
    setLoading(true);

    const currentUser = UnifiedAuthService.getCurrentUser();
    const currentUserId =
      currentUser?.firebaseUser?.uid || currentUser?.firebaseUser?.id;

    if (!currentUser || !currentUserId) {
      const authMessage = {
        id: (Date.now() + 1).toString(),
        text: 'Please sign in to use the AI assistant. Go to the login screen and try again once authenticated.',
        isUser: false,
        timestamp: new Date(),
        type: 'auth_required',
        source: 'auth_required',
        trigger: triggerSource,
      };

      setMessages(prev => {
        const updated = [...prev, authMessage];
        messagesRef.current = updated;
        return updated;
      });
      setLoading(false);
      Alert.alert(
        'Login Required',
        'Please sign in to your account to use the AI assistant.',
      );
      return;
    }

    const assistantContext = {
      screenContext: {
        trigger: triggerSource,
        quickHelpId: options.quickHelpId || null,
        autoSent: Boolean(options.autoSent),
      },
      screenData: {
        totalMessages: previousMessagesCount + 1,
        quickHelpSelections:
          sessionContextRef.current.quickHelpSelections.length,
        voiceConfidence: options.confidence ?? null,
        trigger: triggerSource,
        previousTrigger: sessionContextRef.current.lastTrigger,
        ...(options.screenDataOverrides || {}),
      },
      additionalContext: {
        quickHelpSelections: sessionContextRef.current.quickHelpSelections,
        previousTrigger: sessionContextRef.current.lastTrigger,
        lastVoiceConfidence: sessionContextRef.current.lastVoiceConfidence,
        ...(options.additionalContext || {}),
        userId: currentUserId,
      },
    };

    sessionContextRef.current.lastTrigger = triggerSource;
    if (triggerSource === 'voice' && typeof options.confidence === 'number') {
      sessionContextRef.current.lastVoiceConfidence = options.confidence;
    }

    try {
      const response = await AIAssistantService.sendMessage(
        trimmedText,
        currentUser,
        assistantContext,
      );

      const assistantMessage = {
        id: response.id || (Date.now() + 1).toString(),
        text:
          response.message ||
          response.response ||
          "I'm not sure how to respond to that yet, but I'm learning!",
        isUser: false,
        timestamp: response.timestamp ? new Date(response.timestamp) : new Date(),
        confidence:
          typeof response.confidence === 'number' ? response.confidence : null,
        suggestions: Array.isArray(response.suggestions)
          ? response.suggestions
          : [],
        actions: Array.isArray(response.actions) ? response.actions : [],
        source: response.source,
        trigger: response.trigger || triggerSource,
        rawResponse: response,
      };

      setMessages(prev => {
        const updated = [...prev, assistantMessage];
        messagesRef.current = updated;
        return updated;
      });
    } catch (error) {
      logger.error('❌ Error sending message:', error);
      const errorMessage = {
        id: (Date.now() + 1).toString(),
        text: "I'm sorry, I'm having trouble right now. Please try asking again or contact your manager for immediate help.",
        isUser: false,
        timestamp: new Date(),
        confidence: 0,
        suggestions: ['Contact manager', 'Try voice command'],
        actions: [
          {
            type: 'call',
            number: 'manager',
            label: 'Call Manager',
            icon: 'phone',
          },
        ],
        source: 'error_fallback',
        trigger: triggerSource,
      };

      setMessages(prev => {
        const updated = [...prev, errorMessage];
        messagesRef.current = updated;
        return updated;
      });
    } finally {
      setLoading(false);
    }
  };

  const handleQuickHelp = item => {
    const entry = {
      id: item.id,
      text: item.text,
      timestamp: new Date().toISOString(),
    };
    sessionContextRef.current.quickHelpSelections = [
      ...sessionContextRef.current.quickHelpSelections,
      entry,
    ].slice(-10);

    sendMessage(item.text, {
      source: 'quick_help',
      quickHelpId: item.id,
      additionalContext: {
        quickHelpText: item.text,
      },
    });
  };

  const handleVoiceInput = async () => {
    try {
      setIsListening(true);
      // Integration with Voice Intelligence system
      const voiceResult = await AIAssistantService.processVoiceInput();

      if (voiceResult.success && voiceResult.transcription) {
        setInputText(voiceResult.transcription);
        sessionContextRef.current.lastVoiceConfidence =
          voiceResult.confidence ?? null;
        sessionContextRef.current.lastTrigger = 'voice';

        // Auto-send if confidence is high
        if (voiceResult.confidence > 0.8) {
          await sendMessage(voiceResult.transcription, {
            source: 'voice',
            confidence: voiceResult.confidence,
            autoSent: true,
            additionalContext: {
              voiceSource: voiceResult.source,
            },
          });
        }
      }
    } catch (error) {
      logger.error('❌ Voice input error:', error);
      Alert.alert(
        'Voice Error',
        'Unable to process voice input. Please try typing instead.',
      );
    } finally {
      setIsListening(false);
    }
  };

  const handleActionPress = action => {
    switch (action.type) {
      case 'navigate':
        navigation.navigate(action.screen, action.params);
        break;
      case 'call':
        // Handle phone call
        break;
      case 'search':
        sendMessage(action.query, {source: 'action_search'});
        break;
      default:
        logger.debug('Unknown action:', action);
    }
  };

  const formatSourceLabel = source => {
    if (!source) {
      return '';
    }

    if (typeof source !== 'string') {
      try {
        source = String(source);
      } catch (error) {
        logger.warn('Unexpected source type for AI message:', source);
        return '';
      }
    }

    const normalized = source.toLowerCase();
    if (normalized.includes('digitalocean')) {
      return 'Source: Unified AI Brain (cloud)';
    }
    if (normalized.includes('ollama')) {
      return 'Source: Unified AI Brain (local Ollama)';
    }
    if (normalized.includes('unified')) {
      return 'Source: Unified AI Brain';
    }
    if (normalized.includes('knowledge')) {
      return 'Source: Knowledge base';
    }
    if (normalized.includes('pattern')) {
      return 'Source: Pattern fallback';
    }
    if (normalized.includes('error')) {
      return 'Source: Fallback response';
    }

    return `Source: ${source}`;
  };

  const formatTriggerLabel = trigger => {
    if (!trigger) {
      return '';
    }

    switch (trigger) {
      case 'quick_help':
        return 'Quick Help';
      case 'voice':
        return 'Voice (auto)';
      case 'action_search':
        return 'Smart Action';
      case 'manual':
        return 'Manual';
      case 'keyboard':
        return 'Keyboard';
      default:
        return trigger.replace(/_/g, ' ');
    }
  };

  const renderMessage = ({item}) => {
    const sourceLabel =
      !item.isUser && item.source ? formatSourceLabel(item.source) : '';
    const triggerLabel =
      !item.isUser && item.trigger ? formatTriggerLabel(item.trigger) : '';
    const hasConfidence =
      typeof item.confidence === 'number' && item.confidence >= 0;
    const confidenceLabel = hasConfidence
      ? `Confidence: ${Math.round(item.confidence * 100)}%`
      : '';
    const timestamp =
      item.timestamp instanceof Date
        ? item.timestamp
        : new Date(item.timestamp || Date.now());

    return (
      <View
        style={[
          styles.messageContainer,
          item.isUser ? styles.userMessage : styles.assistantMessage,
        ]}>
        {!item.isUser && (
          <View style={styles.assistantIcon}>
            <MaterialCommunityIcons name="robot" size={24} color={VEGAS_GOLD} />
          </View>
        )}

        <View
          style={[
            styles.messageBubble,
            item.isUser ? styles.userBubble : styles.assistantBubble,
          ]}>
          <Text
            style={[
              styles.messageText,
              item.isUser ? styles.userText : styles.assistantText,
            ]}>
            {item.text}
          </Text>

          {(sourceLabel || confidenceLabel || triggerLabel) && (
            <View style={styles.metaRow}>
              {sourceLabel ? (
                <Text style={styles.sourceText}>{sourceLabel}</Text>
              ) : null}
              {confidenceLabel ? (
                <Text style={styles.confidenceText}>{confidenceLabel}</Text>
              ) : null}
              {triggerLabel ? (
                <Text style={styles.triggerText}>{triggerLabel}</Text>
              ) : null}
            </View>
          )}

          {item.suggestions && item.suggestions.length > 0 && (
            <View style={styles.suggestionsContainer}>
              <Text style={styles.suggestionsTitle}>Related help:</Text>
              {item.suggestions.map((suggestion, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.suggestionButton}
                  onPress={() => sendMessage(suggestion)}>
                  <Text style={styles.suggestionText}>{suggestion}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {item.actions && item.actions.length > 0 && (
            <View style={styles.actionsContainer}>
              {item.actions.map((action, index) => (
                <TouchableOpacity
                  key={index}
                  style={[styles.actionButton, {backgroundColor: VEGAS_GOLD}]}
                  onPress={() => handleActionPress(action)}>
                  <MaterialCommunityIcons
                    name={action.icon || 'arrow-right'}
                    size={16}
                    color="#000"
                  />
                <Text style={styles.actionText}>{action.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <Text style={styles.timestamp}>
          {timestamp.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Text>
      </View>
    );
  };

  const renderQuickHelp = () => (
    <View style={styles.quickHelpContainer}>
      <Text style={[styles.quickHelpTitle, {color: VEGAS_GOLD}]}>
        Quick Help
      </Text>
      <View style={styles.quickHelpGrid}>
        {quickHelp.map(item => (
          <TouchableOpacity
            key={item.id}
            style={styles.quickHelpButton}
            onPress={() => handleQuickHelp(item)}>
            <MaterialCommunityIcons
              name={item.icon}
              size={20}
              color={VEGAS_GOLD}
            />
            <Text style={styles.quickHelpText}>{item.text}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      {/* Branded Header with ODV Logo - Help action in top right */}
      <BrandedHeader
        navigation={navigation}
        rightAction={true}
        rightIcon="help-circle"
        onRightPress={() =>
          Alert.alert(
            'AI Assistant Help',
            'Ask me anything about the app, policies, or procedures. I can help you navigate, find information, or explain how things work.\n\nPowered by real AI models for intelligent responses!',
          )
        }
      />

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={item => item.id}
        style={styles.messagesList}
        ListHeaderComponent={messages.length <= 1 ? renderQuickHelp : null}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd()}
        showsVerticalScrollIndicator={false}
      />

      {/* Loading indicator */}
      {loading && (
        <View style={styles.loadingContainer}>
          <MaterialCommunityIcons
            name="dots-horizontal"
            size={24}
            color={VEGAS_GOLD}
          />
          <Text style={styles.loadingText}>AI is thinking...</Text>
        </View>
      )}

      {/* Input */}
      <View style={styles.inputContainer}>
        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.textInput}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Ask me anything..."
            placeholderTextColor="#9CA3AF"
            multiline
            maxLength={500}
            onSubmitEditing={() =>
              sendMessage(inputText, {source: 'keyboard'})
            }
            blurOnSubmit={false}
          />

          <TouchableOpacity
            style={[
              styles.voiceButton,
              isListening && {backgroundColor: '#F87171'},
            ]}
            onPress={handleVoiceInput}
            disabled={loading}>
            <MaterialCommunityIcons
              name={isListening ? 'microphone' : 'microphone-outline'}
              size={20}
              color={isListening ? '#FFF' : VEGAS_GOLD}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.sendButton,
              {backgroundColor: inputText.trim() ? VEGAS_GOLD : '#374151'},
            ]}
            onPress={() => sendMessage(inputText, {source: 'manual'})}
            disabled={!inputText.trim() || loading}>
            <MaterialCommunityIcons
              name="send"
              size={20}
              color={inputText.trim() ? '#000' : '#9CA3AF'}
            />
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  messagesList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  quickHelpContainer: {
    paddingVertical: 20,
  },
  quickHelpTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  quickHelpGrid: {
    gap: 12,
  },
  quickHelpButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1F2937',
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  quickHelpText: {
    color: '#D1D5DB',
    fontSize: 14,
    flex: 1,
  },
  messageContainer: {
    marginVertical: 8,
    maxWidth: '85%',
  },
  userMessage: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  assistantMessage: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 8,
  },
  assistantIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1F2937',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  messageBubble: {
    borderRadius: 16,
    padding: 12,
  },
  userBubble: {
    backgroundColor: '#AEA36D',
  },
  assistantBubble: {
    backgroundColor: '#1F2937',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  userText: {
    color: '#000',
  },
  assistantText: {
    color: '#F9FAFB',
  },
  timestamp: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  confidenceText: {
    fontSize: 12,
    color: '#9CA3AF',
    fontStyle: 'italic',
    marginLeft: 6,
  },
  sourceText: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  triggerText: {
    fontSize: 12,
    color: '#9CA3AF',
    marginLeft: 6,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 8,
  },
  suggestionsContainer: {
    marginTop: 12,
    gap: 8,
  },
  suggestionsTitle: {
    fontSize: 14,
    color: '#D1D5DB',
    fontWeight: '500',
  },
  suggestionButton: {
    backgroundColor: '#374151',
    padding: 8,
    borderRadius: 8,
  },
  suggestionText: {
    color: '#D1D5DB',
    fontSize: 14,
  },
  actionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  actionText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '500',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  loadingText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontStyle: 'italic',
  },
  inputContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#1F2937',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#1F2937',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  textInput: {
    flex: 1,
    color: '#F9FAFB',
    fontSize: 16,
    maxHeight: 100,
    minHeight: 40,
    textAlignVertical: 'center',
  },
  voiceButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#374151',
  },
  sendButton: {
    padding: 8,
    borderRadius: 20,
  },
});
