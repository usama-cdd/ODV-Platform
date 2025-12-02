// /screens/voice/VoiceFooterTrayScreen.jsx
// Persistent footer tray with Voice AI Assistant that stays visible across all screens

import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  StyleSheet,
  Animated,
  Dimensions,
  TouchableOpacity,
  Text,
  PanResponder,
  Image,
  Modal,
  FlatList,
  Vibration,
} from 'react-native';
import {useNavigation, useFocusEffect} from '@react-navigation/native';
import PTTButton from '../../components/voice/PTTButton';
import VoiceAIAssistant from '../../components/voice/VoiceAIAssistant';
import WisdomModeButton from '../../components/voice/WisdomModeButton';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import LocationSwitcher from '../../components/location/LocationSwitcher';
import AudioService from '../../services/voice/AudioService';
import logger from '../../utils/logger/LoggerService.js';
import NavigationService from '../../services/NavigationService';
import NavigationDebugger from '../../utils/NavigationDebugger';
import AssignmentRadioIntegrationService from '../../services/AssignmentRadioIntegrationService.js';
import {useLocationContext} from '../../contexts/LocationContext';
import {useAssignment} from '../../contexts/AssignmentContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from '../../utils/supabase';

const {height: SCREEN_HEIGHT} = Dimensions.get('window');
const TRAY_HEIGHT = 70;
const EXPANDED_OFFSET = SCREEN_HEIGHT - 20;

