/**
 * Assignment Flow Demo Component
 * 
 * Demonstrates the complete assignment flow from creation to calendar integration
 * Shows real-time updates and notifications
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';
import { formatValetPay, calculateEstimatedValetPay } from '../../utils/valetPayCalculations';

const AssignmentFlowDemo = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [demoAssignment, setDemoAssignment] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [calendarEvent, setCalendarEvent] = useState(null);

  const steps = [
    { id: 0, title: 'Create Assignment', description: 'Assignment created in ODV-Truest' },
    { id: 1, title: 'Real-time Sync', description: 'Assignment synced to GSeat-Pro' },
    { id: 2, title: 'Push Notification', description: 'Valet receives notification' },
    { id: 3, title: 'Accept Assignment', description: 'Valet accepts the assignment' },
    { id: 4, title: 'Calendar Integration', description: 'Event added to calendar' },
    { id: 5, title: 'Complete Flow', description: 'End-to-end flow completed' },
  ];

  useEffect(() => {
    // Subscribe to real-time assignment updates
    const subscription = supabase
      .channel('assignment-demo')
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'assignments',
          filter: `notes=eq.DEMO_ASSIGNMENT_${Date.now()}`
        }, 
        (payload) => {
          logger.debug('Real-time assignment update:', payload);
          if (payload.new) {
            setDemoAssignment(payload.new);
            if (payload.new.status === 'published' && currentStep === 0) {
              setCurrentStep(1);
            } else if (payload.new.status === 'accepted' && currentStep === 3) {
              setCurrentStep(4);
            }
          }
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [currentStep]);

  const createDemoAssignment = async () => {
    setIsLoading(true);
    try {
      const demoId = Date.now();
      const assignmentData = {
        client_name: 'Demo Restaurant',
        date: new Date().toISOString().split('T')[0],
        start_time: '19:00',
        end_time: '23:00',
        location_id: 'demo-location',
        service_type: 'valet_parking',
        estimated_vehicles: 15,
        hourly_rate: 25.00,
        status: 'published',
        notes: `DEMO_ASSIGNMENT_${demoId}`,
        created_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('assignments')
        .insert(assignmentData)
        .select()
        .single();

      if (error) throw error;

      setDemoAssignment(data);
      setCurrentStep(1);
      
      // Simulate notification
      setTimeout(() => {
        // Calculate valet pay for notification (not client charge)
        const product = { valet_rate: data.hourly_rate * 0.8 }; // Valet gets 80% of hourly rate
        const valetPayEstimate = calculateEstimatedValetPay(data, product);

        setNotifications(prev => [...prev, {
          id: Date.now(),
          title: '🚗 New Assignment Available',
          body: `${data.client_name} • ${data.date} • $${Math.round(valetPayEstimate.totalEstimated)} estimated`,
          timestamp: new Date().toISOString()
        }]);
        setCurrentStep(2);
      }, 1000);

    } catch (error) {
      Alert.alert('Error', `Failed to create demo assignment: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const acceptDemoAssignment = async () => {
    if (!demoAssignment) return;

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('assignments')
        .update({
          status: 'accepted',
          valet_id: 'demo-valet-id',
          accepted_at: new Date().toISOString()
        })
        .eq('id', demoAssignment.id)
        .select()
        .single();

      if (error) throw error;

      setDemoAssignment(data);
      setCurrentStep(4);

      // Simulate calendar integration
      setTimeout(() => {
        setCalendarEvent({
          id: `cal_${Date.now()}`,
          title: `Valet Assignment - ${data.client_name}`,
          start: `${data.date}T${data.start_time}:00`,
          end: `${data.date}T${data.end_time}:00`,
          location: data.client_name,
          created: new Date().toISOString()
        });
        setCurrentStep(5);
      }, 2000);

    } catch (error) {
      Alert.alert('Error', `Failed to accept assignment: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const resetDemo = () => {
    setCurrentStep(0);
    setDemoAssignment(null);
    setNotifications([]);
    setCalendarEvent(null);
  };

  const getStepStatus = (stepId) => {
    if (stepId < currentStep) return 'completed';
    if (stepId === currentStep) return 'active';
    return 'pending';
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🔄 Assignment Flow Demo</Text>
        <Text style={styles.subtitle}>
          Test the complete assignment lifecycle from creation to calendar integration
        </Text>
      </View>

      {/* Progress Steps */}
      <View style={styles.stepsContainer}>
        {steps.map((step) => {
          const status = getStepStatus(step.id);
          return (
            <View key={step.id} style={styles.stepItem}>
              <View style={[styles.stepIndicator, styles[`step_${status}`]]}>
                <Text style={styles.stepNumber}>
                  {status === 'completed' ? '✓' : step.id + 1}
                </Text>
              </View>
              <View style={styles.stepContent}>
                <Text style={[styles.stepTitle, styles[`title_${status}`]]}>
                  {step.title}
                </Text>
                <Text style={styles.stepDescription}>{step.description}</Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Demo Controls */}
      <View style={styles.controlsContainer}>
        {currentStep === 0 && (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={createDemoAssignment}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#000" />
            ) : (
              <Text style={styles.buttonText}>🚀 Start Demo</Text>
            )}
          </TouchableOpacity>
        )}

        {currentStep === 2 && (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => setCurrentStep(3)}
          >
            <Text style={styles.buttonText}>📱 View Notification</Text>
          </TouchableOpacity>
        )}

        {currentStep === 3 && (
          <TouchableOpacity
            style={styles.acceptButton}
            onPress={acceptDemoAssignment}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.acceptButtonText}>✅ Accept Assignment</Text>
            )}
          </TouchableOpacity>
        )}

        {currentStep === 5 && (
          <TouchableOpacity style={styles.resetButton} onPress={resetDemo}>
            <Text style={styles.resetButtonText}>🔄 Reset Demo</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Demo Data Display */}
      {demoAssignment && (
        <View style={styles.dataContainer}>
          <Text style={styles.dataTitle}>📋 Assignment Data</Text>
          <View style={styles.dataItem}>
            <Text style={styles.dataLabel}>Client:</Text>
            <Text style={styles.dataValue}>{demoAssignment.client_name}</Text>
          </View>
          <View style={styles.dataItem}>
            <Text style={styles.dataLabel}>Date:</Text>
            <Text style={styles.dataValue}>{demoAssignment.date}</Text>
          </View>
          <View style={styles.dataItem}>
            <Text style={styles.dataLabel}>Time:</Text>
            <Text style={styles.dataValue}>
              {demoAssignment.start_time} - {demoAssignment.end_time}
            </Text>
          </View>
          <View style={styles.dataItem}>
            <Text style={styles.dataLabel}>Status:</Text>
            <Text style={[styles.dataValue, styles.statusValue]}>
              {demoAssignment.status}
            </Text>
          </View>
        </View>
      )}

      {/* Notifications */}
      {notifications.length > 0 && (
        <View style={styles.notificationsContainer}>
          <Text style={styles.dataTitle}>📱 Notifications</Text>
          {notifications.map((notification) => (
            <View key={notification.id} style={styles.notificationItem}>
              <Text style={styles.notificationTitle}>{notification.title}</Text>
              <Text style={styles.notificationBody}>{notification.body}</Text>
              <Text style={styles.notificationTime}>
                {new Date(notification.timestamp).toLocaleTimeString()}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Calendar Event */}
      {calendarEvent && (
        <View style={styles.calendarContainer}>
          <Text style={styles.dataTitle}>📅 Calendar Event</Text>
          <View style={styles.calendarEvent}>
            <Text style={styles.calendarTitle}>{calendarEvent.title}</Text>
            <Text style={styles.calendarTime}>
              {new Date(calendarEvent.start).toLocaleString()} - 
              {new Date(calendarEvent.end).toLocaleTimeString()}
            </Text>
            <Text style={styles.calendarLocation}>{calendarEvent.location}</Text>
            <Text style={styles.calendarStatus}>✅ Successfully added to calendar</Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  header: {
    padding: 20,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#CCCCCC',
    textAlign: 'center',
    lineHeight: 22,
  },
  stepsContainer: {
    padding: 20,
  },
  stepItem: {
    flexDirection: 'row',
    marginBottom: 20,
    alignItems: 'flex-start',
  },
  stepIndicator: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
  },
  step_pending: {
    backgroundColor: '#2A2A2A',
  },
  step_active: {
    backgroundColor: '#AEA36D',
  },
  step_completed: {
    backgroundColor: '#4CAF50',
  },
  stepNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
  },
  stepContent: {
    flex: 1,
    paddingTop: 5,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  title_pending: {
    color: '#666',
  },
  title_active: {
    color: '#AEA36D',
  },
  title_completed: {
    color: '#4CAF50',
  },
  stepDescription: {
    fontSize: 14,
    color: '#999',
  },
  controlsContainer: {
    padding: 20,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#AEA36D',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 8,
    minWidth: 200,
    alignItems: 'center',
  },
  acceptButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 8,
    minWidth: 200,
    alignItems: 'center',
  },
  resetButton: {
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 8,
    minWidth: 200,
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
  },
  acceptButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  resetButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#AEA36D',
  },
  dataContainer: {
    margin: 20,
    backgroundColor: '#2A2A2A',
    padding: 15,
    borderRadius: 8,
  },
  dataTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 15,
  },
  dataItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  dataLabel: {
    fontSize: 14,
    color: '#999',
  },
  dataValue: {
    fontSize: 14,
    color: '#CCCCCC',
    fontWeight: '500',
  },
  statusValue: {
    color: '#4CAF50',
    textTransform: 'uppercase',
  },
  notificationsContainer: {
    margin: 20,
    backgroundColor: '#2A2A2A',
    padding: 15,
    borderRadius: 8,
  },
  notificationItem: {
    backgroundColor: '#1A1A1A',
    padding: 12,
    borderRadius: 6,
    marginBottom: 8,
  },
  notificationTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 4,
  },
  notificationBody: {
    fontSize: 13,
    color: '#CCCCCC',
    marginBottom: 4,
  },
  notificationTime: {
    fontSize: 12,
    color: '#999',
  },
  calendarContainer: {
    margin: 20,
    backgroundColor: '#2A2A2A',
    padding: 15,
    borderRadius: 8,
  },
  calendarEvent: {
    backgroundColor: '#1A1A1A',
    padding: 12,
    borderRadius: 6,
  },
  calendarTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 6,
  },
  calendarTime: {
    fontSize: 14,
    color: '#CCCCCC',
    marginBottom: 4,
  },
  calendarLocation: {
    fontSize: 14,
    color: '#999',
    marginBottom: 8,
  },
  calendarStatus: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '500',
  },
});

export default AssignmentFlowDemo;
