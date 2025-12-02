import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Animated,
  Modal,
  SafeAreaView,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useAuth} from '../../hooks/useAuth';
import logger from '../../utils/logger/LoggerService.js';

/**
 * GSeatAssistanceChat - Native AI assistance for GSeat Pro
 * Mobile-optimized platform intelligence for valets and KOTs
 * Supports Voice/Logic/Opal access levels
 */
const GSeatAssistanceChat = ({
  userRole = 'valet',
  isVisible = false,
  onClose,
  embedded = false,
}) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const scrollViewRef = useRef();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const {user} = useAuth();

  // Screen dimensions for responsive design
  const {width: screenWidth, height: screenHeight} = Dimensions.get('window');
  const isSmallScreen = screenHeight < 700;

  // Access levels based on role
  const getAccessLevel = () => {
    const levels = {
      valet: 'LOGIC',
      kot: 'VOICE',
      council: 'OPAL',
    };
    return levels[userRole] || 'LOGIC';
  };

  const currentAccessLevel = getAccessLevel();

  useEffect(() => {
    if (isVisible) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();

      if (messages.length === 0) {
        initializeChat();
      }
    }
  }, [isVisible]);

  const initializeChat = () => {
    const welcomeMessages = {
      LOGIC:
        "👋 Welcome to GSeat Pro Assistant! I'm here to help with check-ins, assignments, earnings, and daily operations.",
      VOICE:
        '🎯 Welcome, KOT! I can assist with team management, approvals, and operational insights.',
      OPAL: '👑 Executive Assistant ready. I provide strategic insights and comprehensive analytics.',
    };

    addMessage(welcomeMessages[currentAccessLevel], 'assistant', {
      type: 'welcome',
      accessLevel: currentAccessLevel,
    });
  };

  const addMessage = (content, sender = 'user', metadata = {}) => {
    setMessages(prev => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        content,
        sender,
        timestamp: new Date(),
        metadata,
      },
    ]);
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({animated: true});
    }, 100);
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Quick action suggestions based on role
  const getQuickActions = () => {
    const actions = {
      valet: [
        {icon: 'check-circle', label: 'Check In', query: 'How do I check in?'},
        {
          icon: 'clipboard-list',
          label: 'Assignments',
          query: 'Show my assignments',
        },
        {icon: 'wallet', label: 'Earnings', query: 'Check my earnings'},
        {icon: 'calendar', label: 'Schedule', query: 'View my schedule'},
      ],
      kot: [
        {
          icon: 'account-group',
          label: 'Team Status',
          query: 'Show team status',
        },
        {icon: 'check-all', label: 'Approvals', query: 'Pending approvals'},
        {icon: 'chart-line', label: 'Metrics', query: 'Team performance'},
        {icon: 'alert-circle', label: 'Issues', query: 'Active issues'},
      ],
      council: [
        {icon: 'chart-pie', label: 'Analytics', query: 'Platform analytics'},
        {icon: 'currency-usd', label: 'Revenue', query: 'Revenue report'},
        {icon: 'shield-check', label: 'Compliance', query: 'Compliance status'},
        {icon: 'trending-up', label: 'Growth', query: 'Growth metrics'},
      ],
    };
    return actions[userRole] || actions.valet;
  };

  const processQuery = async query => {
    setIsProcessing(true);
    setShowSuggestions(false);

    addMessage(query, 'user');

    try {
      // Get auth token
      const authToken = await AsyncStorage.getItem('authToken');

      // Show processing indicator
      addMessage('Processing...', 'system', {type: 'processing'});

      // Call assistance API
      const response = await fetch('https://api.odvpark.com/v1/assistance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
          'X-Platform': 'gseat-pro',
          'X-Access-Level': currentAccessLevel,
        },
        body: JSON.stringify({
          query,
          context: {
            user_role: userRole,
            user_id: user?.uid,
            access_level: currentAccessLevel,
            platform: 'gseat-pro',
            device: Platform.OS,
          },
        }),
      });

      const data = await response.json();

      // Remove processing message
      setMessages(prev => prev.filter(m => m.metadata?.type !== 'processing'));

      // Handle response based on type
      if (data.success) {
        formatResponse(data);
      } else {
        throw new Error(data.message || 'Failed to get assistance');
      }
    } catch (error) {
      logger.error('Assistance error:', error);

      // Remove processing message
      setMessages(prev => prev.filter(m => m.metadata?.type !== 'processing'));

      // Provide offline assistance
      provideOfflineHelp(query);
    } finally {
      setIsProcessing(false);
    }
  };

  const formatResponse = data => {
    const {type, content} = data;

    if (type === 'app_usage_assistance' && content.guidance) {
      let response = `📱 ${content.guidance.feature}\n\n`;

      if (content.guidance.steps) {
        response += 'Steps:\n';
        content.guidance.steps.forEach((step, idx) => {
          response += `${idx + 1}. ${step}\n`;
        });
      }

      if (content.guidance.tips) {
        response += '\n💡 Tips:\n';
        content.guidance.tips.forEach(tip => {
          response += `• ${tip}\n`;
        });
      }

      addMessage(response, 'assistant', {
        type: 'app_usage',
        accessLevel: currentAccessLevel,
      });
    } else if (type === 'policy_assistance' && content.guidance) {
      let response = `📋 ${content.guidance.title}\n\n`;

      if (content.guidance.key_points) {
        content.guidance.key_points.forEach(point => {
          response += `✓ ${point}\n`;
        });
      }

      addMessage(response, 'assistant', {
        type: 'policy',
        accessLevel: currentAccessLevel,
      });
    } else {
      // General response
      addMessage(
        content.answer || 'I can help you with that. Please be more specific.',
        'assistant',
        {type, accessLevel: currentAccessLevel},
      );
    }

    // Add suggestions if available
    if (content.suggestions && content.suggestions.length > 0) {
      setTimeout(() => {
        addMessage('You might also want to know:', 'system', {
          type: 'suggestions',
          items: content.suggestions,
        });
      }, 500);
    }
  };

  const provideOfflineHelp = query => {
    const queryLower = query.toLowerCase();

    // Offline help patterns
    if (queryLower.includes('check') && queryLower.includes('in')) {
      addMessage(
        '📍 Check-In Process (Offline):\n\n' +
          '1. Open GSeat Pro app\n' +
          '2. Tap the Check In button\n' +
          '3. Allow location access\n' +
          '4. Confirm arrival\n\n' +
          'Note: You need internet connection to complete check-in.',
        'assistant',
        {type: 'offline', accessLevel: currentAccessLevel},
      );
    } else if (queryLower.includes('earning') || queryLower.includes('pay')) {
      addMessage(
        '💰 Earnings Info (Offline):\n\n' +
          '• Weekly payouts every Friday\n' +
          '• Early payout available (1.5% fee)\n' +
          '• Minimum $50 for early payout\n' +
          '• Check Wallet tab for details\n\n' +
          'Connect to internet for current balance.',
        'assistant',
        {type: 'offline', accessLevel: currentAccessLevel},
      );
    } else {
      addMessage(
        "📡 You're currently offline. Common tasks:\n\n" +
          '• Check In: Home screen button\n' +
          '• Assignments: Assignments tab\n' +
          '• Earnings: Wallet tab\n' +
          '• Schedule: Calendar tab\n\n' +
          'Connect to internet for full assistance.',
        'assistant',
        {type: 'offline', accessLevel: currentAccessLevel},
      );
    }
  };

  const handleSend = () => {
    const query = input.trim();
    if (!query || isProcessing) {
      return;
    }

    setInput('');
    processQuery(query);
  };

  const handleQuickAction = query => {
    processQuery(query);
  };

  // Message bubble component
  const MessageBubble = ({message}) => {
    const isUser = message.sender === 'user';
    const isSystem = message.sender === 'system';

    return (
      <View
        style={{
          alignSelf: isUser ? 'flex-end' : 'flex-start',
          maxWidth: '80%',
          marginVertical: 4,
        }}>
        <View
          style={{
            backgroundColor: isUser
              ? '#D4AF37'
              : isSystem
              ? '#374151'
              : '#1F2937',
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 12,
            borderTopLeftRadius: !isUser ? 0 : 12,
            borderTopRightRadius: isUser ? 0 : 12,
          }}>
          <Text
            style={{
              color: isUser ? '#000' : '#FFF',
              fontSize: 14,
              fontStyle: isSystem ? 'italic' : 'normal',
            }}>
            {message.content}
          </Text>

          {message.metadata?.type === 'suggestions' &&
            message.metadata?.items && (
              <View style={{marginTop: 8}}>
                {message.metadata.items.map((item, idx) => (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => handleQuickAction(item)}
                    style={{
                      backgroundColor: '#4B5563',
                      padding: 6,
                      marginTop: 4,
                      borderRadius: 6,
                    }}>
                    <Text style={{color: '#E5E7EB', fontSize: 12}}>
                      → {item}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
        </View>

        {message.metadata?.accessLevel && (
          <Text
            style={{
              fontSize: 10,
              color: '#9CA3AF',
              marginTop: 2,
              alignSelf: isUser ? 'flex-end' : 'flex-start',
            }}>
            {message.metadata.accessLevel}
          </Text>
        )}
      </View>
    );
  };

  // Main render
  const renderContent = () => (
    <SafeAreaView style={{flex: 1, backgroundColor: '#111827'}}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{flex: 1}}>
        {/* Header */}
        <View
          style={{
            backgroundColor: '#D4AF37',
            paddingHorizontal: 16,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
          <View style={{flexDirection: 'row', alignItems: 'center'}}>
            <Icon name="robot" size={24} color="#000" />
            <View style={{marginLeft: 12}}>
              <Text style={{fontSize: 16, fontWeight: 'bold', color: '#000'}}>
                GSeat Assistant
              </Text>
              <Text style={{fontSize: 12, color: '#000', opacity: 0.8}}>
                {currentAccessLevel} Access • AI Powered
              </Text>
            </View>
          </View>

          {!embedded && (
            <TouchableOpacity onPress={onClose}>
              <Icon name="close" size={24} color="#000" />
            </TouchableOpacity>
          )}
        </View>

        {/* Messages */}
        <ScrollView
          ref={scrollViewRef}
          style={{flex: 1, padding: 16}}
          showsVerticalScrollIndicator={false}>
          {messages.map(message => (
            <MessageBubble key={message.id} message={message} />
          ))}

          {/* Quick actions */}
          {showSuggestions && messages.length <= 1 && (
            <View style={{marginTop: 20}}>
              <Text style={{color: '#9CA3AF', fontSize: 14, marginBottom: 12}}>
                Quick actions:
              </Text>
              <View style={{flexDirection: 'row', flexWrap: 'wrap'}}>
                {getQuickActions().map((action, idx) => (
                  <TouchableOpacity
                    key={idx}
                    onPress={() => handleQuickAction(action.query)}
                    style={{
                      backgroundColor: '#374151',
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 20,
                      flexDirection: 'row',
                      alignItems: 'center',
                      margin: 4,
                    }}>
                    <Icon name={action.icon} size={16} color="#D4AF37" />
                    <Text
                      style={{color: '#E5E7EB', fontSize: 12, marginLeft: 6}}>
                      {action.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Processing indicator */}
          {isProcessing && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: '#374151',
                padding: 12,
                borderRadius: 12,
                alignSelf: 'flex-start',
                marginTop: 8,
              }}>
              <ActivityIndicator size="small" color="#D4AF37" />
              <Text style={{color: '#9CA3AF', fontSize: 12, marginLeft: 8}}>
                AI thinking...
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Input */}
        <View
          style={{
            backgroundColor: '#1F2937',
            padding: 12,
            borderTopWidth: 1,
            borderTopColor: '#374151',
          }}>
          <View style={{flexDirection: 'row', alignItems: 'center'}}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Ask anything..."
              placeholderTextColor="#6B7280"
              style={{
                flex: 1,
                backgroundColor: '#374151',
                color: '#FFF',
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 24,
                fontSize: 14,
              }}
              onSubmitEditing={handleSend}
              returnKeyType="send"
              editable={!isProcessing}
            />
            <TouchableOpacity
              onPress={handleSend}
              disabled={!input.trim() || isProcessing}
              style={{
                marginLeft: 8,
                backgroundColor:
                  input.trim() && !isProcessing ? '#D4AF37' : '#4B5563',
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Icon
                name="send"
                size={20}
                color={input.trim() && !isProcessing ? '#000' : '#9CA3AF'}
              />
            </TouchableOpacity>
          </View>

          {/* Status bar */}
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginTop: 8,
              paddingHorizontal: 4,
            }}>
            <Text style={{color: '#6B7280', fontSize: 10}}>
              Powered by Platform Intelligence
            </Text>
            <View
              style={{
                backgroundColor:
                  currentAccessLevel === 'OPAL'
                    ? '#7C3AED'
                    : currentAccessLevel === 'VOICE'
                    ? '#2563EB'
                    : '#10B981',
                paddingHorizontal: 8,
                paddingVertical: 2,
                borderRadius: 10,
              }}>
              <Text style={{color: '#FFF', fontSize: 10, fontWeight: 'bold'}}>
                {currentAccessLevel}
              </Text>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );

  // Render as modal or embedded
  if (embedded) {
    return renderContent();
  }

  return (
    <Modal
      visible={isVisible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}>
      <Animated.View style={{flex: 1, opacity: fadeAnim}}>
        {renderContent()}
      </Animated.View>
    </Modal>
  );
};

export default GSeatAssistanceChat;
