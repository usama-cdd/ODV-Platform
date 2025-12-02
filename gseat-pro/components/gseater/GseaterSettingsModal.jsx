/**
 * GseaterSettingsModal - GSEATer-specific settings modal
 * Provides sound effects configuration and other GSEATer preferences
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
// import Slider from '@react-native-community/slider'; // Removed for build compatibility
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import { useGameSounds } from '../../hooks/useGameSounds';
import GameSoundService from '../../services/GameSoundService';
import logger from '../../utils/logger/LoggerService.js';
import { supabase } from '../../utils/supabase';
import ValetProfileService from '../../services/ValetProfileService';

const GseaterSettingsModal = ({ visible, onClose, currentLocation, valetId }) => {
  // DEBUG: Log props whenever modal opens
  React.useEffect(() => {
    if (visible) {
      console.log('🔍 GSEATER SETTINGS MODAL OPENED:', {
        valetId,
        hasValetId: !!valetId,
        currentLocationId: currentLocation?.id,
        currentLocationName: currentLocation?.location_name,
        hasLocation: !!currentLocation
      });
    }
  }, [visible, valetId, currentLocation]);

  // Sound Effects Settings
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundVolume, setSoundVolume] = useState(0.7);
  const { playSuccessSound, getSoundSettings } = useGameSounds();

  // Check-out state
  const [checkingOut, setCheckingOut] = useState(false);
  const [assignmentStatus, setAssignmentStatus] = useState(null);
  const [shiftStats, setShiftStats] = useState({
    duration: null,
    ticketsHandled: 0,
    tipsReceived: 0,
    startTime: null,
  });

  useEffect(() => {
    if (visible) {
      loadSoundSettings();
      loadAssignmentStatus();
    }
  }, [visible]);

  // Sound Settings Functions
  const loadSoundSettings = async () => {
    try {
      const settings = getSoundSettings();
      setSoundEnabled(settings.isEnabled);
      setSoundVolume(settings.volume);
      logger.debug('🔊 Loaded GSEATer sound settings:', settings);
    } catch (error) {
      logger.error('Error loading sound settings:', error);
    }
  };

  const toggleSoundEffects = async (enabled) => {
    try {
      setSoundEnabled(enabled);
      await GameSoundService.setEnabled(enabled);
      
      if (enabled) {
        // Play a test sound when enabling
        setTimeout(() => {
          playSuccessSound();
        }, 300);
      }
      
      logger.debug(`🔊 GSEATer sound effects ${enabled ? 'enabled' : 'disabled'}`);
    } catch (error) {
      logger.error('Error toggling sound effects:', error);
      Alert.alert('Error', 'Failed to update sound settings');
    }
  };

  const updateSoundVolume = async (volume) => {
    try {
      setSoundVolume(volume);
      await GameSoundService.setVolume(volume);
      
      // Play a test sound at the new volume
      setTimeout(() => {
        playSuccessSound();
      }, 100);
      
      logger.debug(`🔊 GSEATer sound volume set to ${volume}`);
    } catch (error) {
      logger.error('Error updating sound volume:', error);
    }
  };

  // Load assignment status and shift stats
  const loadAssignmentStatus = async () => {
    if (!valetId) return;

    try {
      logger.debug('📊 Loading assignment status for check-out...', { valetId, currentLocationId: currentLocation?.id });

      // Find active assignment for this valet
      // FIXED: Don't filter by location - valet might be checking out from anywhere
      // Only check for active status and actual check-in
      const { data: assignments, error: assignmentError } = await supabase
        .from('assignments')
        .select('*')
        .eq('valet_id', valetId)
        .in('status', ['in_progress', 'approved'])  // ✅ Only active/working shifts
        .not('check_in_time', 'is', null)  // ✅ MUST have actually checked in
        .is('check_out_time', null)  // ✅ Must NOT have checked out yet
        .order('check_in_time', { ascending: false })  // ✅ Latest check-in first
        .limit(1);

      if (assignmentError) throw assignmentError;

      console.log('🔍 QUERY FILTERS:', {
        valetId,
        statuses: ['in_progress', 'approved'],
        requireCheckIn: 'check_in_time NOT NULL',
        requireNotCheckedOut: 'check_out_time IS NULL'
      });
      console.log('========= ASSIGNMENTS FOUND:', assignments);
      if (assignments && assignments.length > 0) {
        const assignment = assignments[0];
        setAssignmentStatus(assignment);

        // Calculate shift duration with validation
        const startTimeValue = assignment.actual_start_time || assignment.start_time;

        console.log('📅 START TIME DEBUG:', {
          actual_start_time: assignment.actual_start_time,
          start_time: assignment.start_time,
          using: startTimeValue,
          date: assignment.date,
          shift_date: assignment.shift_date,
        });

        if (!startTimeValue) {
          logger.warn('⚠️ No start time found for assignment:', assignment.id);
          setShiftStats({
            duration: 'N/A',
            ticketsHandled: 0,
            tipsReceived: 0,
            startTime: null,
          });
          return;
        }

        // Try to construct proper timestamp if we have date and time
        let startTime;

        if (startTimeValue.includes('T') || startTimeValue.includes('Z')) {
          // Full timestamp (like "2025-11-01T14:30:00Z")
          startTime = new Date(startTimeValue);
        } else if (assignment.date && startTimeValue.includes(':')) {
          // Time only (like "14:30:00") - combine with date
          const dateStr = assignment.date || assignment.shift_date;
          startTime = new Date(`${dateStr}T${startTimeValue}`);
          logger.debug('🔄 Combined date and time:', `${dateStr}T${startTimeValue}`);
        } else {
          // Try as-is
          startTime = new Date(startTimeValue);
        }

        console.log('📅 PARSED START TIME:', startTime, 'isValid:', !isNaN(startTime.getTime()));

        // Validate the date is valid
        if (isNaN(startTime.getTime())) {
          logger.error('❌ Invalid start time. Raw value:', startTimeValue, 'Type:', typeof startTimeValue);
          setShiftStats({
            duration: 'Invalid',
            ticketsHandled: 0,
            tipsReceived: 0,
            startTime: null,
          });
          return;
        }

        const now = new Date();
        const durationMs = now - startTime;
        const hours = Math.floor(durationMs / (1000 * 60 * 60));
        const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
        const durationString = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

        // Get tickets handled today - use assignment location if current location not available
        const locationId = assignment.location_id || currentLocation?.id;
        let tickets = [];
        let ticketsError = null;
        
        if (locationId) {
          const result = await supabase
            .from('tickets')
            .select('tip_amount')
            .eq('location_id', locationId)
            .or(`greeted_by.eq.${valetId},parked_by.eq.${valetId},retrieving_by.eq.${valetId},delivered_by.eq.${valetId}`)
            .gte('created_at', startTime.toISOString());
          
          tickets = result.data || [];
          ticketsError = result.error;
        }

        const tipsTotal = tickets.reduce((sum, t) => sum + (parseFloat(t.tip_amount) || 0), 0);
        
        setShiftStats({
          duration: durationString,
          ticketsHandled: tickets.length,
          tipsReceived: tipsTotal,
          startTime: startTime,
        });

        logger.debug('✅ Assignment status loaded:', {
          assignmentId: assignment.id,
          duration: durationString,
          tickets: tickets?.length || 0,
        });
      } else {
        setAssignmentStatus(null);
        logger.warn('⚠️ No active assignment found for check-out');

        // Debug: Check if there are ANY assignments for this valet (regardless of status/location)
        const { data: allAssignments } = await supabase
          .from('assignments')
          .select('id, status, location_id, check_in_time, check_out_time')
          .eq('valet_id', valetId)
          .order('created_at', { ascending: false })
          .limit(10);

        console.log('🔍 DEBUG: All assignments for this valet (last 10):', allAssignments);
        console.log('💡 Possible reasons for no active assignment:');
        console.log('  1. Status is not "in_progress" or "approved"');
        console.log('  2. check_in_time is NULL (not actually checked in yet)');
        console.log('  3. check_out_time is NOT NULL (already checked out)');
        console.log('  4. Assignment belongs to different valet_id');
      }
    } catch (error) {
      logger.error('Error loading assignment status:', error);
    }
  };

  // Handle check-out
  const handleCheckOut = async () => {
    if (!assignmentStatus) {
      Alert.alert('Not Checked In', 'You are not currently checked in to any shift.');
      return;
    }

    // Confirm check-out
    Alert.alert(
      '👋 Check Out',
      `Are you ready to end your shift?\n\n` +
      `Duration: ${shiftStats.duration}\n` +
      `Tickets: ${shiftStats.ticketsHandled}\n` +
      `Tips: $${shiftStats.tipsReceived.toFixed(2)}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Check Out',
          onPress: async () => {
            console.log('>>>>>>',assignmentStatus.id);
            try {
              setCheckingOut(true);
              logger.info('👋 Starting check-out process...');

              const endTime = new Date().toISOString();

              // Validate start time before calculating duration
              const startTimeValue = assignmentStatus.actual_start_time || assignmentStatus.start_time;

              console.log('🔄 CHECK-OUT START TIME:', {
                actual_start_time: assignmentStatus.actual_start_time,
                start_time: assignmentStatus.start_time,
                date: assignmentStatus.date,
                using: startTimeValue,
              });

              if (!startTimeValue) {
                throw new Error('No start time found for this assignment. Cannot calculate shift duration.');
              }

              // Parse start time properly
              let startTimeDate;
              if (startTimeValue.includes('T') || startTimeValue.includes('Z')) {
                // Full timestamp
                startTimeDate = new Date(startTimeValue);
              } else if (assignmentStatus.date && startTimeValue.includes(':')) {
                // Time only - combine with date
                startTimeDate = new Date(`${assignmentStatus.date}T${startTimeValue}`);
                logger.debug('🔄 Combined date+time for checkout:', `${assignmentStatus.date}T${startTimeValue}`);
              } else {
                startTimeDate = new Date(startTimeValue);
              }

              if (isNaN(startTimeDate.getTime())) {
                throw new Error(`Invalid start time: ${startTimeValue}. Cannot calculate shift duration.`);
              }

              const durationMs = new Date(endTime) - startTimeDate;
              const actualHours = durationMs / (1000 * 60 * 60);

              // Update assignment status with correct column names
              logger.debug('🔄 Updating assignment to completed:', {
                id: assignmentStatus.id,
                status: 'completed',
                endTime,
                actualHours,
                ticketsHandled: shiftStats.ticketsHandled,
                tipsReceived: shiftStats.tipsReceived,
              });

              const { data: updatedAssignment, error: updateError } = await supabase
                .from('assignments')
                .update({
                  status: 'completed',
                  check_out_time: endTime,              // ✅ Column exists
                  hours_worked: actualHours,            // ✅ Column exists
                  agent_metadata: {                     // ✅ Correct JSONB column name
                    checkout_summary: `Checked out via GSEATer Settings. ${shiftStats.ticketsHandled} tickets handled, $${shiftStats.tipsReceived.toFixed(2)} tips received.`,
                    checkout_time: endTime,
                    tickets_handled: shiftStats.ticketsHandled,
                    tips_received: shiftStats.tipsReceived,
                    duration: shiftStats.duration,
                  },
                  updated_at: endTime,
                })
                .eq('id', assignmentStatus.id)
                .select();

              if (updateError) {
                logger.error('❌ Check-out update failed:', updateError);
                throw updateError;
              }

              logger.debug('✅ Check-out update successful:', updatedAssignment);

              logger.info('✅ Check-out successful!');

              // Save shift stats for the success message (before clearing)
              const completedShiftSummary = {
                duration: shiftStats.duration,
                ticketsHandled: shiftStats.ticketsHandled,
                tipsReceived: shiftStats.tipsReceived,
              };

              // Clear assignment status IMMEDIATELY (before alert)
              setAssignmentStatus(null);
              setShiftStats({
                duration: null,
                ticketsHandled: 0,
                tipsReceived: 0,
                startTime: null,
              });

              // Play success sound
              playSuccessSound();

              Alert.alert(
                '✅ Checked Out Successfully!',
                `Shift Duration: ${completedShiftSummary.duration}\n` +
                `Tickets Handled: ${completedShiftSummary.ticketsHandled}\n` +
                `Tips Received: $${completedShiftSummary.tipsReceived.toFixed(2)}\n\n` +
                `Great work today! 🎉`,
                [{ text: 'OK', onPress: onClose }]
              );
            } catch (error) {
              console.log('error:====>>> ', error);
              logger.error('Error during check-out:', error);
              Alert.alert('Error', `Failed to check out: ${error.message || 'Unknown error'}`);
            } finally {
              setCheckingOut(false);
            }
          }
        }
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header - Fixed */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>GSEATer Settings</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={COLORS.vegasGold} />
            </TouchableOpacity>
          </View>

          {/* Scrollable Content */}
          <ScrollView
            style={styles.scrollContent}
            contentContainerStyle={styles.scrollContentContainer}
            showsVerticalScrollIndicator={false}
          >
            {/* Sound Effects Section */}
            <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="volume-high" size={24} color={COLORS.vegasGold} />
              <Text style={styles.sectionTitle}>Sound Effects</Text>
            </View>

            {/* Enable/Disable Sound Effects */}
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingLabel}>Game Sound Effects</Text>
                <Text style={styles.settingDescription}>
                  Play satisfying sounds for vehicle operations and achievements
                </Text>
              </View>
              <Switch
                value={soundEnabled}
                onValueChange={toggleSoundEffects}
                trackColor={{false: '#767577', true: COLORS.vegasGold}}
                thumbColor={soundEnabled ? '#fff' : '#f4f3f4'}
              />
            </View>

            {/* Volume Slider */}
            {soundEnabled && (
              <View style={styles.volumeContainer}>
                <View style={styles.volumeHeader}>
                  <Ionicons name="volume-low" size={20} color="#999" />
                  <Text style={styles.volumeLabel}>Volume</Text>
                  <Ionicons name="volume-high" size={20} color="#999" />
                </View>
                
                <View style={styles.sliderContainer}>
                  <TouchableOpacity
                    onPress={() => updateSoundVolume(Math.max(0, soundVolume - 0.1))}
                    style={styles.volumeButton}>
                    <Ionicons name="remove" size={20} color={COLORS.vegasGold} />
                  </TouchableOpacity>
                  <View style={styles.volumeBar}>
                    <View style={[styles.volumeFill, {width: `${soundVolume * 100}%`}]} />
                  </View>
                  <TouchableOpacity
                    onPress={() => updateSoundVolume(Math.min(1, soundVolume + 0.1))}
                    style={styles.volumeButton}>
                    <Ionicons name="add" size={20} color={COLORS.vegasGold} />
                  </TouchableOpacity>
                  <Text style={styles.volumeValue}>
                    {Math.round(soundVolume * 100)}%
                  </Text>
                </View>
              </View>
            )}

            {/* Sound Effects Info */}
            <View style={styles.soundInfoBox}>
              <Ionicons name="information-circle" size={16} color={COLORS.vegasGold} />
              <Text style={styles.soundInfoText}>
                Includes: parking confirmations, vehicle ready alerts, delivery celebrations, XP gains, and level ups
              </Text>
            </View>
          </View>

          {/* Check-Out Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="log-out" size={24} color={COLORS.vegasGold} />
              <Text style={styles.sectionTitle}>Shift Management</Text>
            </View>

            {assignmentStatus ? (
              <View>
                {/* Shift Stats Card */}
                <View style={styles.shiftStatsCard}>
                  <View style={styles.shiftStatRow}>
                    <Ionicons name="time" size={20} color="#4ade80" />
                    <Text style={styles.shiftStatLabel}>Duration:</Text>
                    <Text style={styles.shiftStatValue}>{shiftStats.duration || 'Calculating...'}</Text>
                  </View>
                  <View style={styles.shiftStatRow}>
                    <Ionicons name="car" size={20} color="#60a5fa" />
                    <Text style={styles.shiftStatLabel}>Tickets:</Text>
                    <Text style={styles.shiftStatValue}>{shiftStats.ticketsHandled}</Text>
                  </View>
                  <View style={styles.shiftStatRow}>
                    <Ionicons name="cash" size={20} color={COLORS.vegasGold} />
                    <Text style={styles.shiftStatLabel}>Tips:</Text>
                    <Text style={styles.shiftStatValue}>${shiftStats.tipsReceived.toFixed(2)}</Text>
                  </View>
                </View>

                {/* Check-Out Button */}
                <TouchableOpacity
                  style={[styles.checkOutButton, checkingOut && styles.checkOutButtonDisabled]}
                  onPress={handleCheckOut}
                  disabled={checkingOut}>
                  {checkingOut ? (
                    <ActivityIndicator size="small" color="#000" />
                  ) : (
                    <>
                      <Ionicons name="log-out" size={20} color="#000" />
                      <Text style={styles.checkOutButtonText}>Check Out</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.notCheckedInCard}>
                <Ionicons name="information-circle" size={24} color="#9CA3AF" />
                <Text style={styles.notCheckedInText}>
                  You are not currently checked in to any shift.
                </Text>
              </View>
            )}
          </View>
          </ScrollView>

          {/* Close Button - Fixed */}
          <TouchableOpacity style={styles.doneButton} onPress={onClose}>
            <Text style={styles.doneButtonText}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1F2937',
    borderRadius: 16,
    padding: 20,
    width: '90%',
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#374151',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  closeButton: {
    padding: 4,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginLeft: 12,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#374151',
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingLabel: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '500',
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 13,
    color: '#9CA3AF',
  },
  volumeContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#374151',
  },
  volumeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  volumeLabel: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '500',
  },
  sliderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  volumeButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderRadius: 20,
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  volumeBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#333',
    borderRadius: 4,
    overflow: 'hidden',
  },
  volumeFill: {
    height: '100%',
    backgroundColor: COLORS.vegasGold,
    borderRadius: 4,
  },
  volumeValue: {
    fontSize: 14,
    color: COLORS.vegasGold,
    fontWeight: '600',
    minWidth: 40,
    textAlign: 'center',
  },
  soundInfoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    marginTop: 16,
  },
  soundInfoText: {
    fontSize: 13,
    color: '#D1D5DB',
    marginLeft: 8,
    flex: 1,
    lineHeight: 18,
  },
  placeholderBox: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#374151',
    borderRadius: 8,
  },
  placeholderText: {
    fontSize: 14,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  doneButton: {
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  doneButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  // Check-Out Section Styles
  shiftStatsCard: {
    backgroundColor: '#2D3748',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#4A5568',
  },
  shiftStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  shiftStatLabel: {
    fontSize: 15,
    color: '#D1D5DB',
    fontWeight: '500',
    flex: 1,
  },
  shiftStatValue: {
    fontSize: 16,
    color: '#fff',
    fontWeight: 'bold',
  },
  checkOutButton: {
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: COLORS.vegasGold,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  checkOutButtonDisabled: {
    opacity: 0.6,
  },
  checkOutButtonText: {
    color: '#000',
    fontSize: 17,
    fontWeight: 'bold',
  },
  notCheckedInCard: {
    backgroundColor: '#374151',
    borderRadius: 12,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  notCheckedInText: {
    fontSize: 14,
    color: '#9CA3AF',
    flex: 1,
    lineHeight: 20,
  },
});

export default GseaterSettingsModal;
