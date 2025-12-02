import React, {useState} from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Alert,
  Animated,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

const {width, height} = Dimensions.get('window');

const VoiceConfirmationModal = ({
  visible,
  onClose,
  voiceCommand,
  onConfirm,
  onCancel,
  onEdit,
  onFeedback, // New callback for thumbs up/down
  showQuickFeedback = true, // Show thumbs up/down instead of 3 buttons
}) => {
  const [editMode, setEditMode] = useState(false);
  const [editedCommand, setEditedCommand] = useState('');
  const [scaleAnim] = useState(new Animated.Value(0));

  React.useEffect(() => {
    if (visible) {
      setEditedCommand(voiceCommand?.originalInput || '');
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 50,
        friction: 8,
      }).start();
    } else {
      scaleAnim.setValue(0);
    }
  }, [visible]);

  const handleConfirm = () => {
    if (editMode) {
      onEdit(editedCommand);
      setEditMode(false);
    } else {
      onConfirm();
    }
  };

  const handleEdit = () => {
    setEditMode(true);
  };

  const handleCancel = () => {
    setEditMode(false);
    onCancel();
  };

  const getConfidenceColor = confidence => {
    if (confidence >= 0.8) {
      return '#4CAF50';
    } // Green
    if (confidence >= 0.6) {
      return '#FF9800';
    } // Orange
    return '#F44336'; // Red
  };

  const getConfidenceText = confidence => {
    if (confidence >= 0.8) {
      return 'High Confidence';
    }
    if (confidence >= 0.6) {
      return 'Medium Confidence';
    }
    return 'Low Confidence';
  };

  const getUrgencyIcon = urgency => {
    switch (urgency) {
      case 'emergency':
        return {name: 'emergency', color: '#F44336'};
      case 'high':
        return {name: 'priority-high', color: '#FF9800'};
      case 'low':
        return {name: 'schedule', color: '#4CAF50'};
      default:
        return {name: 'info', color: '#2196F3'};
    }
  };

  if (!visible || !voiceCommand) {
    return null;
  }

  const confidence = voiceCommand.confidence || 0;
  const urgencyIcon = getUrgencyIcon(voiceCommand.extractedEntities?.urgency);

  return (
    <Modal
      transparent={true}
      animationType="fade"
      visible={visible}
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.modalContainer,
            {
              transform: [{scale: scaleAnim}],
            },
          ]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Icon name="mic" size={24} color="#AEA36D" />
              <Text style={styles.headerTitle}>Voice Command</Text>
            </View>
            <View style={styles.urgencyBadge}>
              <Icon
                name={urgencyIcon.name}
                size={16}
                color={urgencyIcon.color}
              />
            </View>
          </View>

          {/* Confidence Score */}
          <View style={styles.confidenceContainer}>
            <View
              style={[
                styles.confidenceBar,
                {backgroundColor: getConfidenceColor(confidence)},
              ]}>
              <View
                style={[styles.confidenceFill, {width: `${confidence * 100}%`}]}
              />
            </View>
            <Text
              style={[
                styles.confidenceText,
                {color: getConfidenceColor(confidence)},
              ]}>
              {getConfidenceText(confidence)} ({Math.round(confidence * 100)}%)
            </Text>
          </View>

          {/* Command Display */}
          <View style={styles.commandContainer}>
            <Text style={styles.commandLabel}>I heard you say:</Text>
            <View style={styles.commandBox}>
              <Text style={styles.originalCommand}>
                "{voiceCommand.originalInput}"
              </Text>
            </View>

            <Text style={styles.interpretationLabel}>
              I interpreted this as:
            </Text>
            <View style={styles.interpretationBox}>
              <Text style={styles.interpretedCommand}>
                {voiceCommand.message}
              </Text>
            </View>
          </View>

          {/* Action Preview with Inferred Parameters */}
          {showQuickFeedback && voiceCommand.inferredParams && (
            <View style={styles.actionPreviewContainer}>
              <Text style={styles.actionPreviewLabel}>📋 Opal understood:</Text>
              <View style={styles.actionPreviewBox}>
                <Text style={styles.actionTitle}>{voiceCommand.actionTitle || voiceCommand.command}</Text>

                {/* Show inferred parameters */}
                {voiceCommand.inferredParams.location && (
                  <View style={styles.previewRow}>
                    <Icon name="place" size={16} color="#AEA36D" />
                    <Text style={styles.previewLabel}>Location:</Text>
                    <Text style={styles.previewValue}>{voiceCommand.inferredParams.location}</Text>
                  </View>
                )}

                {voiceCommand.inferredParams.date && (
                  <View style={styles.previewRow}>
                    <Icon name="event" size={16} color="#AEA36D" />
                    <Text style={styles.previewLabel}>Date:</Text>
                    <Text style={styles.previewValue}>{voiceCommand.inferredParams.date}</Text>
                  </View>
                )}

                {voiceCommand.inferredParams.time && (
                  <View style={styles.previewRow}>
                    <Icon name="schedule" size={16} color="#AEA36D" />
                    <Text style={styles.previewLabel}>Time:</Text>
                    <Text style={styles.previewValue}>{voiceCommand.inferredParams.time}</Text>
                  </View>
                )}

                {/* Additional params */}
                {Object.entries(voiceCommand.inferredParams).filter(([key]) => !['location', 'date', 'time'].includes(key)).map(([key, value]) => (
                  <View key={key} style={styles.previewRow}>
                    <Icon name="info" size={16} color="#AEA36D" />
                    <Text style={styles.previewLabel}>{key}:</Text>
                    <Text style={styles.previewValue}>{value}</Text>
                  </View>
                ))}
              </View>

              {/* Quick Feedback Buttons */}
              <View style={styles.quickFeedbackContainer}>
                <TouchableOpacity
                  style={styles.thumbsDownButton}
                  onPress={() => onFeedback && onFeedback(false)}>
                  <Icon name="thumb-down" size={32} color="#F44336" />
                  <Text style={styles.thumbsDownText}>Not quite</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.thumbsUpButton}
                  onPress={() => onFeedback && onFeedback(true)}>
                  <Icon name="thumb-up" size={32} color="#4CAF50" />
                  <Text style={styles.thumbsUpText}>Correct</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Entity Display */}
          {!showQuickFeedback && voiceCommand.extractedEntities && (
            <View style={styles.entitiesContainer}>
              <Text style={styles.entitiesLabel}>Extracted Information:</Text>
              <View style={styles.entitiesGrid}>
                {Object.entries(voiceCommand.extractedEntities)
                  .filter(([key, value]) => value && value !== 'normal')
                  .map(([key, value]) => (
                    <View key={key} style={styles.entityChip}>
                      <Text style={styles.entityKey}>{key}:</Text>
                      <Text style={styles.entityValue}>
                        {typeof value === 'object'
                          ? JSON.stringify(value)
                          : value}
                      </Text>
                    </View>
                  ))}
              </View>
            </View>
          )}

          {/* Edit Mode */}
          {editMode && (
            <View style={styles.editContainer}>
              <Text style={styles.editLabel}>Edit your command:</Text>
              <TextInput
                style={styles.editInput}
                value={editedCommand}
                onChangeText={setEditedCommand}
                multiline
                placeholder="Type your corrected command..."
                placeholderTextColor="#666"
                autoFocus
              />
            </View>
          )}

          {/* Agent Required */}
          {voiceCommand.agentRequired && (
            <View style={styles.agentContainer}>
              <Icon name="smart-toy" size={16} color="#AEA36D" />
              <Text style={styles.agentText}>
                Will be handled by:{' '}
                <Text style={styles.agentName}>
                  {voiceCommand.agentRequired}
                </Text>
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            {!editMode ? (
              <>
                <TouchableOpacity
                  style={[styles.button, styles.cancelButton]}
                  onPress={handleCancel}>
                  <Icon name="close" size={20} color="#F44336" />
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.button, styles.editButton]}
                  onPress={handleEdit}>
                  <Icon name="edit" size={20} color="#FF9800" />
                  <Text style={styles.editButtonText}>Edit</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.button, styles.confirmButton]}
                  onPress={handleConfirm}>
                  <Icon name="check" size={20} color="#4CAF50" />
                  <Text style={styles.confirmButtonText}>Confirm</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <TouchableOpacity
                  style={[styles.button, styles.cancelButton]}
                  onPress={() => setEditMode(false)}>
                  <Icon name="close" size={20} color="#F44336" />
                  <Text style={styles.cancelButtonText}>Cancel Edit</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.button, styles.confirmButton]}
                  onPress={handleConfirm}
                  disabled={!editedCommand.trim()}>
                  <Icon name="check" size={20} color="#4CAF50" />
                  <Text style={styles.confirmButtonText}>Apply Edit</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
    width: width * 0.9,
    maxWidth: 400,
    maxHeight: height * 0.8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  urgencyBadge: {
    padding: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  confidenceContainer: {
    marginBottom: 16,
  },
  confidenceBar: {
    height: 4,
    backgroundColor: '#333',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 4,
  },
  confidenceFill: {
    height: '100%',
    backgroundColor: 'currentColor',
  },
  confidenceText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  commandContainer: {
    marginBottom: 16,
  },
  commandLabel: {
    color: '#ccc',
    fontSize: 12,
    marginBottom: 4,
  },
  commandBox: {
    backgroundColor: '#2a2a2a',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  originalCommand: {
    color: '#fff',
    fontSize: 14,
    fontStyle: 'italic',
  },
  interpretationLabel: {
    color: '#ccc',
    fontSize: 12,
    marginBottom: 4,
  },
  interpretationBox: {
    backgroundColor: '#2a2a2a',
    padding: 12,
    borderRadius: 8,
    borderLeft: '3px solid #AEA36D',
  },
  interpretedCommand: {
    color: '#AEA36D',
    fontSize: 14,
    fontWeight: '500',
  },
  entitiesContainer: {
    marginBottom: 16,
  },
  entitiesLabel: {
    color: '#ccc',
    fontSize: 12,
    marginBottom: 8,
  },
  entitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  entityChip: {
    backgroundColor: '#333',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    flexDirection: 'row',
  },
  entityKey: {
    color: '#999',
    fontSize: 10,
    marginRight: 4,
  },
  entityValue: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '500',
  },
  editContainer: {
    marginBottom: 16,
  },
  editLabel: {
    color: '#ccc',
    fontSize: 12,
    marginBottom: 8,
  },
  editInput: {
    backgroundColor: '#2a2a2a',
    color: '#fff',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#AEA36D',
    fontSize: 14,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  agentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2a2a2a',
    padding: 8,
    borderRadius: 8,
    marginBottom: 16,
  },
  agentText: {
    color: '#ccc',
    fontSize: 12,
    marginLeft: 6,
  },
  agentName: {
    color: '#AEA36D',
    fontWeight: '600',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 6,
  },
  cancelButton: {
    backgroundColor: 'rgba(244, 67, 54, 0.2)',
    borderWidth: 1,
    borderColor: '#F44336',
  },
  cancelButtonText: {
    color: '#F44336',
    fontSize: 14,
    fontWeight: '600',
  },
  editButton: {
    backgroundColor: 'rgba(255, 152, 0, 0.2)',
    borderWidth: 1,
    borderColor: '#FF9800',
  },
  editButtonText: {
    color: '#FF9800',
    fontSize: 14,
    fontWeight: '600',
  },
  confirmButton: {
    backgroundColor: '#AEA36D',
  },
  confirmButtonText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '600',
  },
  // Action Preview Styles
  actionPreviewContainer: {
    marginBottom: 16,
  },
  actionPreviewLabel: {
    color: '#ccc',
    fontSize: 12,
    marginBottom: 8,
  },
  actionPreviewBox: {
    backgroundColor: '#2a2a2a',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#AEA36D',
    marginBottom: 12,
  },
  actionTitle: {
    color: '#AEA36D',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  previewLabel: {
    color: '#999',
    fontSize: 14,
    fontWeight: '500',
    minWidth: 70,
  },
  previewValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  quickFeedbackContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: 16,
  },
  thumbsDownButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: 'rgba(244, 67, 54, 0.1)',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#F44336',
  },
  thumbsDownText: {
    color: '#F44336',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
  },
  thumbsUpButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: 'rgba(76, 175, 80, 0.1)',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  thumbsUpText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
  },
});

export default VoiceConfirmationModal;