const VoiceFooterTrayScreen = React.memo(({style}) => {
  // Always call hooks in the same order
  const navigation = useNavigation();
  const {currentLocation} = useLocationContext();
  const {currentAssignment} = useAssignment();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isFullyExpanded, setIsFullyExpanded] = useState(false);
  const [showLocationSwitcher, setShowLocationSwitcher] = useState(false);
  const [showChannelSelector, setShowChannelSelector] = useState(false);
  const [showPersonSelector, setShowPersonSelector] = useState(false);
  const animValue = useRef(new Animated.Value(0)).current;

  // RealRap state
  const [lastActiveConversation, setLastActiveConversation] = useState(null);
  const [channels, setChannels] = useState([]);
  const [recentPeople, setRecentPeople] = useState([]);
  const [isPTTPressed, setIsPTTPressed] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [assignmentChannelInfo, setAssignmentChannelInfo] = useState(null);

  // Track current screen to prevent PTT conflicts
  const [currentScreen, setCurrentScreen] = useState(null);

  // Use location context safely
  const locationContext = useLocationContext();
  const currentLocationFromContext = locationContext?.currentLocation || null;

  // Track current screen for conflict detection
  useFocusEffect(
    React.useCallback(() => {
      const state = navigation.getState();
      const currentRoute = state.routes[state.index];
      const screenName = currentRoute?.name;
      setCurrentScreen(screenName);
      logger.debug('📱 Current screen:', screenName);
    }, [navigation])
  );

  // Load assignment channel info when assignment changes
  useEffect(() => {
    const loadAssignmentChannelInfo = async () => {
      try {
        if (currentAssignment && (currentAssignment.status === 'in_progress' || currentAssignment.status === 'accepted')) {
          const channelInfo = await AssignmentRadioIntegrationService.getAssignmentChannelInfo();
          setAssignmentChannelInfo(channelInfo);
          logger.debug('📻 Loaded assignment channel info:', channelInfo?.channelName);
        } else {
          setAssignmentChannelInfo(null);
        }
      } catch (error) {
        logger.error('❌ Error loading assignment channel info:', error);
        setAssignmentChannelInfo(null);
      }
    };

    loadAssignmentChannelInfo();
  }, [currentAssignment]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (evt, gestureState) => {
        logger.debug('🎯 Pan responder start:', gestureState);
        return true;
      },
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // More sensitive gesture detection
        const isVertical = Math.abs(gestureState.dy) > Math.abs(gestureState.dx);
        const hasMovement = Math.abs(gestureState.dy) > 3; // Reduced threshold
        logger.debug('🎯 Move should set:', { isVertical, hasMovement, dy: gestureState.dy });
        return isVertical && hasMovement;
      },
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture: (evt, gestureState) => {
        // Aggressively capture vertical gestures
        const isVertical = Math.abs(gestureState.dy) > Math.abs(gestureState.dx);
        const hasMovement = Math.abs(gestureState.dy) > 3;
        return isVertical && hasMovement;
      },
      onPanResponderTerminationRequest: () => {
        logger.debug('🎯 Termination requested - DENYING');
        return false; // Don't allow termination
      },
      onPanResponderGrant: (evt, gestureState) => {
        logger.debug('🎯 Pan responder granted:', gestureState);
        // Reset animation state cleanly
        animValue.stopAnimation();
        animValue.setOffset(animValue._value);
        animValue.setValue(0);
        // Store initial touch time for tap detection
        gestureState.startTime = Date.now();
      },
      onPanResponderMove: (evt, gestureState) => {
        // Allow both up and down movement for better UX
        const newPosition = gestureState.dy;
        animValue.setValue(newPosition);
        logger.debug('🎯 Pan move:', gestureState.dy, 'newPosition:', newPosition);
      },
      onPanResponderRelease: (evt, gestureState) => {
        logger.debug('🎯 Pan release:', { dy: gestureState.dy, vy: gestureState.vy, isExpanded });
        animValue.flattenOffset();

        // Check if this was a tap (short duration, minimal movement)
        const touchDuration = Date.now() - (gestureState.startTime || 0);
        const isQuickTap = touchDuration < 300 && Math.abs(gestureState.dy) < 10;

        if (isQuickTap) {
          logger.debug('🎯 Quick tap detected - calling handleHandleBarTap');
          handleHandleBarTap();
          return;
        }

        // Swipe up detection - show expandable panel with last conversation
        if (gestureState.dy < -50 || gestureState.vy < -0.3) {
          // Swipe up detected - expand panel to show last RealRap conversation
          logger.debug('🎯 Swipe up detected - expanding RealRap panel');

          Vibration.vibrate(50); // Haptic feedback
          setIsExpanded(true);

          // Expand to half screen
          Animated.spring(animValue, {
            toValue: -SCREEN_HEIGHT * 0.6, // 60% of screen height
            useNativeDriver: true,
            tension: 80,
            friction: 10,
          }).start();
        } else if (gestureState.dy > 20 || gestureState.vy > 0.2) {
          // Swipe down - collapse panel
          logger.debug('🎯 Swipe down detected - collapsing panel');
          Animated.spring(animValue, {
            toValue: 0,
            useNativeDriver: true,
            tension: 100,
            friction: 8,
          }).start(() => {
            setIsExpanded(false);
            setIsFullyExpanded(false);
          });
        } else {
          // Small movement - snap back
          logger.debug('🎯 Small movement - snapping back');
          Animated.spring(animValue, {
            toValue: isExpanded ? -SCREEN_HEIGHT * 0.6 : 0,
            useNativeDriver: true,
            tension: 100,
            friction: 8,
          }).start();
        }
      },
      onPanResponderTerminate: (evt, gestureState) => {
        logger.debug('🎯 Pan responder terminated - gesture state:', gestureState);
        logger.debug('🎯 Termination details:', { dy: gestureState.dy, vy: gestureState.vy });
        animValue.flattenOffset();

        // If we were in the middle of a significant upward gesture, try to complete it
        if (gestureState.dy < -50 || gestureState.vy < -0.3) {
          logger.debug('🎯 Significant gesture detected during termination - attempting navigation');
          // Use the same logic as handleTrayTap for consistency (without await since this isn't an async function)
          handleTrayTap()
            .then(() => {
              logger.debug('🎯 Emergency navigation successful');
            })
            .catch((error) => {
              logger.error('Emergency navigation failed:', error);
              // Fallback to basic navigation
              navigation.navigate('RealRapRadio');
            });
        }

        // Reset to stable state
        Animated.spring(animValue, {
          toValue: 0,
          useNativeDriver: true,
        }).start(() => {
          setIsExpanded(false);
          setIsFullyExpanded(false);
        });
      },
    }),
  ).current;

  // Note: Animation is handled manually in gesture handlers and tap handlers
  // This useEffect is disabled to prevent conflicts
  // useEffect(() => {
  //   if (isExpanded) {
  //     Animated.spring(animValue, {
  //       toValue: -EXPANDED_OFFSET,
  //       useNativeDriver: true,
  //       bounciness: 4,
  //     }).start();
  //   } else {
  //     Animated.spring(animValue, {
  //       toValue: 0,
  //       useNativeDriver: true,
  //       bounciness: 4,
  //     }).start();
  //   }
  // }, [isExpanded, animValue]);

  const handleHomePress = () => {
    // Navigate to nested screen: Main -> HomeScreen
    navigation.navigate('Main', {
      screen: 'HomeScreen'
    });
  };

  const handleTrayTap = async () => {
    try {
      logger.debug('🎯 Tray tapped - navigating to RealRapRadio');

      // Check if we have an active assignment channel
      const channelInfo = assignmentChannelInfo || await AssignmentRadioIntegrationService.getAssignmentChannelInfo();

      if (channelInfo) {
        logger.debug('📻 Opening RealRap Radio with assignment channel:', channelInfo.channelName);
        // Navigate with assignment channel info
        navigation.navigate('RealRapRadio', {
          initialChannel: {
            id: channelInfo.channelId,
            name: channelInfo.channelName,
            type: 'assignment',
            assignmentId: channelInfo.assignmentId,
            clientName: channelInfo.clientName,
            location: channelInfo.location,
            autoJoined: true,
          },
          assignmentContext: {
            assignmentId: channelInfo.assignmentId,
            clientName: channelInfo.clientName,
            location: channelInfo.location,
          },
        });
      } else {
        logger.debug('📻 Opening RealRap Radio without assignment channel');
        // Navigate normally without assignment context
        navigation.navigate('RealRapRadio');
      }
    } catch (error) {
      logger.error('❌ Error opening RealRap Radio:', error);
      // Fallback to normal navigation
      navigation.navigate('RealRapRadio');
    }
  };

  const handleGseaterPress = async () => {
    // Smart navigation: If already checked into an assignment/location, go directly there
    // Otherwise, show location picker
    if (currentLocationFromContext) {
      // User has an active location/assignment - go directly to ticket list
      logger.debug('🏃 Runner pressed - active location found, navigating to Gseater');
      try {
        // Prepare audio session for navigation
        await AudioService.prepareForNavigation();

        // Navigate to nested screen: Main -> Gseater
        navigation.navigate('Main', {
          screen: 'Gseater'
        });
      } catch (error) {
        logger.error('Gseater navigation error:', error);
        // Fallback navigation
        try {
          navigation.navigate('Main', { screen: 'Gseater' });
        } catch (fallbackError) {
          logger.error('Gseater fallback navigation failed:', fallbackError);
        }
      }
    } else {
      // No active assignment - show location picker
      logger.debug('🏃 Runner pressed - no active location, showing picker');
      setShowLocationSwitcher(true);
    }
  };

  const handlePhonePress = () => {
    // Navigate to GSeat Line phone hub
    logger.debug('📞 Phone button pressed - attempting navigation to GSeatLine');

    // Debug: Log current navigation state
    if (__DEV__) {
      try {
        const state = NavigationService.navigationRef?.getRootState();
        logger.debug('📞 Current navigation state:', {
          ready: NavigationService.isReady(),
          routes: state?.routes?.map(r => r.name),
          currentRoute: NavigationService.getCurrentRoute()?.name
        });
      } catch (debugError) {
        logger.error('📞 Debug error:', debugError);
      }
    }

    try {
      // Try direct navigation first
      if (NavigationService.isReady()) {
        const success = NavigationService.navigate('GSeatLine');
        if (success) {
          logger.debug('📞 Successfully navigated to GSeatLine');
          return;
        }
      }

      // Fallback to direct React Navigation
      navigation.navigate('GSeatLine');
      logger.debug('📞 Used fallback navigation to GSeatLine');

    } catch (error) {
      logger.error('📞 GSeatLine navigation failed:', error);

      // Try PhoneHome as fallback
      try {
        navigation.navigate('PhoneHome');
        logger.debug('📞 Fallback to PhoneHome successful');
      } catch (fallbackError) {
        logger.error('📞 PhoneHome fallback also failed:', fallbackError);

        // Final fallback - try to navigate to a known working route
        try {
          navigation.navigate('Main');
          logger.debug('📞 Final fallback to Main successful');
        } catch (finalError) {
          logger.error('📞 All navigation attempts failed:', finalError);
        }
      }
    }
  };

  // Handle closing the location switcher
  const handleLocationSwitcherClose = (locationSelected = false) => {
    setShowLocationSwitcher(false);
    // Only navigate to Gseater if a location was actually selected
    // If they just closed the modal, don't navigate
    if (locationSelected) {
      try {
        // Add a small delay to ensure the modal is fully closed
        setTimeout(() => {
          // Navigate to nested screen: Main -> Gseater
          navigation.navigate('Main', {
            screen: 'Gseater'
          });
        }, 100);
      } catch (error) {
        logger.error('Gseater navigation error:', error);
      }
    }
  };

  const handleWalletPress = async () => {
    try {
      logger.debug('💰 Wallet button pressed - preparing for navigation');

      // Prepare audio session for navigation to prevent client errors
      await AudioService.prepareForNavigation();

      // Navigate to nested screen: Main -> WalletHome
      navigation.navigate('Main', {
        screen: 'WalletHome'
      });

      logger.debug('💰 Successfully navigated to WalletHome');
    } catch (error) {
      logger.error('💰 Wallet navigation error:', error);

      // Fallback navigation without audio preparation
      try {
        navigation.navigate('Main', {
          screen: 'WalletHome'
        });
      } catch (fallbackError) {
        logger.error('💰 Wallet fallback navigation failed:', fallbackError);
      }
    }
  };

  const handleWisdomCaptured = wisdomResult => {
    logger.debug('🧠 Wisdom captured:', wisdomResult);
    // Future: Add wisdom success notification
  };

  // Load last active RealRap conversation from AsyncStorage
  const loadLastActiveConversation = async () => {
    try {
      const lastActive = await AsyncStorage.getItem('lastActiveRealRap');
      if (lastActive) {
        const parsed = JSON.parse(lastActive);
        logger.debug('📻 Loaded last active conversation:', parsed);
        setLastActiveConversation(parsed);
      } else {
        // Default to Council channel
        setLastActiveConversation({
          id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
          name: 'Council',
          type: 'channel',
          icon: 'account-balance',
        });
      }
    } catch (error) {
      logger.error('Error loading last active conversation:', error);
    }
  };

  // Load channels for quick selector
  const loadChannels = async () => {
    try {
      const systemChannels = [
        { id: 'council', name: 'Council', icon: 'account-balance' },
        { id: 'roundtable', name: 'RoundTable', icon: 'group' },
        { id: 'odvcentral', name: 'ODVCentral', icon: 'business' },
        { id: 'emergencies', name: 'Emergencies', icon: 'warning' },
      ];
      setChannels(systemChannels);
    } catch (error) {
      logger.error('Error loading channels:', error);
    }
  };

  // Load recent people for quick selector
  const loadRecentPeople = async () => {
    try {
      // Load from AsyncStorage or Supabase
      const stored = await AsyncStorage.getItem('recentRadioChats');
      if (stored) {
        const chats = JSON.parse(stored);
        const people = chats.filter(chat => chat.type !== 'channel').slice(0, 5);
        setRecentPeople(people);
      }
    } catch (error) {
      logger.error('Error loading recent people:', error);
    }
  };

  // Load data when component mounts or screen gains focus
  useFocusEffect(
    React.useCallback(() => {
      loadLastActiveConversation();
      loadChannels();
      loadRecentPeople();
    }, [])
  );

  // Handle tapping the handle bar to toggle expansion
  const handleHandleBarTap = () => {
    if (isExpanded) {
      // Collapse if already expanded
      logger.debug('🎯 Handle bar tapped - collapsing panel');
      Animated.spring(animValue, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }).start(() => {
        setIsExpanded(false);
      });
    } else {
      // Expand to show last conversation
      logger.debug('🎯 Handle bar tapped - expanding RealRap panel');
      Vibration.vibrate(50);
      setIsExpanded(true);
      Animated.spring(animValue, {
        toValue: -SCREEN_HEIGHT * 0.6,
        useNativeDriver: true,
        tension: 80,
        friction: 10,
      }).start();
    }
  };

  // PTT handlers for radio communication
  const handlePTTPressIn = async () => {
    try {
      // Check if we're on RealRapRadio screen - if yes, don't handle PTT here
      if (currentScreen === 'RealRapRadio') {
        logger.debug('📻 On RealRapRadio screen - PTT handled by that screen');
        return;
      }

      // Check if we have an active conversation to transmit to
      if (!lastActiveConversation) {
        logger.warn('⚠️ No active conversation selected');
        Vibration.vibrate([100, 50, 100]); // Error pattern
        return;
      }

      logger.debug('📻 Starting footer PTT transmission to:', lastActiveConversation.name);
      setIsPTTPressed(true);
      setIsRecording(true);

      // Start recording for radio transmission
      await AudioService.startRecording(lastActiveConversation.id, false);

      // Haptic feedback
      Vibration.vibrate(50);

    } catch (error) {
      logger.error('❌ Error starting radio transmission:', error);
      setIsPTTPressed(false);
      setIsRecording(false);
      Vibration.vibrate([100, 50, 100, 50, 100]); // Long error pattern
    }
  };

  const handlePTTPressOut = async () => {
    try {
      // Check if we're on RealRapRadio screen
      if (currentScreen === 'RealRapRadio') {
        logger.debug('📻 On RealRapRadio screen - PTT handled by that screen');
        return;
      }

      if (!isRecording) {
        logger.debug('⚠️ PTT released but not recording');
        return;
      }

      logger.debug('📻 Ending footer PTT transmission');
      setIsPTTPressed(false);

      // Stop recording and get transmission data
      const transmission = await AudioService.stopRecording();

      // Haptic feedback for release
      Vibration.vibrate([40, 20, 40]);

      if (transmission?.audioUrl) {
        logger.debug('✅ Transmission recorded:', {
          duration: transmission.duration,
          audioUrl: transmission.audioUrl,
          channel: lastActiveConversation.name
        });

        // TODO: Send transmission to the active channel/conversation
        // This would integrate with RadioConferenceService or similar
        // For now, just log success

        // Show success feedback
        Vibration.vibrate(50);
      } else {
        logger.warn('⚠️ No audio recorded');
      }

      setIsRecording(false);

    } catch (error) {
      logger.error('❌ Error ending radio transmission:', error);
      setIsRecording(false);
      setIsPTTPressed(false);
      Vibration.vibrate([100, 50, 100, 50, 100]); // Long error pattern
    }
  };

  return (
    <>
      {/* Fixed tray navigation dock */}
      <View style={[styles.trayContainer, style]}>
        <View style={styles.navItemsContainer}>
          <TouchableOpacity onPress={handleHomePress} style={styles.navButton}>
            <Icon name="home-outline" size={32} color="#AEA36D" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleTrayTap}
            style={styles.navButton}>
            <Icon name="radio" size={32} color="#AEA36D" />
          </TouchableOpacity>

          {/* Voice AI Assistant - Opal button */}
          <TouchableOpacity style={[styles.navButton, styles.opalButton]}>
            <VoiceAIAssistant />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleGseaterPress}
            style={styles.navButton}>
            <Image
              source={require('../../public/icons/runner.png')}
              style={styles.runnerIcon}
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('Main', { screen: 'Assignments' })}
            style={styles.navButton}>
            <Icon name="clipboard-text-outline" size={32} color="#AEA36D" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Expandable panel for team radio */}
      <Animated.View
        style={[
          styles.expandablePanel,
          {transform: [{translateY: animValue}]},
          isExpanded && styles.expandablePanelExpanded,
        ]}>
        {/* Enhanced draggable area with better touch handling */}
        <View {...panResponder.panHandlers} style={styles.dragArea}>
          <View style={styles.handleBar}>
            <View style={styles.handleIndicator} />
            <Text style={styles.dragHint}>
              {isExpanded ? 'Swipe up for full radio or tap to collapse' : 'Drag up or tap to expand'}
            </Text>
          </View>
        </View>

        {/* Expandable Panel Content */}
        <View style={styles.expandableContent}>
          {isExpanded && lastActiveConversation ? (
            // Show last active RealRap conversation with BIG PTT
            <>
              {/* Quick Navigation Bar */}
              <View style={styles.quickNavBar}>
                <TouchableOpacity
                  style={styles.quickNavButton}
                  onPress={() => {
                    logger.debug('📻 Back to list pressed');
                    navigation.navigate('RealRapRadio');
                  }}>
                  <Icon name="arrow-left" size={20} color="#AEA36D" />
                  <Text style={styles.quickNavText}>List</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.quickNavButton}
                  onPress={() => setShowChannelSelector(true)}>
                  <Icon name="radio" size={20} color="#AEA36D" />
                  <Text style={styles.quickNavText}>Channels</Text>
                  <Icon name="chevron-down" size={16} color="#AEA36D" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.quickNavButton}
                  onPress={() => setShowPersonSelector(true)}>
                  <Icon name="account" size={20} color="#AEA36D" />
                  <Text style={styles.quickNavText}>People</Text>
                  <Icon name="chevron-down" size={16} color="#AEA36D" />
                </TouchableOpacity>
              </View>

              {/* Active Conversation Header */}
              <View style={styles.conversationHeader}>
                <Icon
                  name={lastActiveConversation.icon || 'radio'}
                  size={32}
                  color="#AEA36D"
                />
                <Text style={styles.conversationName}>
                  {lastActiveConversation.name || 'Council'}
                </Text>
                <Text style={styles.conversationType}>
                  {lastActiveConversation.type === 'channel' ? '📻 Channel' : '💬 Direct Message'}
                </Text>
              </View>

              {/* BIG PTT Button for Radio */}
              <View style={styles.bigPTTContainer}>
                <PTTButton
                  onPressIn={handlePTTPressIn}
                  onPressOut={handlePTTPressOut}
                  style={styles.bigPTTButton}
                  aiMode="radio"
                />
                <Text style={styles.bigPTTText}>Hold to Talk</Text>
                <Text style={styles.bigPTTSubtext}>
                  {lastActiveConversation.name}
                </Text>
              </View>

              {/* Inspirational Quote (like RealRapRadio) */}
              <View style={styles.quoteContainer}>
                <Text style={styles.inspirationalQuote}>
                  "Be impeccable with your word"
                </Text>
                <Text style={styles.quoteAttribution}>
                  — The Four Agreements
                </Text>
              </View>
            </>
          ) : (
            // Default collapsed view with Wisdom Mode
            <>
              <Text style={styles.expandableTitle}>Voice Intelligence Center</Text>
              <WisdomModeButton onWisdomCaptured={handleWisdomCaptured} />
            </>
          )}
        </View>
      </Animated.View>

      {/* Location Switcher Modal */}
      <Modal
        visible={showLocationSwitcher}
        animationType="slide"
        transparent={false}
        onRequestClose={() => handleLocationSwitcherClose(false)}>
        <LocationSwitcher onClose={handleLocationSwitcherClose} />
      </Modal>

      {/* Channel Selector Modal */}
      <Modal
        visible={showChannelSelector}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowChannelSelector(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.selectorModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Channel</Text>
              <TouchableOpacity onPress={() => setShowChannelSelector(false)}>
                <Icon name="close" size={24} color="#AEA36D" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={channels}
              keyExtractor={item => item.id}
              renderItem={({item}) => (
                <TouchableOpacity
                  style={styles.selectorItem}
                  onPress={async () => {
                    logger.debug('📻 Channel selected:', item.name);
                    setLastActiveConversation({
                      ...item,
                      type: 'channel',
                    });
                    await AsyncStorage.setItem(
                      'lastActiveRealRap',
                      JSON.stringify({...item, type: 'channel'}),
                    );
                    setShowChannelSelector(false);
                  }}>
                  <Icon name={item.icon} size={24} color="#AEA36D" />
                  <Text style={styles.selectorItemText}>{item.name}</Text>
                  {lastActiveConversation?.id === item.id && (
                    <Icon name="check" size={20} color="#AEA36D" />
                  )}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Person Selector Modal */}
      <Modal
        visible={showPersonSelector}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowPersonSelector(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.selectorModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Person</Text>
              <TouchableOpacity onPress={() => setShowPersonSelector(false)}>
                <Icon name="close" size={24} color="#AEA36D" />
              </TouchableOpacity>
            </View>
            {recentPeople.length > 0 ? (
              <FlatList
                data={recentPeople}
                keyExtractor={item => item.id}
                renderItem={({item}) => (
                  <TouchableOpacity
                    style={styles.selectorItem}
                    onPress={async () => {
                      logger.debug('💬 Person selected:', item.name);
                      setLastActiveConversation({
                        ...item,
                        type: 'dm',
                      });
                      await AsyncStorage.setItem(
                        'lastActiveRealRap',
                        JSON.stringify({...item, type: 'dm'}),
                      );
                      setShowPersonSelector(false);
                    }}>
                    <Icon name="account" size={24} color="#AEA36D" />
                    <Text style={styles.selectorItemText}>{item.name}</Text>
                    {lastActiveConversation?.id === item.id && (
                      <Icon name="check" size={20} color="#AEA36D" />
                    )}
                  </TouchableOpacity>
                )}
              />
            ) : (
              <View style={styles.emptyState}>
                <Icon name="account-off" size={48} color="#666" />
                <Text style={styles.emptyStateText}>
                  No recent conversations
                </Text>
                <Text style={styles.emptyStateSubtext}>
                  Start chatting with team members on RealRap Radio
                </Text>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
});

const styles = StyleSheet.create({
  trayContainer: {
    height: TRAY_HEIGHT,
    backgroundColor: '#1A1A1A',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    zIndex: 100,
    paddingHorizontal: 10,
  },
  navItemsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
  },
  navButton: {
    width: 60, // Standardized width
    height: 60, // Standardized height
    justifyContent: 'center',
    alignItems: 'center',
  },
  opalButton: {
    width: 72,
    height: 72,
  },
  runnerIcon: {
    width: 36,
    height: 36,
    resizeMode: 'contain',
    tintColor: '#AEA36D',
  },
  expandablePanel: {
    position: 'absolute',
    bottom: -EXPANDED_OFFSET + TRAY_HEIGHT,
    left: 0,
    right: 0,
    height: SCREEN_HEIGHT,
    backgroundColor: '#1A1A1A',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: -3},
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  expandablePanelExpanded: {
    zIndex: 999,
    elevation: 999,
  },
  dragArea: {
    height: 80, // Larger draggable area
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.05)', // Subtle background
  },
  handleBar: {
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  handleIndicator: {
    width: 80,
    height: 10, // Increased from 6px for easier fling gesture
    backgroundColor: '#AEA36D',
    borderRadius: 5,
    marginBottom: 4,
  },
  dragHint: {
    fontSize: 12,
    color: '#AEA36D',
    opacity: 0.7,
  },
  expandableContent: {
    flex: 1,
    padding: 20,
    alignItems: 'center',
  },
  expandableTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 20,
    textAlign: 'center',
  },
  radioSection: {
    marginTop: 30,
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  radioControls: {
    alignItems: 'center',
  },
  radioPTTButton: {
    marginBottom: 12,
  },
  radioStatus: {
    fontSize: 12,
    color: '#AEA36D',
    textAlign: 'center',
    marginTop: 8,
    fontWeight: '500',
  },
  // Channel selector styles
  channelSelector: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
    gap: 12,
  },
  channelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    gap: 6,
  },
  channelText: {
    color: '#AEA36D',
    fontSize: 12,
    fontWeight: '500',
  },
  // Quick actions styles
  quickActions: {
    marginTop: 16,
    alignItems: 'center',
  },
  quickActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 6,
  },
  quickActionText: {
    color: '#AEA36D',
    fontSize: 12,
    fontWeight: '500',
  },

  // Full Radio Interface Styles
  fullRadioInterface: {
    flex: 1,
    padding: 20,
    backgroundColor: '#1A1A1A',
  },
  radioHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  radioTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#AEA36D',
  },
  minimizeButton: {
    padding: 8,
    backgroundColor: '#2A2A2A',
    borderRadius: 6,
  },
  channelSelector: {
    backgroundColor: '#2A2A2A',
    padding: 12,
    borderRadius: 8,
    marginBottom: 30,
    alignItems: 'center',
  },
  channelText: {
    color: '#AEA36D',
    fontSize: 16,
    fontWeight: '600',
  },
  bigPTTContainer: {
    alignItems: 'center',
    marginVertical: 40,
  },
  bigPTTButton: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#AEA36D',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  bigPTTText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginTop: 12,
  },
  recentActivity: {
    flex: 1,
    marginTop: 20,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 12,
  },
  activityItem: {
    fontSize: 14,
    color: '#CCCCCC',
    marginBottom: 8,
    paddingLeft: 8,
  },

  // Quick Navigation Bar Styles
  quickNavBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  quickNavButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  quickNavText: {
    color: '#AEA36D',
    fontSize: 13,
    fontWeight: '600',
  },

  // Conversation Header Styles
  conversationHeader: {
    alignItems: 'center',
    marginBottom: 20,
    paddingVertical: 16,
    backgroundColor: 'rgba(174, 163, 109, 0.08)',
    borderRadius: 16,
    width: '100%',
    paddingHorizontal: 20,
  },
  conversationName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginTop: 8,
    textAlign: 'center',
  },
  conversationType: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
    textAlign: 'center',
  },

  // Big PTT Subtext
  bigPTTSubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
    textAlign: 'center',
  },

  // Quote Container (like RealRapRadio)
  quoteContainer: {
    position: 'absolute',
    bottom: 100,
    left: 20,
    right: 20,
    alignItems: 'center',
    paddingHorizontal: 20,
    pointerEvents: 'none',
  },
  inspirationalQuote: {
    fontSize: 16,
    fontStyle: 'italic',
    color: '#AEA36D',
    textAlign: 'center',
    marginBottom: 4,
    opacity: 0.8,
  },
  quoteAttribution: {
    fontSize: 12,
    color: '#AEA36D',
    textAlign: 'center',
    opacity: 0.6,
  },

  // Modal Overlay and Selector Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  selectorModal: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    width: '100%',
    maxHeight: '70%',
    paddingVertical: 20,
    borderWidth: 1,
    borderColor: '#AEA36D',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#AEA36D',
  },
  selectorItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.1)',
  },
  selectorItemText: {
    flex: 1,
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 30,
  },
  emptyStateText: {
    fontSize: 16,
    color: '#999',
    marginTop: 16,
    textAlign: 'center',
    fontWeight: '600',
  },
  emptyStateSubtext: {
    fontSize: 13,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 18,
  },
});

export default VoiceFooterTrayScreen;
