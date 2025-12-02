import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Modal,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import WisdomCaptureService from '../../services/voice/WisdomCaptureService';
import logger from '../../utils/logger/LoggerService.js';

const {width} = Dimensions.get('window');

const RandomWisdomTip = ({
  show = false,
  onClose,
  placement = 'floating', // 'floating', 'inline', 'between-actions'
  autoShow = true,
  showInterval = 30000, // 30 seconds
}) => {
  const [wisdom, setWisdom] = useState(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showFullModal, setShowFullModal] = useState(false);

  const slideAnim = useRef(new Animated.Value(-100)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const goldGlow = useRef(new Animated.Value(0)).current;
  const autoShowTimeout = useRef(null);

  useEffect(() => {
    if (autoShow) {
      startAutoShow();
    }
    return () => {
      if (autoShowTimeout.current) {
        clearTimeout(autoShowTimeout.current);
      }
    };
  }, [autoShow]);

  useEffect(() => {
    if (show) {
      loadAndShowWisdom();
    } else if (isVisible) {
      hideWisdom();
    }
  }, [show]);

  const startAutoShow = () => {
    if (autoShowTimeout.current) {
      clearTimeout(autoShowTimeout.current);
    }

    autoShowTimeout.current = setTimeout(() => {
      loadAndShowWisdom();
      startAutoShow(); // Schedule next auto-show
    }, showInterval);
  };

  const loadAndShowWisdom = async () => {
    try {
      const wisdomTip = await WisdomCaptureService.getRandomWisdomTip();
      if (wisdomTip) {
        setWisdom(wisdomTip);
        showWisdom();
      }
    } catch (error) {
      logger.error('❌ Error loading wisdom tip:', error);
    }
  };

  const showWisdom = () => {
    setIsVisible(true);

    // Start gold glow animation for Gold Status items
    if (wisdom?.goldStatus) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(goldGlow, {
            toValue: 1,
            duration: 1500,
            useNativeDriver: true,
          }),
          Animated.timing(goldGlow, {
            toValue: 0,
            duration: 1500,
            useNativeDriver: true,
          }),
        ]),
      ).start();
    }

    // Animate in
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start();

    // Auto-hide after 10 seconds if not expanded
    setTimeout(() => {
      if (!isExpanded) {
        hideWisdom();
      }
    }, 10000);
  };

  const hideWisdom = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -100,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIsVisible(false);
      setIsExpanded(false);
      goldGlow.stopAnimation();
      goldGlow.setValue(0);
      if (onClose) {
        onClose();
      }
    });
  };

  const handleTipPress = () => {
    setIsExpanded(!isExpanded);
    if (!isExpanded) {
      // Show full modal for long content
      if (wisdom?.audioTranscript && wisdom.audioTranscript.length > 200) {
        setShowFullModal(true);
      }
    }
  };

  const handleShareWisdom = () => {
    // Future: Share wisdom with other valets
    logger.debug('📤 Sharing wisdom:', wisdom?.id);
  };

  const handleMarkUseful = () => {
    // Future: Mark wisdom as useful for algorithm learning
    logger.debug('👍 Marking wisdom as useful:', wisdom?.id);
  };

  const getCategoryIcon = category => {
    const icons = {
      tip: '💡',
      technique: '🎯',
      philosophy: '🧠',
      story: '📖',
    };
    return icons[category] || '💡';
  };

  const truncateText = (text, maxLength = 120) => {
    if (!text) {
      return '';
    }
    return text.length > maxLength
      ? text.substring(0, maxLength) + '...'
      : text;
  };

  const goldGlowStyle = {
    shadowColor: '#FFD700',
    shadowOpacity: goldGlow.interpolate({
      inputRange: [0, 1],
      outputRange: [0.3, 0.8],
    }),
    shadowRadius: goldGlow.interpolate({
      inputRange: [0, 1],
      outputRange: [4, 12],
    }),
    elevation: goldGlow.interpolate({
      inputRange: [0, 1],
      outputRange: [4, 12],
    }),
  };

  if (!isVisible || !wisdom) {
    return null;
  }

  return (
    <>
      {/* Floating Wisdom Tip */}
      <Animated.View
        style={[
          styles.container,
          {
            transform: [{translateY: slideAnim}],
            opacity: fadeAnim,
          },
          placement === 'inline' && styles.inlineContainer,
          placement === 'between-actions' && styles.betweenActionsContainer,
          wisdom.goldStatus && goldGlowStyle,
        ]}>
        <TouchableOpacity
          style={[
            styles.wisdomCard,
            wisdom.goldStatus && styles.goldStatusCard,
            isExpanded && styles.expandedCard,
          ]}
          onPress={handleTipPress}
          activeOpacity={0.9}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.categoryContainer}>
              <Text style={styles.categoryIcon}>
                {getCategoryIcon(wisdom.category)}
              </Text>
              <Text style={styles.categoryText}>
                {wisdom.category.toUpperCase()}
              </Text>
              {wisdom.goldStatus && (
                <View style={styles.goldBadge}>
                  <Icon name="star" size={12} color="#000" />
                  <Text style={styles.goldText}>GOLD</Text>
                </View>
              )}
            </View>
            <TouchableOpacity onPress={hideWisdom} style={styles.closeButton}>
              <Icon name="close" size={18} color="#666" />
            </TouchableOpacity>
          </View>

          {/* Content */}
          <View style={styles.content}>
            <Text style={styles.wisdomText}>
              {isExpanded
                ? wisdom.audioTranscript
                : truncateText(wisdom.audioTranscript)}
            </Text>

            {wisdom.audioTranscript && wisdom.audioTranscript.length > 120 && (
              <Text style={styles.expandHint}>
                {isExpanded ? 'Tap to collapse' : 'Tap to read more'}
              </Text>
            )}
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.authorText}>
              {wisdom.createdByName || 'Master Valet'}
            </Text>
            <View style={styles.actions}>
              <TouchableOpacity
                onPress={handleMarkUseful}
                style={styles.actionButton}>
                <Icon name="thumb-up" size={16} color="#AEA36D" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleShareWisdom}
                style={styles.actionButton}>
                <Icon name="share" size={16} color="#AEA36D" />
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Animated.View>

      {/* Full Modal for Long Content */}
      <Modal
        visible={showFullModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowFullModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {getCategoryIcon(wisdom.category)}{' '}
                {wisdom.category.toUpperCase()} WISDOM
              </Text>
              {wisdom.goldStatus && (
                <View style={styles.goldBadge}>
                  <Icon name="star" size={14} color="#000" />
                  <Text style={styles.goldText}>GOLD STATUS</Text>
                </View>
              )}
            </View>

            <Text style={styles.modalText}>{wisdom.audioTranscript}</Text>

            <View style={styles.modalFooter}>
              <Text style={styles.modalAuthor}>
                — {wisdom.createdByName || 'Master Valet'}
              </Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setShowFullModal(false)}>
                <Text style={styles.modalCloseText}>Got it!</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    zIndex: 1000,
  },
  inlineContainer: {
    position: 'relative',
    top: 0,
    left: 0,
    right: 0,
    marginVertical: 16,
  },
  betweenActionsContainer: {
    position: 'relative',
    top: 0,
    left: 0,
    right: 0,
    marginVertical: 8,
  },
  wisdomCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#333',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  goldStatusCard: {
    borderColor: '#AEA36D',
    borderWidth: 2,
    backgroundColor: '#1a1a1a',
  },
  expandedCard: {
    minHeight: 150,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  categoryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#AEA36D',
    marginRight: 8,
  },
  goldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#AEA36D',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  goldText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#000',
    marginLeft: 2,
  },
  closeButton: {
    padding: 4,
  },
  content: {
    marginBottom: 12,
  },
  wisdomText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#fff',
    marginBottom: 8,
  },
  expandHint: {
    fontSize: 12,
    color: '#AEA36D',
    fontStyle: 'italic',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  authorText: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
  },
  actions: {
    flexDirection: 'row',
  },
  actionButton: {
    marginLeft: 16,
    padding: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
    maxWidth: 350,
    width: '100%',
    borderWidth: 2,
    borderColor: '#AEA36D',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#AEA36D',
  },
  modalText: {
    fontSize: 16,
    lineHeight: 24,
    color: '#fff',
    marginBottom: 20,
  },
  modalFooter: {
    alignItems: 'center',
  },
  modalAuthor: {
    fontSize: 14,
    color: '#AEA36D',
    fontStyle: 'italic',
    marginBottom: 16,
  },
  modalCloseButton: {
    backgroundColor: '#AEA36D',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  modalCloseText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default RandomWisdomTip;
