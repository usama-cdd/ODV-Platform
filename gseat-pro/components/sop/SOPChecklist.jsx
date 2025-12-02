import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {supabase} from '../../lib/supabase';
import {storage} from '../../services/firebase';
import {launchCamera} from 'react-native-image-picker';
import {useAuth} from '../../contexts/AuthContext';
import {colors} from '../../theme/colors';
import logger from '../../utils/logger/LoggerService.js';

const SOPChecklist = ({assignmentId, clientId, shiftRole}) => {
  const {user} = useAuth();
  const [checklist, setChecklist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [completionRate, setCompletionRate] = useState(0);
  const [photos, setPhotos] = useState({});

  useEffect(() => {
    loadSOPChecklist();
  }, [clientId, shiftRole]);

  const loadSOPChecklist = async () => {
    try {
      // First try to get client-specific SOP
      const { data: clientSOPSnap, error: sopError } = await supabase
        .from('sop_templates')
        .select('*')
        .eq('client_id', clientId)
        .eq('shift_role', shiftRole);

      let sopTasks = [];

      if (clientSOPSnap && clientSOPSnap.length > 0) {
        // Use client-specific SOP
        sopTasks = clientSOPSnap[0].tasks || [];
      } else {
        // Fall back to default SOP for role
        sopTasks = getDefaultSOP(shiftRole);
      }

      // Check if any tasks are already completed for this assignment
      const { data: assignmentDoc } = await supabase
        .from('assignments')
        .select('*')
        .eq('id', assignmentId)
        .single();
      const completedTasks = assignmentDoc?.sop_tasks || {};

      const checklistWithStatus = sopTasks.map(task => ({
        ...task,
        completed: completedTasks[task.id]?.completed || false,
        completedAt: completedTasks[task.id]?.completedAt || null,
        photoUrl: completedTasks[task.id]?.photoUrl || null,
      }));

      setChecklist(checklistWithStatus);
      updateCompletionRate(checklistWithStatus);
      setLoading(false);
    } catch (error) {
      logger.error('Error loading SOP:', error);
      setLoading(false);
    }
  };

  const getDefaultSOP = role => {
    if (role === 'opener') {
      return [
        {
          id: 'opener-1',
          task: 'Deploy valet podium and signage',
          required: true,
          category: 'Setup',
          verificationRequired: 'photo',
        },
        {
          id: 'opener-2',
          task: 'Verify all keys are organized correctly',
          required: true,
          category: 'Key Management',
          verificationRequired: null,
        },
        {
          id: 'opener-3',
          task: 'Test all equipment (tablets, printers)',
          required: true,
          category: 'Equipment',
          verificationRequired: null,
        },
        {
          id: 'opener-4',
          task: 'Check for overnight notes/issues',
          required: true,
          category: 'Communication',
          verificationRequired: null,
        },
        {
          id: 'opener-5',
          task: 'Set up tip box and cash drawer',
          required: true,
          category: 'Financial',
          verificationRequired: 'photo',
        },
      ];
    } else if (role === 'closer') {
      return [
        {
          id: 'closer-1',
          task: 'Store podium and signage securely',
          required: true,
          category: 'Breakdown',
          verificationRequired: 'photo',
        },
        {
          id: 'closer-2',
          task: 'Organize all keys on correct hooks',
          required: true,
          category: 'Key Management',
          verificationRequired: 'photo',
        },
        {
          id: 'closer-3',
          task: 'Complete tip reconciliation',
          required: true,
          category: 'Financial',
          verificationRequired: null,
        },
        {
          id: 'closer-4',
          task: 'Log any issues for morning team',
          required: false,
          category: 'Communication',
          verificationRequired: null,
        },
        {
          id: 'closer-5',
          task: 'Secure all equipment and valuables',
          required: true,
          category: 'Security',
          verificationRequired: null,
        },
        {
          id: 'closer-6',
          task: 'Final walkthrough of parking area',
          required: true,
          category: 'Security',
          verificationRequired: null,
        },
      ];
    }
    return [];
  };

  const updateCompletionRate = tasks => {
    const requiredTasks = tasks.filter(t => t.required);
    const completedRequired = requiredTasks.filter(t => t.completed).length;
    const rate =
      requiredTasks.length > 0
        ? Math.round((completedRequired / requiredTasks.length) * 100)
        : 0;
    setCompletionRate(rate);
  };

  const toggleTask = async taskId => {
    const taskIndex = checklist.findIndex(t => t.id === taskId);
    const task = checklist[taskIndex];

    if (!task.completed && task.verificationRequired === 'photo') {
      // Need photo verification
      const photoUrl = await takePhoto(taskId);
      if (!photoUrl) {
        return;
      } // User cancelled photo
    }

    const updatedChecklist = [...checklist];
    updatedChecklist[taskIndex] = {
      ...task,
      completed: !task.completed,
      completedAt: !task.completed ? new Date() : null,
    };

    setChecklist(updatedChecklist);
    updateCompletionRate(updatedChecklist);
    await saveTaskCompletion(taskId, !task.completed);
  };

  const takePhoto = async taskId => {
    try {
      const result = await launchCamera({
        mediaType: 'photo',
        includeBase64: false,
        saveToPhotos: false,
        quality: 0.7,
      });

      if (!result.didCancel && result.assets?.length) {
        const photoUrl = await uploadPhoto(result.assets[0].uri, taskId);
        setPhotos({...photos, [taskId]: photoUrl});
        return photoUrl;
      }
    } catch (error) {
      logger.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
    }
    return null;
  };

  const uploadPhoto = async (uri, taskId) => {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();

      const photoRef = ref(
        storage,
        `sop-photos/${assignmentId}/${taskId}-${Date.now()}.jpg`,
      );
      await uploadBytes(photoRef, blob);

      return await getDownloadURL(photoRef);
    } catch (error) {
      logger.error('Error uploading photo:', error);
      throw error;
    }
  };

  const saveTaskCompletion = async (taskId, completed) => {
    setSaving(true);
    try {
      const task = checklist.find(t => t.id === taskId);

      await supabase
        .from('assignments')
        .update({
          sop_tasks: {
            ...((await supabase.from('assignments').select('sop_tasks').eq('id', assignmentId).single()).data?.sop_tasks || {}),
            [taskId]: {
              completed,
              completed_at: completed ? new Date().toISOString() : null,
              completed_by: completed ? user.uid : null,
              photo_url: photos[taskId] || null,
            }
          },
          sop_completion_rate: completionRate,
          last_sop_update: new Date().toISOString(),
        })
        .eq('id', assignmentId);

      // Log to service journal if task is critical
      if (task.required && completed) {
        await supabase
          .from('service_journal')
          .insert({
            type: `${shiftRole}_task`,
            message: `${user.displayName} completed: ${task.task}`,
            client_id: clientId,
            assignment_id: assignmentId,
            timestamp: new Date().toISOString(),
            sop_related: true,
          });
      }
    } catch (error) {
      logger.error('Error saving task:', error);
      Alert.alert('Error', 'Failed to save task completion.');
    } finally {
      setSaving(false);
    }
  };

  const submitChecklist = async () => {
    if (completionRate < 100) {
      Alert.alert(
        'Incomplete Checklist',
        'Not all required tasks are completed. Submit anyway?',
        [
          {text: 'Cancel', style: 'cancel'},
          {text: 'Submit', onPress: finalizeSubmission},
        ],
      );
    } else {
      finalizeSubmission();
    }
  };

  const finalizeSubmission = async () => {
    setSaving(true);
    try {
      await supabase
        .from('assignments')
        .update({
          sop_completed: true,
          sop_completed_at: new Date().toISOString(),
          sop_completion_rate: completionRate,
          payment_eligible: completionRate === 100,
        })
        .eq('id', assignmentId);

      Alert.alert(
        'Checklist Submitted',
        completionRate === 100
          ? 'All tasks completed! You are eligible for full payment.'
          : `Checklist submitted with ${completionRate}% completion. Payment may be affected.`
      );
    } catch (error) {
      logger.error('Error submitting checklist:', error);
      Alert.alert('Error', 'Failed to submit checklist.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading SOP Checklist...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>
          {shiftRole === 'opener' ? '🌅 Opener' : '🌙 Closer'} Checklist
        </Text>
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View
              style={[styles.progressFill, {width: `${completionRate}%`}]}
            />
          </View>
          <Text style={styles.progressText}>{completionRate}% Complete</Text>
        </View>
      </View>

      {Object.entries(
        checklist.reduce((acc, task) => {
          if (!acc[task.category]) {
            acc[task.category] = [];
          }
          acc[task.category].push(task);
          return acc;
        }, {}),
      ).map(([category, tasks]) => (
        <View key={category} style={styles.categorySection}>
          <Text style={styles.categoryTitle}>{category}</Text>
          {tasks.map(task => (
            <TouchableOpacity
              key={task.id}
              style={styles.taskItem}
              onPress={() => toggleTask(task.id)}
              disabled={saving}>
              <View style={styles.taskContent}>
                <Ionicons
                  name={task.completed ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={task.completed ? colors.success : colors.textSecondary}
                />
                <View style={styles.taskDetails}>
                  <Text
                    style={[
                      styles.taskText,
                      task.completed && styles.taskTextCompleted,
                    ]}>
                    {task.task}
                  </Text>
                  {task.required && (
                    <Text style={styles.requiredBadge}>Required</Text>
                  )}
                  {task.verificationRequired === 'photo' && (
                    <View style={styles.photoRequirement}>
                      <Ionicons
                        name="camera"
                        size={16}
                        color={colors.primary}
                      />
                      <Text style={styles.photoText}>Photo required</Text>
                    </View>
                  )}
                </View>
              </View>
              {task.completed && task.completedAt && (
                <Text style={styles.completedTime}>
                  {new Date(task.completedAt).toLocaleTimeString()}
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      ))}

      <TouchableOpacity
        style={[
          styles.submitButton,
          {
            backgroundColor:
              completionRate === 100 ? colors.success : colors.primary,
          },
        ]}
        onPress={submitChecklist}
        disabled={saving}>
        <Text style={styles.submitButtonText}>
          {saving ? 'Submitting...' : 'Submit Checklist'}
        </Text>
      </TouchableOpacity>

      <View style={styles.disclaimer}>
        <Ionicons
          name="information-circle"
          size={20}
          color={colors.textSecondary}
        />
        <Text style={styles.disclaimerText}>
          Completing all required tasks is necessary for full payment
          eligibility.
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: colors.text,
    fontSize: 16,
  },
  header: {
    backgroundColor: colors.surface,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 12,
  },
  progressContainer: {
    marginTop: 8,
  },
  progressBar: {
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  progressText: {
    marginTop: 4,
    fontSize: 14,
    color: colors.textSecondary,
  },
  categorySection: {
    marginTop: 16,
    paddingHorizontal: 16,
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  taskItem: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  taskContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  taskDetails: {
    flex: 1,
    marginLeft: 12,
  },
  taskText: {
    fontSize: 14,
    color: colors.text,
    lineHeight: 20,
  },
  taskTextCompleted: {
    textDecorationLine: 'line-through',
    color: colors.textSecondary,
  },
  requiredBadge: {
    marginTop: 4,
    fontSize: 12,
    color: colors.error,
    fontWeight: '600',
  },
  photoRequirement: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  photoText: {
    marginLeft: 4,
    fontSize: 12,
    color: colors.primary,
  },
  completedTime: {
    marginTop: 4,
    fontSize: 12,
    color: colors.textSecondary,
  },
  submitButton: {
    margin: 16,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 16,
    padding: 12,
    backgroundColor: colors.surface,
    borderRadius: 8,
  },
  disclaimerText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
});

export default SOPChecklist;
