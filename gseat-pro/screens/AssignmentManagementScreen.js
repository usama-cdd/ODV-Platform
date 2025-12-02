/**
 * ASSIGNMENT MANAGEMENT SCREEN - GSeat Pro Native
 * Complete assignment lifecycle management for valets
 * 90% of platform usage happens here
 * 
 * Features:
 * - View available assignments
 * - Accept/decline assignments
 * - Check in/out with location verification
 * - Document assignments (photos, notes, incidents)
 * - Track hours and earnings
 * - Offline support with queue sync
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
  Image,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
  Platform
} from 'react-native';
import {
  Clock,
  MapPin,
  DollarSign,
  Camera,
  CheckCircle,
  XCircle,
  AlertCircle,
  FileText,
  ChevronRight,
  User,
  Calendar,
  TrendingUp
} from 'lucide-react-native';
import { format, differenceInHours } from 'date-fns';
import * as ImagePicker from 'react-native-image-picker';
import Geolocation from '@react-native-community/geolocation';

// ✅ Import from BricksOS (cross-platform shared logic)
import AssignmentLifecycleService from '../../bricksOS/assignments/logic/AssignmentLifecycleService.js';
import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

const { width, height } = Dimensions.get('window');

const ASSIGNMENT_STATUS = {
  AVAILABLE: 'published',
  OFFERED: 'offered',
  ACCEPTED: 'accepted',
  CONFIRMED: 'confirmed',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  APPROVED: 'approved'
};

const AssignmentManagementScreen = ({ navigation, route }) => {
  const { user } = route.params || {};
  
  // State
  const [assignments, setAssignments] = useState([]);
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState(null);
  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [documentType, setDocumentType] = useState('note');
  const [documentContent, setDocumentContent] = useState('');
  const [selectedPhotos, setSelectedPhotos] = useState([]);
  const [location, setLocation] = useState(null);

  // Refs
  const assignmentSubscription = useRef(null);

  // Initialize
  useEffect(() => {
    if (user?.id) {
      loadAssignments();
      loadStats();
      subscribeToAssignments();
      trackLocation();
    }

    return () => {
      if (assignmentSubscription.current) {
        assignmentSubscription.current.unsubscribe();
      }
    };
  }, [user?.id]);

  // Track location
  const trackLocation = () => {
    Geolocation.requestAuthorization();
    
    Geolocation.getCurrentPosition(
      position => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        });
      },
      error => logger.warn('Location error:', error),
      { enableHighAccuracy: true }
    );
  };

  // Load assignments
  const loadAssignments = async () => {
    try {
      setLoading(true);
      
      // Get today's date
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      // Fetch assignments for today and upcoming
      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .or(`valetId.eq.${user.id},status.in.(published,offered)`)
        .gte('date', today.toISOString())
        .lte('date', tomorrow.toISOString())
        .order('startTime', { ascending: true });

      if (error) throw error;

      setAssignments(data || []);
      
      // Find active assignment
      const active = data?.find(a => 
        a.valetId === user.id && 
        [ASSIGNMENT_STATUS.CONFIRMED, ASSIGNMENT_STATUS.IN_PROGRESS].includes(a.status)
      );
      setActiveAssignment(active);
    } catch (error) {
      logger.error('Failed to load assignments:', error);
      Alert.alert('Error', 'Failed to load assignments');
    } finally {
      setLoading(false);
    }
  };

  // Load stats
  const loadStats = async () => {
    try {
      const stats = await AssignmentLifecycleService.getValetStats(user.id, 'today');
      setStats(stats);
    } catch (error) {
      logger.error('Failed to load stats:', error);
    }
  };

  // Subscribe to real-time updates
  const subscribeToAssignments = () => {
    assignmentSubscription.current = supabase
      .channel('assignments')
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'assignments',
          filter: `valetId=eq.${user.id}`
        },
        payload => {
          logger.info('Assignment update:', payload);
          loadAssignments();
        }
      )
      .subscribe();
  };

  // Handle refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadAssignments(), loadStats()]);
    setRefreshing(false);
  };

  // Accept assignment
  const handleAccept = async (assignment) => {
    Alert.alert(
      'Accept Assignment',
      `${assignment.clientName}\n${assignment.location}\n${assignment.startTime} - ${assignment.endTime}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Accept',
          onPress: async () => {
            try {
              setLoading(true);
              await AssignmentLifecycleService.acceptAssignment(
                assignment.id,
                user.id,
                user.name || user.email
              );
              
              Alert.alert('Success', 'Assignment accepted!');
              loadAssignments();
            } catch (error) {
              Alert.alert('Error', 'Failed to accept assignment');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  // Decline assignment
  const handleDecline = async (assignment) => {
    Alert.prompt(
      'Decline Assignment',
      'Reason for declining (optional):',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Decline',
          onPress: async (reason) => {
            try {
              setLoading(true);
              await AssignmentLifecycleService.declineAssignment(
                assignment.id,
                user.id,
                reason || ''
              );
              
              Alert.alert('Assignment Declined');
              loadAssignments();
            } catch (error) {
              Alert.alert('Error', 'Failed to decline assignment');
            } finally {
              setLoading(false);
            }
          }
        }
      ],
      'plain-text'
    );
  };

  // Check in
  const handleCheckIn = async () => {
    if (!activeAssignment) return;
    
    Alert.alert(
      'Check In',
      'Confirm arrival at location?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Check In',
          onPress: async () => {
            try {
              setLoading(true);
              await AssignmentLifecycleService.checkInAssignment(
                activeAssignment.id,
                user.id,
                { location }
              );
              
              Alert.alert('Success', 'Checked in successfully!');
              loadAssignments();
            } catch (error) {
              Alert.alert('Error', 'Failed to check in');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  // Check out
  const handleCheckOut = async () => {
    if (!activeAssignment) return;
    
    setShowDocumentModal(true);
    setDocumentType('checkout');
  };

  // Complete checkout with documentation
  const completeCheckOut = async () => {
    try {
      setLoading(true);
      
      const actualHours = differenceInHours(
        new Date(),
        new Date(activeAssignment.actualStartTime || activeAssignment.startTime)
      );
      
      await AssignmentLifecycleService.checkOutAssignment(
        activeAssignment.id,
        user.id,
        {
          notes: documentContent,
          actualHours: actualHours || activeAssignment.hours,
          photos: selectedPhotos
        }
      );
      
      Alert.alert('Success', 'Assignment completed! Awaiting approval.');
      setShowDocumentModal(false);
      setDocumentContent('');
      setSelectedPhotos([]);
      loadAssignments();
    } catch (error) {
      Alert.alert('Error', 'Failed to complete assignment');
    } finally {
      setLoading(false);
    }
  };

  // Add documentation
  const handleAddDocumentation = async (type) => {
    setDocumentType(type);
    setShowDocumentModal(true);
  };

  // Save documentation
  const saveDocumentation = async () => {
    if (!activeAssignment || !documentContent.trim()) return;
    
    try {
      setLoading(true);
      
      await AssignmentLifecycleService.addDocumentation(
        activeAssignment.id,
        user.id,
        {
          type: documentType,
          content: documentContent,
          metadata: {
            location,
            photos: selectedPhotos
          }
        }
      );
      
      Alert.alert('Success', 'Documentation added');
      setShowDocumentModal(false);
      setDocumentContent('');
      setSelectedPhotos([]);
    } catch (error) {
      Alert.alert('Error', 'Failed to add documentation');
    } finally {
      setLoading(false);
    }
  };

  // Pick image
  const pickImage = () => {
    const options = {
      mediaType: 'photo',
      includeBase64: true,
      maxWidth: 1024,
      maxHeight: 1024,
      quality: 0.8
    };

    ImagePicker.launchCamera(options, (response) => {
      if (!response.didCancel && response.assets) {
        setSelectedPhotos([...selectedPhotos, ...response.assets]);
      }
    });
  };

  // Render assignment card
  const renderAssignmentCard = (assignment) => {
    const isAvailable = [ASSIGNMENT_STATUS.AVAILABLE, ASSIGNMENT_STATUS.OFFERED].includes(assignment.status);
    const isActive = assignment.id === activeAssignment?.id;
    
    return (
      <TouchableOpacity
        key={assignment.id}
        style={[styles.assignmentCard, isActive && styles.activeCard]}
        onPress={() => isAvailable && handleAccept(assignment)}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.clientName}>{assignment.clientName}</Text>
          <View style={[styles.statusBadge, styles[`status_${assignment.status}`]]}>
            <Text style={styles.statusText}>{assignment.status.toUpperCase()}</Text>
          </View>
        </View>
        
        <View style={styles.cardBody}>
          <View style={styles.infoRow}>
            <MapPin size={16} color="#666" />
            <Text style={styles.infoText}>{assignment.location}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Clock size={16} color="#666" />
            <Text style={styles.infoText}>
              {format(new Date(assignment.date), 'MMM d')} • {assignment.startTime} - {assignment.endTime}
            </Text>
          </View>
          
          <View style={styles.infoRow}>
            <DollarSign size={16} color="#4CAF50" />
            <Text style={[styles.infoText, styles.rateText]}>
              ${assignment.valetRate || 25}/hr • {assignment.hours || 8} hours
            </Text>
          </View>
        </View>
        
        {isAvailable && (
          <View style={styles.cardActions}>
            <TouchableOpacity
              style={[styles.actionButton, styles.acceptButton]}
              onPress={() => handleAccept(assignment)}
            >
              <CheckCircle size={20} color="#fff" />
              <Text style={styles.actionButtonText}>Accept</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.actionButton, styles.declineButton]}
              onPress={() => handleDecline(assignment)}
            >
              <XCircle size={20} color="#fff" />
              <Text style={styles.actionButtonText}>Decline</Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  // Render active assignment section
  const renderActiveAssignment = () => {
    if (!activeAssignment) return null;
    
    const isInProgress = activeAssignment.status === ASSIGNMENT_STATUS.IN_PROGRESS;
    
    return (
      <View style={styles.activeSection}>
        <Text style={styles.sectionTitle}>Active Assignment</Text>
        
        <View style={styles.activeCard}>
          <View style={styles.activeHeader}>
            <Text style={styles.activeClientName}>{activeAssignment.clientName}</Text>
            <View style={[styles.statusBadge, styles.status_in_progress]}>
              <Text style={styles.statusText}>
                {isInProgress ? 'IN PROGRESS' : 'READY TO CHECK IN'}
              </Text>
            </View>
          </View>
          
          <View style={styles.activeInfo}>
            <Text style={styles.activeLocation}>{activeAssignment.location}</Text>
            <Text style={styles.activeTime}>
              {activeAssignment.startTime} - {activeAssignment.endTime}
            </Text>
          </View>
          
          <View style={styles.activeActions}>
            {!isInProgress ? (
              <TouchableOpacity
                style={[styles.primaryButton, styles.checkInButton]}
                onPress={handleCheckIn}
                disabled={loading}
              >
                <MapPin size={20} color="#fff" />
                <Text style={styles.primaryButtonText}>Check In</Text>
              </TouchableOpacity>
            ) : (
              <>
                <View style={styles.progressInfo}>
                  <Clock size={20} color="#4CAF50" />
                  <Text style={styles.progressText}>
                    Started: {format(new Date(activeAssignment.actualStartTime), 'h:mm a')}
                  </Text>
                </View>
                
                <View style={styles.documentButtons}>
                  <TouchableOpacity
                    style={styles.docButton}
                    onPress={() => handleAddDocumentation('note')}
                  >
                    <FileText size={20} color="#007AFF" />
                    <Text style={styles.docButtonText}>Add Note</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={styles.docButton}
                    onPress={() => handleAddDocumentation('photo')}
                  >
                    <Camera size={20} color="#007AFF" />
                    <Text style={styles.docButtonText}>Add Photo</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={styles.docButton}
                    onPress={() => handleAddDocumentation('incident')}
                  >
                    <AlertCircle size={20} color="#FF9500" />
                    <Text style={styles.docButtonText}>Report</Text>
                  </TouchableOpacity>
                </View>
                
                <TouchableOpacity
                  style={[styles.primaryButton, styles.checkOutButton]}
                  onPress={handleCheckOut}
                  disabled={loading}
                >
                  <CheckCircle size={20} color="#fff" />
                  <Text style={styles.primaryButtonText}>Complete & Check Out</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </View>
    );
  };

  // Render stats
  const renderStats = () => {
    if (!stats) return null;
    
    return (
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats.completed}</Text>
          <Text style={styles.statLabel}>Completed</Text>
        </View>
        
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats.totalHours.toFixed(1)}</Text>
          <Text style={styles.statLabel}>Hours</Text>
        </View>
        
        <View style={styles.statCard}>
          <Text style={styles.statValue}>${stats.totalEarnings.toFixed(0)}</Text>
          <Text style={styles.statLabel}>Earned</Text>
        </View>
        
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats.avgRating}</Text>
          <Text style={styles.statLabel}>Rating</Text>
        </View>
      </View>
    );
  };

  // Render documentation modal
  const renderDocumentModal = () => (
    <Modal
      visible={showDocumentModal}
      animationType="slide"
      transparent={true}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {documentType === 'checkout' ? 'Complete Assignment' : `Add ${documentType}`}
            </Text>
            <TouchableOpacity onPress={() => setShowDocumentModal(false)}>
              <XCircle size={24} color="#666" />
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.modalBody}>
            <TextInput
              style={styles.textArea}
              placeholder={documentType === 'checkout' ? 'Completion notes...' : 'Enter details...'}
              value={documentContent}
              onChangeText={setDocumentContent}
              multiline
              numberOfLines={6}
            />
            
            {selectedPhotos.length > 0 && (
              <ScrollView horizontal style={styles.photoPreview}>
                {selectedPhotos.map((photo, index) => (
                  <Image
                    key={index}
                    source={{ uri: photo.uri }}
                    style={styles.previewImage}
                  />
                ))}
              </ScrollView>
            )}
            
            <TouchableOpacity style={styles.photoButton} onPress={pickImage}>
              <Camera size={20} color="#007AFF" />
              <Text style={styles.photoButtonText}>Add Photo</Text>
            </TouchableOpacity>
          </ScrollView>
          
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[styles.modalButton, styles.cancelButton]}
              onPress={() => setShowDocumentModal(false)}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.modalButton, styles.saveButton]}
              onPress={documentType === 'checkout' ? completeCheckOut : saveDocumentation}
              disabled={loading}
            >
              <Text style={styles.saveButtonText}>
                {loading ? 'Saving...' : (documentType === 'checkout' ? 'Complete' : 'Save')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  if (loading && assignments.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#AEA36D" />
        <Text style={styles.loadingText}>Loading assignments...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Assignments</Text>
        <TouchableOpacity onPress={loadAssignments}>
          <TrendingUp size={24} color="#AEA36D" />
        </TouchableOpacity>
      </View>

      {renderStats()}
      
      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {renderActiveAssignment()}
        
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Available Assignments</Text>
          {assignments.filter(a => 
            [ASSIGNMENT_STATUS.AVAILABLE, ASSIGNMENT_STATUS.OFFERED].includes(a.status)
          ).map(renderAssignmentCard)}
          
          {assignments.filter(a => 
            [ASSIGNMENT_STATUS.AVAILABLE, ASSIGNMENT_STATUS.OFFERED].includes(a.status)
          ).length === 0 && (
            <Text style={styles.emptyText}>No available assignments</Text>
          )}
        </View>
        
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Upcoming</Text>
          {assignments.filter(a => 
            a.valetId === user.id && a.status === ASSIGNMENT_STATUS.CONFIRMED
          ).map(renderAssignmentCard)}
        </View>
      </ScrollView>
      
      {renderDocumentModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000'
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000'
  },
  loadingText: {
    color: '#AEA36D',
    marginTop: 10
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: '#111',
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D'
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#111'
  },
  statCard: {
    flex: 1,
    alignItems: 'center'
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff'
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 2
  },
  content: {
    flex: 1
  },
  section: {
    padding: 20
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#AEA36D',
    marginBottom: 15
  },
  activeSection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  assignmentCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333'
  },
  activeCard: {
    borderColor: '#AEA36D'
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  clientName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff'
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4
  },
  status_published: {
    backgroundColor: '#007AFF20'
  },
  status_in_progress: {
    backgroundColor: '#4CAF5020'
  },
  status_completed: {
    backgroundColor: '#FF950020'
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#fff'
  },
  cardBody: {
    marginBottom: 10
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6
  },
  infoText: {
    fontSize: 14,
    color: '#999',
    marginLeft: 8
  },
  rateText: {
    color: '#4CAF50'
  },
  cardActions: {
    flexDirection: 'row',
    gap: 10
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6
  },
  acceptButton: {
    backgroundColor: '#4CAF50'
  },
  declineButton: {
    backgroundColor: '#666'
  },
  actionButtonText: {
    color: '#fff',
    fontWeight: '500'
  },
  activeCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 20,
    borderWidth: 2,
    borderColor: '#AEA36D'
  },
  activeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15
  },
  activeClientName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#AEA36D'
  },
  activeInfo: {
    marginBottom: 20
  },
  activeLocation: {
    fontSize: 16,
    color: '#fff',
    marginBottom: 5
  },
  activeTime: {
    fontSize: 14,
    color: '#999'
  },
  activeActions: {
    gap: 15
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 10,
    gap: 8
  },
  checkInButton: {
    backgroundColor: '#007AFF'
  },
  checkOutButton: {
    backgroundColor: '#4CAF50'
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600'
  },
  progressInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10
  },
  progressText: {
    color: '#4CAF50',
    fontSize: 14
  },
  documentButtons: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 10
  },
  docButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333'
  },
  docButtonText: {
    fontSize: 12,
    color: '#999',
    marginTop: 4
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    fontSize: 14,
    marginTop: 20
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end'
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: height * 0.8
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff'
  },
  modalBody: {
    padding: 20
  },
  textArea: {
    backgroundColor: '#111',
    borderRadius: 8,
    padding: 15,
    color: '#fff',
    fontSize: 14,
    minHeight: 120,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#333'
  },
  photoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginTop: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#007AFF',
    gap: 8
  },
  photoButtonText: {
    color: '#007AFF',
    fontSize: 14
  },
  photoPreview: {
    marginTop: 15,
    marginBottom: 10
  },
  previewImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 10
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 20,
    gap: 15,
    borderTopWidth: 1,
    borderTopColor: '#333'
  },
  modalButton: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center'
  },
  cancelButton: {
    backgroundColor: '#333'
  },
  saveButton: {
    backgroundColor: '#AEA36D'
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500'
  },
  saveButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600'
  }
});

export default AssignmentManagementScreen;