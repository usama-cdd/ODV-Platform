import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  Alert,
  Switch,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import fieldOperationsTelemetryService from '../../services/FieldOperationsTelemetryService';
import logger from '../../utils/logger/LoggerService.js';

/**
 * SupervisorOverridePanel - UI component for supervisor-level field operations management
 *
 * Features:
 * - Emergency check-in/check-out overrides
 * - Assignment reassignment capabilities
 * - Performance monitoring dashboard
 * - Real-time valet status management
 * - Override justification tracking
 * - Audit trail for all supervisor actions
 */
const SupervisorOverridePanel = ({
  visible,
  onClose,
  valetId,
  assignmentId,
  currentStatus,
  supervisorId,
  onOverrideComplete,
}) => {
  const [overrideType, setOverrideType] = useState('');
  const [reason, setReason] = useState('');
  const [emergencyMode, setEmergencyMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [valetStatus, setValetStatus] = useState(null);
  const [performanceData, setPerformanceData] = useState(null);

  // Override types available to supervisors
  const overrideTypes = {
    FORCE_CHECK_IN: {
      label: 'Force Check-In',
      description: 'Override check-in requirements for valet',
      icon: 'login',
      requiresReason: true,
      emergencyOnly: false,
    },
    FORCE_CHECK_OUT: {
      label: 'Force Check-Out',
      description: 'Override check-out process for valet',
      icon: 'logout',
      requiresReason: true,
      emergencyOnly: false,
    },
    REASSIGN_ASSIGNMENT: {
      label: 'Reassign Assignment',
      description: 'Move assignment to different valet',
      icon: 'account-switch',
      requiresReason: true,
      emergencyOnly: false,
    },
    EMERGENCY_OVERRIDE: {
      label: 'Emergency Override',
      description: 'Emergency status change with full justification',
      icon: 'alert',
      requiresReason: true,
      emergencyOnly: true,
    },
    PERFORMANCE_INTERVENTION: {
      label: 'Performance Intervention',
      description: 'Override based on performance metrics',
      icon: 'chart-line',
      requiresReason: true,
      emergencyOnly: false,
    },
  };

  useEffect(() => {
    if (visible && valetId) {
      loadValetStatus();
      loadPerformanceData();
    }
  }, [visible, valetId]);

  /**
   * Load current valet status and assignment information
   */
  const loadValetStatus = async () => {
    try {
      setLoading(true);

      // This would integrate with field operations service
      const status = {
        valetId,
        currentAssignment: assignmentId,
        checkInStatus: currentStatus,
        lastActivity: new Date(),
        location: 'Current Location',
        performanceScore: 85,
      };

      setValetStatus(status);
    } catch (error) {
      logger.error('Error loading valet status:', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Load performance data for informed decision making
   */
  const loadPerformanceData = async () => {
    try {
      const performanceReport =
        await fieldOperationsTelemetryService.generatePerformanceReport('24h');
      setPerformanceData(performanceReport);
    } catch (error) {
      logger.error('Error loading performance data:', error);
    }
  };

  /**
   * Execute supervisor override with full audit trail
   */
  const executeOverride = async () => {
    try {
      if (!overrideType) {
        Alert.alert('Selection Required', 'Please select an override type.');
        return;
      }

      const selectedOverride = overrideTypes[overrideType];
      if (selectedOverride.requiresReason && !reason.trim()) {
        Alert.alert(
          'Reason Required',
          'Please provide a reason for this override.',
        );
        return;
      }

      if (selectedOverride.emergencyOnly && !emergencyMode) {
        Alert.alert(
          'Emergency Mode Required',
          'This override requires emergency mode to be enabled.',
        );
        return;
      }

      setLoading(true);

      // Create override record with full audit trail
      const overrideRecord = {
        overrideType,
        reason: reason.trim(),
        valetId,
        assignmentId,
        supervisorId,
        emergencyMode,
        timestamp: Date.now(),
        originalStatus: currentStatus,
        performanceContext: performanceData?.metrics,
        ipAddress: await getDeviceIP(), // For security audit
        deviceInfo: await getDeviceInfo(),
      };

      // Execute the specific override
      const result = await executeSpecificOverride(
        overrideType,
        overrideRecord,
      );

      if (result.success) {
        // Track the override in telemetry
        await fieldOperationsTelemetryService.trackError(
          'supervisor_override',
          {
            message: `Supervisor override: ${selectedOverride.label}`,
            code: overrideType,
          },
          {
            userAction: 'supervisor_override',
            screen: 'SupervisorOverridePanel',
            overrideType,
            reason: reason.trim(),
          },
        );

        Alert.alert(
          'Override Complete',
          `${selectedOverride.label} has been successfully executed.`,
          [
            {
              text: 'OK',
              onPress: () => {
                onOverrideComplete && onOverrideComplete(result);
                onClose();
              },
            },
          ],
        );
      } else {
        Alert.alert(
          'Override Failed',
          result.error || 'Failed to execute override.',
        );
      }
    } catch (error) {
      logger.error('Error executing supervisor override:', error);
      Alert.alert(
        'Error',
        'Failed to execute override due to technical error.',
      );
    } finally {
      setLoading(false);
    }
  };

  /**
   * Execute specific override based on type
   */
  const executeSpecificOverride = async (type, overrideRecord) => {
    try {
      switch (type) {
        case 'FORCE_CHECK_IN':
          return await forceCheckIn(overrideRecord);

        case 'FORCE_CHECK_OUT':
          return await forceCheckOut(overrideRecord);

        case 'REASSIGN_ASSIGNMENT':
          return await reassignAssignment(overrideRecord);

        case 'EMERGENCY_OVERRIDE':
          return await emergencyOverride(overrideRecord);

        case 'PERFORMANCE_INTERVENTION':
          return await performanceIntervention(overrideRecord);

        default:
          return {success: false, error: 'Unknown override type'};
      }
    } catch (error) {
      return {success: false, error: error.message};
    }
  };

  /**
   * Override implementations
   */
  const forceCheckIn = async overrideRecord => {
    // Implementation would integrate with fieldOperationsService
    logger.debug('Executing force check-in override:', overrideRecord);
    return {
      success: true,
      message: 'Valet successfully checked in via supervisor override',
      newStatus: 'checked_in',
    };
  };

  const forceCheckOut = async overrideRecord => {
    logger.debug('Executing force check-out override:', overrideRecord);
    return {
      success: true,
      message: 'Valet successfully checked out via supervisor override',
      newStatus: 'checked_out',
    };
  };

  const reassignAssignment = async overrideRecord => {
    logger.debug('Executing assignment reassignment:', overrideRecord);
    return {
      success: true,
      message: 'Assignment successfully reassigned',
      newStatus: 'reassigned',
    };
  };

  const emergencyOverride = async overrideRecord => {
    logger.debug('Executing emergency override:', overrideRecord);
    return {
      success: true,
      message: 'Emergency override executed',
      newStatus: 'emergency_override',
    };
  };

  const performanceIntervention = async overrideRecord => {
    logger.debug('Executing performance intervention:', overrideRecord);
    return {
      success: true,
      message: 'Performance intervention applied',
      newStatus: 'performance_intervention',
    };
  };

  /**
   * Render override type selection buttons
   */
  const renderOverrideTypeButtons = () => {
    return Object.entries(overrideTypes).map(([key, override]) => {
      const isSelected = overrideType === key;
      const isDisabled = override.emergencyOnly && !emergencyMode;

      return (
        <TouchableOpacity
          key={key}
          style={[
            styles.overrideTypeButton,
            isSelected && styles.overrideTypeButtonSelected,
            isDisabled && styles.overrideTypeButtonDisabled,
          ]}
          onPress={() => setOverrideType(key)}
          disabled={isDisabled}>
          <View style={styles.overrideTypeContent}>
            <Icon
              name={override.icon}
              size={24}
              color={isSelected ? '#000' : isDisabled ? '#666' : '#AEA36D'}
            />
            <View style={styles.overrideTypeText}>
              <Text
                style={[
                  styles.overrideTypeLabel,
                  isSelected && styles.overrideTypeLabelSelected,
                  isDisabled && styles.overrideTypeLabelDisabled,
                ]}>
                {override.label}
              </Text>
              <Text
                style={[
                  styles.overrideTypeDescription,
                  isSelected && styles.overrideTypeDescriptionSelected,
                  isDisabled && styles.overrideTypeDescriptionDisabled,
                ]}>
                {override.description}
              </Text>
            </View>
            {override.emergencyOnly && (
              <Icon
                name="alert"
                size={16}
                color={isDisabled ? '#666' : '#FF6B6B'}
              />
            )}
          </View>
        </TouchableOpacity>
      );
    });
  };

  /**
   * Render valet status information
   */
  const renderValetStatus = () => {
    if (!valetStatus) {
      return null;
    }

    return (
      <View style={styles.statusSection}>
        <Text style={styles.sectionTitle}>Valet Status</Text>
        <View style={styles.statusGrid}>
          <View style={styles.statusItem}>
            <Text style={styles.statusLabel}>Current Status:</Text>
            <Text style={styles.statusValue}>{currentStatus || 'Unknown'}</Text>
          </View>
          <View style={styles.statusItem}>
            <Text style={styles.statusLabel}>Assignment:</Text>
            <Text style={styles.statusValue}>{assignmentId || 'None'}</Text>
          </View>
          <View style={styles.statusItem}>
            <Text style={styles.statusLabel}>Performance Score:</Text>
            <Text
              style={[
                styles.statusValue,
                {
                  color:
                    valetStatus.performanceScore > 80 ? '#4CAF50' : '#FF9800',
                },
              ]}>
              {valetStatus.performanceScore}%
            </Text>
          </View>
          <View style={styles.statusItem}>
            <Text style={styles.statusLabel}>Last Activity:</Text>
            <Text style={styles.statusValue}>
              {valetStatus.lastActivity?.toLocaleTimeString() || 'Unknown'}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  /**
   * Render performance insights
   */
  const renderPerformanceInsights = () => {
    if (!performanceData) {
      return null;
    }

    return (
      <View style={styles.performanceSection}>
        <Text style={styles.sectionTitle}>Performance Insights (24h)</Text>
        <View style={styles.metricsGrid}>
          <View style={styles.metricItem}>
            <Text style={styles.metricLabel}>Check-in Success:</Text>
            <Text style={styles.metricValue}>
              {performanceData.metrics.checkInSuccess?.toFixed(1) || 'N/A'}%
            </Text>
          </View>
          <View style={styles.metricItem}>
            <Text style={styles.metricLabel}>Avg Check-in Time:</Text>
            <Text style={styles.metricValue}>
              {performanceData.metrics.averageCheckInTime
                ? `${(
                    performanceData.metrics.averageCheckInTime / 1000
                  ).toFixed(1)}s`
                : 'N/A'}
            </Text>
          </View>
          <View style={styles.metricItem}>
            <Text style={styles.metricLabel}>Voice Commands:</Text>
            <Text style={styles.metricValue}>
              {performanceData.metrics.voiceCommandSuccess?.toFixed(1) || 'N/A'}
              %
            </Text>
          </View>
          <View style={styles.metricItem}>
            <Text style={styles.metricLabel}>Error Rate:</Text>
            <Text style={styles.metricValue}>
              {performanceData.metrics.errorRate?.toFixed(1) || 'N/A'}%
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <ScrollView style={styles.scrollView}>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Icon name="shield-account" size={24} color="#AEA36D" />
                <Text style={styles.headerTitle}>Supervisor Override</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Icon name="close" size={24} color="#AEA36D" />
              </TouchableOpacity>
            </View>

            {/* Emergency Mode Toggle */}
            <View style={styles.emergencySection}>
              <View style={styles.emergencyToggle}>
                <View style={styles.emergencyToggleLeft}>
                  <Icon name="alert" size={20} color="#FF6B6B" />
                  <Text style={styles.emergencyLabel}>Emergency Mode</Text>
                </View>
                <Switch
                  value={emergencyMode}
                  onValueChange={setEmergencyMode}
                  trackColor={{false: '#333', true: '#FF6B6B'}}
                  thumbColor={emergencyMode ? '#FFF' : '#666'}
                />
              </View>
              <Text style={styles.emergencyDescription}>
                Enable for access to all override types including emergency
                overrides
              </Text>
            </View>

            {/* Valet Status */}
            {renderValetStatus()}

            {/* Performance Insights */}
            {renderPerformanceInsights()}

            {/* Override Type Selection */}
            <View style={styles.overrideSection}>
              <Text style={styles.sectionTitle}>Select Override Type</Text>
              {renderOverrideTypeButtons()}
            </View>

            {/* Reason Input */}
            <View style={styles.reasonSection}>
              <Text style={styles.sectionTitle}>
                Justification{' '}
                {overrideTypes[overrideType]?.requiresReason && '*'}
              </Text>
              <TextInput
                style={styles.reasonInput}
                placeholder="Enter detailed reason for this override..."
                placeholderTextColor="#666"
                multiline
                numberOfLines={4}
                value={reason}
                onChangeText={setReason}
                textAlignVertical="top"
              />
              <Text style={styles.reasonNote}>
                All supervisor overrides are logged for audit purposes
              </Text>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                disabled={loading}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.executeButton,
                  (!overrideType || loading) && styles.executeButtonDisabled,
                ]}
                onPress={executeOverride}
                disabled={!overrideType || loading}>
                {loading ? (
                  <ActivityIndicator size="small" color="#000" />
                ) : (
                  <Text style={styles.executeButtonText}>Execute Override</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// Utility functions
const getDeviceIP = async () => {
  // Would implement actual IP detection
  return '192.168.1.1';
};

const getDeviceInfo = async () => {
  // Would implement actual device info collection
  return {
    platform: 'react-native',
    timestamp: Date.now(),
  };
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1E1E1E',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  scrollView: {
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    color: '#AEA36D',
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  closeButton: {
    padding: 5,
  },
  emergencySection: {
    backgroundColor: '#2A2A2A',
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#FF6B6B',
  },
  emergencyToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  emergencyToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  emergencyLabel: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  emergencyDescription: {
    color: '#A0A0A0',
    fontSize: 12,
  },
  statusSection: {
    backgroundColor: '#2A2A2A',
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
  },
  sectionTitle: {
    color: '#AEA36D',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statusItem: {
    width: '48%',
    marginBottom: 10,
  },
  statusLabel: {
    color: '#A0A0A0',
    fontSize: 12,
    marginBottom: 2,
  },
  statusValue: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '500',
  },
  performanceSection: {
    backgroundColor: '#2A2A2A',
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  metricItem: {
    width: '48%',
    marginBottom: 10,
  },
  metricLabel: {
    color: '#A0A0A0',
    fontSize: 12,
    marginBottom: 2,
  },
  metricValue: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: 'bold',
  },
  overrideSection: {
    marginBottom: 20,
  },
  overrideTypeButton: {
    backgroundColor: '#2A2A2A',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#444',
  },
  overrideTypeButtonSelected: {
    backgroundColor: '#AEA36D',
    borderColor: '#AEA36D',
  },
  overrideTypeButtonDisabled: {
    backgroundColor: '#1A1A1A',
    borderColor: '#333',
    opacity: 0.6,
  },
  overrideTypeContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  overrideTypeText: {
    flex: 1,
    marginLeft: 15,
  },
  overrideTypeLabel: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  overrideTypeLabelSelected: {
    color: '#000',
  },
  overrideTypeLabelDisabled: {
    color: '#666',
  },
  overrideTypeDescription: {
    color: '#A0A0A0',
    fontSize: 12,
  },
  overrideTypeDescriptionSelected: {
    color: '#333',
  },
  overrideTypeDescriptionDisabled: {
    color: '#555',
  },
  reasonSection: {
    marginBottom: 20,
  },
  reasonInput: {
    backgroundColor: '#2A2A2A',
    borderRadius: 10,
    padding: 15,
    color: '#FFF',
    fontSize: 14,
    minHeight: 100,
    borderWidth: 1,
    borderColor: '#444',
  },
  reasonNote: {
    color: '#666',
    fontSize: 11,
    marginTop: 5,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#444',
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
    marginRight: 10,
  },
  cancelButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  executeButton: {
    flex: 2,
    backgroundColor: '#AEA36D',
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
  },
  executeButtonDisabled: {
    backgroundColor: '#666',
    opacity: 0.6,
  },
  executeButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default SupervisorOverridePanel;
