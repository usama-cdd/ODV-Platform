// Migrated from Firebase to pure Supabase
// components/crm/CallNotesModal.jsx
// Modal for adding notes after a call ends

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import supabaseService from '../../services/supabase/SupabaseService';
import { supabase } from '../../utils/supabase';
import CustomerService from '../../services/CustomerService';
import logger from '../../utils/logger/LoggerService.js';

const CallNotesModal = ({visible, onClose, callData, phoneNumber, onSave}) => {
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState([]);
  const [selectedTags, setSelectedTags] = useState([]);
  const [customTag, setCustomTag] = useState('');
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [followUpRequired, setFollowUpRequired] = useState(false);
  const [followUpDate, setFollowUpDate] = useState('');

  // Predefined tags
  const CALL_TAGS = [
    'Inquiry',
    'Complaint',
    'Resolved',
    'Follow-up Required',
    'VIP Service',
    'Lost & Found',
    'Damage Report',
    'Compliment',
    'Escalated',
    'Voicemail',
  ];

  useEffect(() => {
    if (visible && phoneNumber) {
      loadCustomerInfo();
    }
  }, [visible, phoneNumber]);

  const loadCustomerInfo = async () => {
    try {
      setLoading(true);
      const customerData = await CustomerService.findByPhone(phoneNumber);
      if (customerData) {
        setCustomer(customerData);
      }
    } catch (error) {
      logger.error('Error loading customer:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleTag = tag => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag],
    );

    // Auto-enable follow-up if tag requires it
    if (tag === 'Follow-up Required' && !selectedTags.includes(tag)) {
      setFollowUpRequired(true);
    }
  };

  const addCustomTag = () => {
    if (customTag.trim() && !selectedTags.includes(customTag.trim())) {
      setSelectedTags([...selectedTags, customTag.trim()]);
      setCustomTag('');
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const { data: { user: currentUser } } = await supabase.auth.getUser();

      const callRecord = {
        ...callData,
        notes: notes.trim(),
        tags: selectedTags,
        customerId: customer?.id || null,
        customerName: customer?.name || null,
        followUpRequired,
        followUpDate: followUpRequired ? followUpDate : null,
        updatedBy: currentUser.id,
        updatedAt: new Date().toISOString(),
      };

      // Save call notes
      await supabase
        .from('calls')
        .update(callRecord)
        .eq('id', callData.callId);

      // Update customer interaction history if customer exists
      if (customer) {
        await CustomerService.addInteraction(customer.id, {
          type: 'phone_call',
          callId: callData.callId,
          duration: callData.duration,
          notes: notes.trim(),
          tags: selectedTags,
          timestamp: new Date(),
        });
      }

      // Create follow-up task if needed
      if (followUpRequired && followUpDate) {
        await createFollowUpTask(callRecord);
      }

      Alert.alert('Success', 'Call notes saved successfully');
      onSave?.(callRecord);
      onClose();
    } catch (error) {
      logger.error('Error saving call notes:', error);
      Alert.alert('Error', 'Failed to save call notes');
    } finally {
      setSaving(false);
    }
  };

  const createFollowUpTask = async callRecord => {
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      await supabase
        .from('tasks')
        .insert({
          type: 'follow_up_call',
          assignedTo: currentUser.id,
          dueDate: new Date(followUpDate).toISOString(),
          relatedCallId: callRecord.callId,
          customerId: callRecord.customerId,
          customerName: callRecord.customerName,
          phoneNumber: phoneNumber,
          notes: `Follow-up from call on ${new Date().toLocaleDateString()}`,
          status: 'pending',
          createdAt: new Date().toISOString(),
          createdBy: currentUser.id,
        });
    } catch (error) {
      logger.error('Error creating follow-up task:', error);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.title}>Call Notes</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollContent}>
            {/* Call Info */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Call Information</Text>
              <View style={styles.infoRow}>
                <Ionicons name="call" size={16} color={COLORS.textSecondary} />
                <Text style={styles.infoText}>{phoneNumber}</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="time" size={16} color={COLORS.textSecondary} />
                <Text style={styles.infoText}>
                  Duration: {Math.floor(callData.duration / 60)}:
                  {(callData.duration % 60).toString().padStart(2, '0')}
                </Text>
              </View>
            </View>

            {/* Customer Info */}
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.vegasGold} />
            ) : customer ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Customer</Text>
                <View style={styles.customerInfo}>
                  <Text style={styles.customerName}>{customer.name}</Text>
                  {customer.loyaltyTier && (
                    <View
                      style={[
                        styles.badge,
                        {backgroundColor: getTierColor(customer.loyaltyTier)},
                      ]}>
                      <Text style={styles.badgeText}>
                        {customer.loyaltyTier}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={styles.customerDetail}>
                  Visits: {customer.totalVisits || 0}
                </Text>
                {customer.vehicles?.length > 0 && (
                  <Text style={styles.customerDetail}>
                    Vehicle: {customer.vehicles[0].make}{' '}
                    {customer.vehicles[0].model}
                  </Text>
                )}
              </View>
            ) : (
              <TouchableOpacity
                style={styles.createCustomerButton}
                onPress={() => {
                  /* Navigate to create customer */
                }}>
                <Ionicons
                  name="person-add"
                  size={20}
                  color={COLORS.vegasGold}
                />
                <Text style={styles.createCustomerText}>
                  Create Customer Profile
                </Text>
              </TouchableOpacity>
            )}

            {/* Tags */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Tags</Text>
              <View style={styles.tagsContainer}>
                {CALL_TAGS.map(tag => (
                  <TouchableOpacity
                    key={tag}
                    style={[
                      styles.tag,
                      selectedTags.includes(tag) && styles.selectedTag,
                    ]}
                    onPress={() => toggleTag(tag)}>
                    <Text
                      style={[
                        styles.tagText,
                        selectedTags.includes(tag) && styles.selectedTagText,
                      ]}>
                      {tag}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Custom Tag Input */}
              <View style={styles.customTagContainer}>
                <TextInput
                  style={styles.customTagInput}
                  placeholder="Add custom tag"
                  placeholderTextColor={COLORS.textSecondary}
                  value={customTag}
                  onChangeText={setCustomTag}
                  onSubmitEditing={addCustomTag}
                />
                <TouchableOpacity onPress={addCustomTag}>
                  <Ionicons
                    name="add-circle"
                    size={24}
                    color={COLORS.vegasGold}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Notes */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Notes</Text>
              <TextInput
                style={styles.notesInput}
                placeholder="Add call notes..."
                placeholderTextColor={COLORS.textSecondary}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>

            {/* Follow-up */}
            <View style={styles.section}>
              <TouchableOpacity
                style={styles.followUpToggle}
                onPress={() => setFollowUpRequired(!followUpRequired)}>
                <Ionicons
                  name={followUpRequired ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={COLORS.vegasGold}
                />
                <Text style={styles.followUpText}>Follow-up Required</Text>
              </TouchableOpacity>

              {followUpRequired && (
                <TextInput
                  style={styles.dateInput}
                  placeholder="Follow-up date (MM/DD/YYYY)"
                  placeholderTextColor={COLORS.textSecondary}
                  value={followUpDate}
                  onChangeText={setFollowUpDate}
                />
              )}
            </View>
          </ScrollView>

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.saveButton, saving && styles.disabledButton]}
              onPress={handleSave}
              disabled={saving}>
              {saving ? (
                <ActivityIndicator size="small" color={COLORS.darkBg} />
              ) : (
                <Text style={styles.saveButtonText}>Save Notes</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const getTierColor = tier => {
  switch (tier?.toLowerCase()) {
    case 'gold':
      return '#FFD700';
    case 'silver':
      return '#C0C0C0';
    case 'bronze':
      return '#CD7F32';
    case 'platinum':
      return '#E5E4E2';
    default:
      return COLORS.textSecondary;
  }
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  modalContent: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  scrollContent: {
    maxHeight: 400,
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  infoText: {
    marginLeft: 8,
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  customerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  customerName: {
    fontSize: 16,
    color: COLORS.textPrimary,
    fontWeight: '500',
    marginRight: 8,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.darkBg,
  },
  customerDetail: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginBottom: 4,
  },
  createCustomerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 8,
    margin: 16,
  },
  createCustomerText: {
    marginLeft: 8,
    color: COLORS.vegasGold,
    fontSize: 14,
    fontWeight: '500',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  selectedTag: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  tagText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  selectedTagText: {
    color: COLORS.darkBg,
    fontWeight: '500',
  },
  customTagContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  customTagInput: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: COLORS.textPrimary,
    fontSize: 14,
    marginRight: 8,
  },
  notesInput: {
    backgroundColor: COLORS.darkBg,
    borderRadius: 8,
    padding: 12,
    color: COLORS.textPrimary,
    fontSize: 14,
    minHeight: 100,
  },
  followUpToggle: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  followUpText: {
    marginLeft: 8,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  dateInput: {
    backgroundColor: COLORS.darkBg,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: COLORS.textPrimary,
    fontSize: 14,
    marginTop: 12,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    marginRight: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.textSecondary,
    borderRadius: 8,
  },
  cancelButtonText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '500',
  },
  saveButton: {
    flex: 1,
    paddingVertical: 12,
    marginLeft: 8,
    alignItems: 'center',
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
  },
  saveButtonText: {
    color: COLORS.darkBg,
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.5,
  },
});

export default CallNotesModal;
