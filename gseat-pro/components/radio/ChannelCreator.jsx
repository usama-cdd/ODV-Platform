// Migrated from Firebase to pure Supabase
// components/radio/ChannelCreator.jsx
import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Switch,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {COLORS} from '../../constants/colors';
import RadioChannelService from '../../services/RadioChannelService';
import supabaseService from '../../services/supabase/SupabaseService';
import logger from '../../utils/logger/LoggerService.js';

const ChannelCreator = ({visible, onClose, clientId = null}) => {
  const [channelName, setChannelName] = useState('');
  const [channelCode, setChannelCode] = useState('');
  const [channelType, setChannelType] = useState('client');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  // Settings
  const [recordTransmissions, setRecordTransmissions] = useState(true);
  const [maxTransmissionLength, setMaxTransmissionLength] = useState('30');
  const [emergencyChannel, setEmergencyChannel] = useState(false);
  const [priorityLevel, setPriorityLevel] = useState('2');

  // Access rules
  const [requiredBadges, setRequiredBadges] = useState([]);
  const [requiredRoles, setRequiredRoles] = useState(['valet']);
  const [departments, setDepartments] = useState([]);

  // Available options
  const [availableBadges, setAvailableBadges] = useState([]);
  const [availableRoles] = useState([
    'valet',
    'supervisor',
    'manager',
    'kot',
    'council',
    'architect',
  ]);
  const [availableDepartments] = useState([
    'Front Desk',
    'Concierge',
    'Security',
    'Management',
    'Bell Desk',
  ]);

  useEffect(() => {
    // Load available badges
    loadAvailableBadges();

    // If clientId is provided, pre-fill some fields
    if (clientId) {
      loadClientInfo();
    }
  }, [clientId]);

  const loadAvailableBadges = async () => {
    try {
      const badges = await supabaseService.getMany('badges', {});

      const badgeList = badges.map(badge => ({
        id: badge.id,
        name: badge.name || badge.id,
      }));

      setAvailableBadges(badgeList);
    } catch (error) {
      logger.error('Error loading badges:', error);
    }
  };

  const loadClientInfo = async () => {
    try {
      const client = await supabaseService.getById('clients', clientId);

      if (client) {
        setChannelName(`${client.name} `);
        setChannelCode(
          `${client.code || client.name.substring(0, 3).toUpperCase()}-`,
        );
        setRequiredBadges([`roster-${clientId}`]);
      }
    } catch (error) {
      logger.error('Error loading client info:', error);
    }
  };

  const handleCreate = async () => {
    // Validation
    if (!channelName.trim()) {
      Alert.alert('Error', 'Please enter a channel name');
      return;
    }

    if (!channelCode.trim()) {
      Alert.alert('Error', 'Please enter a channel code');
      return;
    }

    setLoading(true);

    try {
      const channelData = {
        clientId: clientId,
        channelName: channelName.trim(),
        channelCode: channelCode.trim().toUpperCase(),
        channelType,
        description: description.trim(),
        settings: {
          recordTransmissions,
          maxTransmissionLength: parseInt(maxTransmissionLength),
          allowGuestAccess: false,
          emergencyChannel,
          priorityLevel: parseInt(priorityLevel),
        },
        accessRules: {
          requiredBadges,
          requiredRoles,
          allowedContacts: [],
          allowedDepartments: departments,
          publicAccess: false,
        },
      };

      await RadioChannelService.createChannel(channelData);

      Alert.alert('Success', 'Channel created successfully!', [
        {text: 'OK', onPress: onClose},
      ]);

      // Reset form
      resetForm();
    } catch (error) {
      logger.error('Error creating channel:', error);
      Alert.alert('Error', 'Failed to create channel. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setChannelName('');
    setChannelCode('');
    setChannelType('client');
    setDescription('');
    setRecordTransmissions(true);
    setMaxTransmissionLength('30');
    setEmergencyChannel(false);
    setPriorityLevel('2');
    setRequiredBadges([]);
    setRequiredRoles(['valet']);
    setDepartments([]);
  };

  const toggleBadge = badgeId => {
    setRequiredBadges(prev =>
      prev.includes(badgeId)
        ? prev.filter(b => b !== badgeId)
        : [...prev, badgeId],
    );
  };

  const toggleRole = role => {
    setRequiredRoles(prev =>
      prev.includes(role) ? prev.filter(r => r !== role) : [...prev, role],
    );
  };

  const toggleDepartment = dept => {
    setDepartments(prev =>
      prev.includes(dept) ? prev.filter(d => d !== dept) : [...prev, dept],
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Create Radio Channel</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Icon name="close" size={24} color={COLORS.white} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Basic Info */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Basic Information</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Channel Name</Text>
              <TextInput
                style={styles.input}
                value={channelName}
                onChangeText={setChannelName}
                placeholder="e.g., Moxy Front Desk"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Channel Code</Text>
              <TextInput
                style={styles.input}
                value={channelCode}
                onChangeText={setChannelCode}
                placeholder="e.g., MOXY-FRONT"
                placeholderTextColor={COLORS.textSecondary}
                autoCapitalize="characters"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={description}
                onChangeText={setDescription}
                placeholder="Brief description of the channel purpose"
                placeholderTextColor={COLORS.textSecondary}
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Channel Type</Text>
              <View style={styles.typeSelector}>
                {['client', 'special', 'emergency', 'global'].map(type => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.typeButton,
                      channelType === type && styles.typeButtonActive,
                    ]}
                    onPress={() => setChannelType(type)}>
                    <Text
                      style={[
                        styles.typeText,
                        channelType === type && styles.typeTextActive,
                      ]}>
                      {type.charAt(0).toUpperCase() + type.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          {/* Settings */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Channel Settings</Text>

            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Record Transmissions</Text>
              <Switch
                value={recordTransmissions}
                onValueChange={setRecordTransmissions}
                trackColor={{false: '#767577', true: COLORS.vegasGold}}
              />
            </View>

            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Emergency Channel</Text>
              <Switch
                value={emergencyChannel}
                onValueChange={setEmergencyChannel}
                trackColor={{false: '#767577', true: '#F44336'}}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Max Transmission Length (seconds)
              </Text>
              <TextInput
                style={styles.input}
                value={maxTransmissionLength}
                onChangeText={setMaxTransmissionLength}
                keyboardType="numeric"
                placeholder="30"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Priority Level (1-5)</Text>
              <TextInput
                style={styles.input}
                value={priorityLevel}
                onChangeText={setPriorityLevel}
                keyboardType="numeric"
                placeholder="2"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>
          </View>

          {/* Access Rules */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Access Rules</Text>

            <Text style={styles.subsectionTitle}>Required Roles</Text>
            <View style={styles.optionGrid}>
              {availableRoles.map(role => (
                <TouchableOpacity
                  key={role}
                  style={[
                    styles.optionChip,
                    requiredRoles.includes(role) && styles.optionChipActive,
                  ]}
                  onPress={() => toggleRole(role)}>
                  <Text
                    style={[
                      styles.optionText,
                      requiredRoles.includes(role) && styles.optionTextActive,
                    ]}>
                    {role}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.subsectionTitle}>Required Badges</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.badgeScroll}>
              {availableBadges.map(badge => (
                <TouchableOpacity
                  key={badge.id}
                  style={[
                    styles.optionChip,
                    requiredBadges.includes(badge.id) &&
                      styles.optionChipActive,
                  ]}
                  onPress={() => toggleBadge(badge.id)}>
                  <Text
                    style={[
                      styles.optionText,
                      requiredBadges.includes(badge.id) &&
                        styles.optionTextActive,
                    ]}>
                    {badge.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.subsectionTitle}>Allowed Departments</Text>
            <View style={styles.optionGrid}>
              {availableDepartments.map(dept => (
                <TouchableOpacity
                  key={dept}
                  style={[
                    styles.optionChip,
                    departments.includes(dept) && styles.optionChipActive,
                  ]}
                  onPress={() => toggleDepartment(dept)}>
                  <Text
                    style={[
                      styles.optionText,
                      departments.includes(dept) && styles.optionTextActive,
                    ]}>
                    {dept}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.createButton, loading && styles.buttonDisabled]}
            onPress={handleCreate}
            disabled={loading}>
            <Text style={styles.createText}>
              {loading ? 'Creating...' : 'Create Channel'}
            </Text>
          </TouchableOpacity>
        </View>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  closeButton: {
    padding: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.1)',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.vegasGold,
    marginBottom: 16,
  },
  subsectionTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textPrimary,
    marginTop: 12,
    marginBottom: 8,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#1E2132',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: COLORS.white,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  typeSelector: {
    flexDirection: 'row',
    gap: 10,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#1E2132',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
  },
  typeButtonActive: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  typeText: {
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  typeTextActive: {
    color: '#000',
    fontWeight: '600',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  settingLabel: {
    fontSize: 16,
    color: COLORS.textPrimary,
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badgeScroll: {
    marginBottom: 12,
  },
  optionChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1E2132',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
    marginRight: 8,
  },
  optionChipActive: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  optionText: {
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  optionTextActive: {
    color: '#000',
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 16,
    color: COLORS.vegasGold,
    fontWeight: '600',
  },
  createButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: COLORS.vegasGold,
    alignItems: 'center',
  },
  createText: {
    fontSize: 16,
    color: '#000',
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
});

export default ChannelCreator;
