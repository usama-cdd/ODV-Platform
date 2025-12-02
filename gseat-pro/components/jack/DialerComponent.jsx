// components/jack/DialerComponent.jsx
// Phone dialer interface for Jack

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  Modal,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import TwilioVoiceService from '../../services/TwilioVoiceService';
import PhoneAccessService from '../../services/PhoneAccessService';
import DTMFSoundService from '../../services/DTMFSoundService';
import CallNotesModal from '../crm/CallNotesModal';
import {formatPhoneNumber} from '../../utils/helpers';
import logger from '../../utils/logger/LoggerService.js';

const DialerComponent = ({visible, onClose, prefilledNumber = ''}) => {
  const [phoneNumber, setPhoneNumber] = useState(prefilledNumber);
  const [selectedCallerId, setSelectedCallerId] = useState(null);
  const [availableNumbers, setAvailableNumbers] = useState([]);
  const [isCallActive, setIsCallActive] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showCallerIdPicker, setShowCallerIdPicker] = useState(false);
  const [showCallNotes, setShowCallNotes] = useState(false);
  const [lastCallData, setLastCallData] = useState(null);

  useEffect(() => {
    loadAvailableNumbers();
  }, []);

  useEffect(() => {
    let interval;
    if (isCallActive) {
      interval = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isCallActive]);

  const loadAvailableNumbers = async () => {
    try {
      await PhoneAccessService.initialize();
      const numbers = await PhoneAccessService.getOutboundNumbers();
      setAvailableNumbers(numbers);

      // Set default caller ID
      if (numbers.length > 0 && !selectedCallerId) {
        setSelectedCallerId(numbers[0]);
      }
    } catch (error) {
      logger.error('Error loading numbers:', error);
      Alert.alert('Error', 'Failed to load available phone numbers');
    }
  };

  const handleNumberPress = async digit => {
    // Play DTMF sound for authentic phone experience
    try {
      await DTMFSoundService.playTone(digit);
    } catch (error) {
      logger.debug('DTMF sound failed (non-critical):', error);
    }

    setPhoneNumber(prev => prev + digit);
  };

  const handleDelete = () => {
    setPhoneNumber(prev => prev.slice(0, -1));
  };

  const handleCall = async () => {
    if (!phoneNumber || phoneNumber.length < 10) {
      Alert.alert('Invalid Number', 'Please enter a valid phone number');
      return;
    }

    if (!selectedCallerId) {
      Alert.alert('Select Caller ID', 'Please select a number to call from');
      return;
    }

    try {
      setLoading(true);

      // Format phone number
      const formattedNumber = phoneNumber.startsWith('+1')
        ? phoneNumber
        : `+1${phoneNumber.replace(/\D/g, '')}`;

      // Make the call
      const result = await TwilioVoiceService.makeCall(
        formattedNumber,
        selectedCallerId.number,
        selectedCallerId.clientId,
      );

      setIsCallActive(true);
      setCallDuration(0);

      // Listen for call events
      const unsubscribe = TwilioVoiceService.onCallEvent('disconnect', () => {
        handleEndCall();
        unsubscribe();
      });
    } catch (error) {
      logger.error('Error making call:', error);
      Alert.alert('Call Failed', error.message || 'Unable to connect call');
    } finally {
      setLoading(false);
    }
  };

  const handleEndCall = async () => {
    try {
      await TwilioVoiceService.endCall();
      setIsCallActive(false);

      // Store call data for notes
      setLastCallData({
        callId: Date.now().toString(), // This should come from TwilioVoiceService
        duration: callDuration,
        phoneNumber: phoneNumber,
        direction: 'outbound',
        fromNumber: selectedCallerId?.number,
      });

      setCallDuration(0);
      setIsMuted(false);
      setIsSpeaker(false);

      // Show call notes modal
      setShowCallNotes(true);
    } catch (error) {
      logger.error('Error ending call:', error);
    }
  };

  const handleMute = async () => {
    try {
      const muted = await TwilioVoiceService.toggleMute();
      setIsMuted(muted);
    } catch (error) {
      logger.error('Error toggling mute:', error);
    }
  };

  const handleSpeaker = async () => {
    try {
      const speaker = await TwilioVoiceService.toggleSpeaker();
      setIsSpeaker(speaker);
    } catch (error) {
      logger.error('Error toggling speaker:', error);
    }
  };

  const handleCallNotesSaved = () => {
    setShowCallNotes(false);
    setLastCallData(null);
    onClose();
  };

  const formatDuration = seconds => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const renderDialPad = () => {
    const buttons = [
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '*',
      '0',
      '#',
    ];

    return (
      <View style={styles.dialPad}>
        {buttons.map(button => (
          <TouchableOpacity
            key={button}
            style={styles.dialButton}
            onPress={() => handleNumberPress(button)}>
            <Text style={styles.dialButtonText}>{button}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  const renderCallControls = () => (
    <View style={styles.callControls}>
      <TouchableOpacity
        style={[styles.controlButton, isMuted && styles.activeControl]}
        onPress={handleMute}>
        <Ionicons
          name={isMuted ? 'mic-off' : 'mic'}
          size={24}
          color={isMuted ? COLORS.error : COLORS.textPrimary}
        />
        <Text style={styles.controlText}>Mute</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.controlButton, isSpeaker && styles.activeControl]}
        onPress={handleSpeaker}>
        <Ionicons
          name={isSpeaker ? 'volume-high' : 'volume-medium'}
          size={24}
          color={isSpeaker ? COLORS.vegasGold : COLORS.textPrimary}
        />
        <Text style={styles.controlText}>Speaker</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.controlButton, styles.endCallButton]}
        onPress={handleEndCall}>
        <Ionicons name="call" size={24} color={COLORS.white} />
        <Text style={[styles.controlText, {color: COLORS.white}]}>End</Text>
      </TouchableOpacity>
    </View>
  );

  const renderCallerIdPicker = () => (
    <Modal
      visible={showCallerIdPicker}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setShowCallerIdPicker(false)}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Caller ID</Text>
            <TouchableOpacity onPress={() => setShowCallerIdPicker(false)}>
              <Ionicons name="close" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <FlatList
            data={availableNumbers}
            keyExtractor={item => item.number}
            renderItem={({item}) => (
              <TouchableOpacity
                style={[
                  styles.numberItem,
                  selectedCallerId?.number === item.number &&
                    styles.selectedNumber,
                ]}
                onPress={() => {
                  setSelectedCallerId(item);
                  setShowCallerIdPicker(false);
                }}>
                <View>
                  <Text style={styles.numberText}>
                    {formatPhoneNumber(item.number)}
                  </Text>
                  <Text style={styles.numberLabel}>{item.displayName}</Text>
                </View>
                {selectedCallerId?.number === item.number && (
                  <Ionicons
                    name="checkmark"
                    size={20}
                    color={COLORS.vegasGold}
                  />
                )}
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={28} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Vegas Jack Dialer</Text>
          <View style={{width: 28}} />
        </View>

        {/* Caller ID Selector */}
        <TouchableOpacity
          style={styles.callerIdSelector}
          onPress={() => setShowCallerIdPicker(true)}>
          <Text style={styles.callerIdLabel}>Calling from:</Text>
          <View style={styles.callerIdValue}>
            <Text style={styles.callerIdNumber}>
              {selectedCallerId
                ? formatPhoneNumber(selectedCallerId.number)
                : 'Select number'}
            </Text>
            <Ionicons name="chevron-down" size={16} color={COLORS.vegasGold} />
          </View>
        </TouchableOpacity>

        {/* Phone Number Display */}
        <View style={styles.numberDisplay}>
          <TextInput
            style={styles.numberInput}
            value={formatPhoneNumber(phoneNumber)}
            editable={false}
            placeholder="Enter number"
            placeholderTextColor={COLORS.textSecondary}
          />
          <TouchableOpacity onPress={handleDelete} disabled={isCallActive}>
            <Ionicons name="backspace" size={24} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Call Duration (if active) */}
        {isCallActive && (
          <View style={styles.callStatus}>
            <Text style={styles.callStatusText}>Call in progress</Text>
            <Text style={styles.callDuration}>
              {formatDuration(callDuration)}
            </Text>
          </View>
        )}

        {/* Dial Pad or Call Controls */}
        {isCallActive ? renderCallControls() : renderDialPad()}

        {/* Call Button */}
        {!isCallActive && (
          <TouchableOpacity
            style={[styles.callButton, loading && styles.disabledButton]}
            onPress={handleCall}
            disabled={loading || !phoneNumber}>
            {loading ? (
              <ActivityIndicator color={COLORS.darkBg} />
            ) : (
              <>
                <Ionicons name="call" size={24} color={COLORS.darkBg} />
                <Text style={styles.callButtonText}>Call</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {renderCallerIdPicker()}

        {/* Call Notes Modal */}
        <CallNotesModal
          visible={showCallNotes}
          onClose={() => setShowCallNotes(false)}
          callData={lastCallData}
          phoneNumber={phoneNumber}
          onSave={handleCallNotesSaved}
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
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
  callerIdSelector: {
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
  },
  callerIdLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  callerIdValue: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  callerIdNumber: {
    fontSize: 16,
    color: COLORS.vegasGold,
    fontWeight: '600',
  },
  numberDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
  },
  numberInput: {
    flex: 1,
    fontSize: 24,
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  callStatus: {
    alignItems: 'center',
    marginVertical: 16,
  },
  callStatusText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  callDuration: {
    color: COLORS.vegasGold,
    fontSize: 24,
    fontWeight: '600',
    marginTop: 4,
  },
  dialPad: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  dialButton: {
    width: '30%',
    aspectRatio: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    margin: '1.5%',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
  },
  dialButtonText: {
    fontSize: 28,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.vegasGold,
    marginHorizontal: 16,
    marginBottom: 32,
    paddingVertical: 16,
    borderRadius: 8,
  },
  callButtonText: {
    color: COLORS.darkBg,
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 8,
  },
  disabledButton: {
    opacity: 0.5,
  },
  callControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 48,
  },
  controlButton: {
    alignItems: 'center',
    padding: 16,
    borderRadius: 50,
    backgroundColor: COLORS.cardBackground,
  },
  activeControl: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
  },
  endCallButton: {
    backgroundColor: COLORS.error,
  },
  controlText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.cardBackground,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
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
  numberItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  selectedNumber: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  numberText: {
    fontSize: 16,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  numberLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});

export default DialerComponent;
