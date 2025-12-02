/**
 * Assignment Workflow Screen
 * Drives the valet lifecycle: accept → check in → work → submit → complete.
 */

import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import Geolocation from '@react-native-community/geolocation';
import {request, PERMISSIONS, RESULTS} from 'react-native-permissions';
import {useNavigation, useRoute} from '@react-navigation/native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {useAssignment} from '../../contexts/AssignmentContext';
import {useAuth} from '../../contexts/AuthContext';
import storageAdapter, {
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
} from '../../services/firebase/storageAdapter';
import logger from '../../utils/logger/LoggerService.js';

const storage = storageAdapter();

const ASSIGNMENT_STATUS = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  OFFERED: 'offered',
  ACCEPTED: 'accepted',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  APPROVED: 'approved',
};

const timerFormatter = seconds => {
  const hours = Math.floor(seconds / 3600)
    .toString()
    .padStart(2, '0');
  const mins = Math.floor((seconds % 3600) / 60)
    .toString()
    .padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  return `${hours}:${mins}:${secs}`;
};

const AssignmentWorkflowScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const {assignmentId, assignment: routeAssignment} = route.params || {};

  const {
    assignments,
    currentAssignment,
    setCurrentAssignment,
    acceptAssignment,
    startAssignment,
    completeAssignment,
    approveAssignment,
    refreshAssignments,
  } = useAssignment();
  const {user} = useAuth();

  const resolvedAssignmentId = assignmentId || routeAssignment?.id;

  const findAssignment = useCallback(() => {
    if (!resolvedAssignmentId) {
      return routeAssignment || null;
    }
    return (
      assignments.find(a => a.id === resolvedAssignmentId) ||
      currentAssignment?.id === resolvedAssignmentId
        ? currentAssignment
        : routeAssignment || null
    );
  }, [assignments, currentAssignment, resolvedAssignmentId, routeAssignment]);

  const [assignment, setAssignment] = useState(findAssignment);
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [notes, setNotes] = useState('');
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [timer, setTimer] = useState(0);
  const timerRef = useRef(null);
  const startTimeRef = useRef(null);

  useEffect(() => {
    setAssignment(findAssignment());
  }, [findAssignment]);

  useEffect(() => {
    if (assignment && assignment.id) {
      setCurrentAssignment(assignment);
    }
  }, [assignment, setCurrentAssignment]);

  useEffect(() => {
    captureLocation();

    if (assignment?.status === ASSIGNMENT_STATUS.IN_PROGRESS) {
      beginTimer();
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const captureLocation = () => {
    Geolocation.getCurrentPosition(
      pos => {
        setLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          timestamp: new Date().toISOString(),
        });
      },
      error => logger.warn('Location error', error),
      {enableHighAccuracy: true, timeout: 15000, maximumAge: 10000},
    );
  };

  const beginTimer = () => {
    const start = new Date();
    startTimeRef.current = start;
    timerRef.current = setInterval(() => {
      const diffSeconds = Math.floor((new Date() - start) / 1000);
      setTimer(diffSeconds);
    }, 1000);
  };

  const requireAssignment = () => {
    if (!assignment) {
      throw new Error('Assignment not found');
    }
  };

  const handleAccept = async () => {
    try {
      requireAssignment();
      setLoading(true);
      await acceptAssignment(assignment.id);
      await refreshAssignments();
      Alert.alert('Assignment Accepted', 'You are scheduled for this shift.');
    } catch (error) {
      logger.error('Failed to accept assignment', error);
      Alert.alert('Error', error.message || 'Unable to accept assignment.');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckIn = async () => {
    try {
      requireAssignment();
      setLoading(true);
      captureLocation();
      await startAssignment(assignment.id, {
        location,
        check_in_source: 'mobile',
      });
      await refreshAssignments();
      beginTimer();
      Alert.alert('Checked In', 'Timer started. Have a great shift!');
    } catch (error) {
      logger.error('Failed to check in', error);
      Alert.alert('Error', error.message || 'Unable to check in.');
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async () => {
    try {
      requireAssignment();
      setLoading(true);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      await completeAssignment(assignment.id, {
        check_out_source: 'mobile',
        photos,
        notes,
      });
      await refreshAssignments();
      Alert.alert('Shift Completed', 'Great work! Submit your report if needed.');
    } catch (error) {
      logger.error('Failed to complete assignment', error);
      Alert.alert('Error', error.message || 'Unable to complete assignment.');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    try {
      requireAssignment();
      setLoading(true);
      await approveAssignment(assignment.id, {
        approved_source: 'mobile',
        notes,
      });
      await refreshAssignments();
      Alert.alert('Assignment Approved', 'The shift has been submitted for payout.');
    } catch (error) {
      logger.error('Failed to approve assignment', error);
      Alert.alert('Error', error.message || 'Unable to approve assignment.');
    } finally {
      setLoading(false);
    }
  };

  const takePhoto = async source => {
    setShowPhotoModal(false);

    const options = {
      mediaType: 'photo',
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
      quality: 0.85,
    };

    const handler = response => {
      if (response.didCancel || response.errorMessage) {
        return;
      }

      if (response.assets && response.assets[0]) {
        const asset = response.assets[0];
        setPhotos(prev => [
          ...prev,
          {
            uri: asset.uri,
            type: asset.type,
            fileName: asset.fileName,
          },
        ]);
      }
    };

    if (source === 'camera') {
      launchCamera(options, handler);
    } else {
      launchImageLibrary(options, handler);
    }
  };

  const requestPhotoPermissions = async () => {
    const permission =
      Platform.OS === 'ios'
        ? PERMISSIONS.IOS.CAMERA
        : PERMISSIONS.ANDROID.CAMERA;

    const status = await request(permission);
    return status === RESULTS.GRANTED;
  };

  const uploadPhoto = async photo => {
    if (!photo?.uri || !assignment) {
      return null;
    }

    try {
      const response = await fetch(photo.uri);
      const blob = await response.blob();
      const filePath = `assignment-photos/${assignment.id}/${Date.now()}-${photo.fileName || 'photo'}`;

      const reference = storageRef(storage, filePath);
      await uploadBytes(reference, blob);
      const downloadUrl = await getDownloadURL(reference);
      return downloadUrl;
    } catch (error) {
      logger.error('Failed to upload assignment photo', error);
      return null;
    }
  };

  const handleSubmitReport = async () => {
    try {
      requireAssignment();
      setLoading(true);

      const uploadedPhotos = [];
      for (const photo of photos) {
        const url = await uploadPhoto(photo);
        if (url) {
          uploadedPhotos.push(url);
        }
      }

      await completeAssignment(assignment.id, {
        notes,
        photos: uploadedPhotos,
      });

      await refreshAssignments();
      Alert.alert('Report Submitted', 'Thank you for completing your shift.');
      navigation.goBack();
    } catch (error) {
      logger.error('Failed to submit report', error);
      Alert.alert('Error', error.message || 'Unable to submit report.');
    } finally {
      setLoading(false);
    }
  };

  const currentStatus = assignment?.status;
  const canAccept = currentStatus === ASSIGNMENT_STATUS.OFFERED;
  const canCheckIn = currentStatus === ASSIGNMENT_STATUS.ACCEPTED;
  const canComplete = currentStatus === ASSIGNMENT_STATUS.IN_PROGRESS;
  const canApprove = currentStatus === ASSIGNMENT_STATUS.COMPLETED;

  const clientName =
    assignment?.client_name || assignment?.metadata?.client_name || 'Client';
  const locationName =
    assignment?.location_name || assignment?.metadata?.location || 'Location';

  return (
    <SafeAreaView style={styles.container} testID="assignment-workflow-screen">
      <ScrollView contentContainerStyle={styles.content} testID="assignment-workflow-content">
        <Text style={styles.title} testID="assignment-client-name">{clientName}</Text>
        <Text style={styles.subtitle} testID="assignment-location">{locationName}</Text>
        <Text style={styles.statusLabel} testID="assignment-status">
          Status: {(currentStatus || 'draft').replace('_', ' ').toUpperCase()}
        </Text>

        {currentStatus === ASSIGNMENT_STATUS.IN_PROGRESS && (
          <View style={styles.timerContainer} testID="timer-container">
            <Ionicons name="time-outline" size={24} color={COLORS.vegasGold} />
            <Text style={styles.timerText} testID="assignment-timer">{timerFormatter(timer)}</Text>
          </View>
        )}

        <View style={styles.buttonGroup}>
          {canAccept && (
            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.disabledButton]}
              onPress={handleAccept}
              disabled={loading}
              testID="accept-assignment-button">
              <Text style={styles.primaryButtonText}>Accept Assignment</Text>
            </TouchableOpacity>
          )}

          {canCheckIn && (
            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.disabledButton]}
              onPress={handleCheckIn}
              disabled={loading}
              testID="check-in-button">
              <Text style={styles.primaryButtonText}>Check In</Text>
            </TouchableOpacity>
          )}

          {canComplete && (
            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.disabledButton]}
              onPress={handleComplete}
              disabled={loading}
              testID="complete-shift-button">
              <Text style={styles.primaryButtonText}>Complete Shift</Text>
            </TouchableOpacity>
          )}

          {canApprove && (
            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.disabledButton]}
              onPress={handleApprove}
              disabled={loading}
              testID="approve-assignment-button">
              <Text style={styles.primaryButtonText}>Submit for Approval</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.toolsSection}>
          <Text style={styles.sectionTitle}>Shift Tools</Text>
          <View style={styles.toolsRow}>
            <TouchableOpacity
              style={styles.toolButton}
              onPress={async () => {
                const granted = await requestPhotoPermissions();
                if (granted) {
                  setShowPhotoModal(true);
                } else {
                  Alert.alert(
                    'Camera Permission',
                    'Camera access is required to capture shift photos.',
                  );
                }
              }}
              testID="add-photo-button">
              <Ionicons name="camera" size={24} color={COLORS.vegasGold} />
              <Text style={styles.toolLabel}>Add Photo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolButton}
              onPress={() => setShowNotesModal(true)}
              testID="add-notes-button">
              <Ionicons name="document-text" size={24} color={COLORS.vegasGold} />
              <Text style={styles.toolLabel}>Add Notes</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolButton}
              onPress={() => navigation.navigate('Tickets', {assignmentId: assignment?.id})}
              testID="create-ticket-button">
              <Ionicons name="car" size={24} color={COLORS.vegasGold} />
              <Text style={styles.toolLabel}>Create Ticket</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toolButton}
              onPress={() => navigation.navigate('AssignmentMessages', {assignmentId: assignment?.id})}
              testID="messages-button">
              <Ionicons name="chatbubble" size={24} color={COLORS.vegasGold} />
              <Text style={styles.toolLabel}>Messages</Text>
            </TouchableOpacity>
          </View>
        </View>

        {photos.length > 0 && (
          <View style={styles.photoPreviewSection}>
            <Text style={styles.sectionTitle}>Shift Photos</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {photos.map(photo => (
                <Image
                  key={photo.uri}
                  source={{uri: photo.uri}}
                  style={styles.photoPreview}
                  testID="photo-preview"
                />
              ))}
            </ScrollView>
          </View>
        )}

        {notes && (
          <View style={styles.notesPreviewSection}>
            <Text style={styles.sectionTitle}>Shift Notes</Text>
            <Text style={styles.notesPreview} testID="notes-preview">{notes}</Text>
          </View>
        )}
      </ScrollView>

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
        </View>
      )}

      <Modal visible={showPhotoModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Photo</Text>
            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => takePhoto('camera')}>
              <Text style={styles.modalButtonText}>Take Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => takePhoto('library')}>
              <Text style={styles.modalButtonText}>Choose from Library</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setShowPhotoModal(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showNotesModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Shift Notes</Text>
            <TextInput
              style={styles.notesInput}
              multiline
              placeholder="Document any incidents or valet notes"
              placeholderTextColor="#888"
              value={notes}
              onChangeText={setNotes}
              testID="notes-input"
            />
            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => setShowNotesModal(false)}
              testID="save-notes-button">
              <Text style={styles.modalButtonText}>Save Notes</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setShowNotesModal(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  title: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '700',
    marginTop: 16,
  },
  subtitle: {
    color: '#cfcfcf',
    fontSize: 16,
    marginTop: 4,
  },
  statusLabel: {
    marginTop: 8,
    color: COLORS.vegasGold,
    fontWeight: '600',
    letterSpacing: 1,
  },
  timerContainer: {
    marginTop: 16,
    backgroundColor: '#1f1f1f',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  timerText: {
    color: '#fff',
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  buttonGroup: {
    marginTop: 24,
    gap: 12,
  },
  primaryButton: {
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#000',
    fontWeight: '700',
    fontSize: 16,
    letterSpacing: 0.5,
  },
  toolsSection: {
    marginTop: 32,
  },
  sectionTitle: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 18,
    marginBottom: 12,
  },
  toolsRow: {
    flexDirection: 'row',
    gap: 16,
  },
  toolButton: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 8,
  },
  toolLabel: {
    color: '#fff',
    fontWeight: '600',
  },
  photoPreviewSection: {
    marginTop: 24,
  },
  photoPreview: {
    width: 120,
    height: 120,
    borderRadius: 12,
    marginRight: 12,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: '#111',
    padding: 24,
    borderRadius: 20,
    width: '100%',
    maxWidth: 360,
    gap: 12,
  },
  modalTitle: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 18,
  },
  modalButton: {
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#000',
    fontWeight: '700',
  },
  modalCancel: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalCancelText: {
    color: '#fff',
    opacity: 0.7,
  },
  notesInput: {
    minHeight: 120,
    borderRadius: 12,
    padding: 12,
    color: '#fff',
    backgroundColor: '#1a1a1a',
    textAlignVertical: 'top',
  },
  notesPreviewSection: {
    marginTop: 24,
  },
  notesPreview: {
    color: '#cfcfcf',
    fontSize: 14,
    lineHeight: 20,
  },
});

export default AssignmentWorkflowScreen;
