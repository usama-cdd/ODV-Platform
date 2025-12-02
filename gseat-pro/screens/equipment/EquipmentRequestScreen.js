import React, {useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useTheme} from '../../contexts/ThemeContext';
import { supabase } from '../../utils/supabase';
import EquipmentService from '../../services/SharedEquipmentService';
import {XpService} from '../../services/XpService';
import logger from '../../utils/logger/LoggerService.js';

const VALET_EQUIPMENT_TYPES = {
  cones: {label: 'Cones', icon: '🚧', averageCost: 15},
  podiums: {label: 'Podiums', icon: '🏛️', averageCost: 150},
  umbrellas: {label: 'Umbrellas', icon: '☂️', averageCost: 75},
  stanchions: {label: 'Stanchions', icon: '⛓️', averageCost: 120},
  signs: {label: 'Signs', icon: '🪧', averageCost: 100},
  fob_holders: {label: 'Fob Holders', icon: '🔑', averageCost: 25},
  other: {label: 'Other Equipment', icon: '📦', averageCost: 50},
};

const SIGN_SUBTYPES = {
  signdicade: {label: 'Signdicade A-Frame', cost: 85},
  'a-frame-standard': {label: 'A-Frame Standard', cost: 65},
  mdx: {label: 'MDX (Smaller Frame)', cost: 45},
  'windmaster-elite': {label: 'Windmaster Elite', cost: 200},
};

const PRIORITY_LEVELS = {
  low: {
    label: 'Low Priority',
    color: '#6B7280',
    description: 'Can wait 2-4 weeks',
  },
  medium: {
    label: 'Medium Priority',
    color: '#F59E0B',
    description: 'Needed within 1-2 weeks',
  },
  high: {
    label: 'High Priority',
    color: '#EF4444',
    description: 'Needed within days',
  },
  urgent: {
    label: 'Urgent',
    color: '#DC2626',
    description: 'Needed immediately',
  },
};

const EquipmentRequestScreen = ({navigation, route}) => {
  const {colors, theme} = useTheme();
  const styles = getStyles(colors, theme);

  const {equipmentType, clientId, clientName} = route.params || {};

  const [submitting, setSubmitting] = useState(false);
  const [requestData, setRequestData] = useState({
    equipmentType: equipmentType || '',
    subtype: '',
    quantity: '1',
    priority: 'medium',
    justification: '',
    estimatedCost: '',
    purchaseUrl: '',
    targetDate: '',
  });

  const selectedType = VALET_EQUIPMENT_TYPES[requestData.equipmentType];
  const selectedPriority = PRIORITY_LEVELS[requestData.priority];

  const updateEstimatedCost = (type, subtype, quantity) => {
    let baseCost = 0;

    if (type === 'signs' && subtype && SIGN_SUBTYPES[subtype]) {
      baseCost = SIGN_SUBTYPES[subtype].cost;
    } else if (VALET_EQUIPMENT_TYPES[type]) {
      baseCost = VALET_EQUIPMENT_TYPES[type].averageCost;
    }

    const totalCost = baseCost * (parseInt(quantity) || 1);
    setRequestData(prev => ({...prev, estimatedCost: totalCost.toString()}));
  };

  const handleTypeChange = type => {
    setRequestData(prev => ({...prev, equipmentType: type, subtype: ''}));
    updateEstimatedCost(type, '', requestData.quantity);
  };

  const handleSubtypeChange = subtype => {
    setRequestData(prev => ({...prev, subtype}));
    updateEstimatedCost(
      requestData.equipmentType,
      subtype,
      requestData.quantity,
    );
  };

  const handleQuantityChange = quantity => {
    setRequestData(prev => ({...prev, quantity}));
    updateEstimatedCost(
      requestData.equipmentType,
      requestData.subtype,
      quantity,
    );
  };

  const handleSubmitRequest = async () => {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (!user || authError) {
      Alert.alert('Error', 'Please sign in to submit equipment requests');
      return;
    }

    if (!requestData.equipmentType || !requestData.justification.trim()) {
      Alert.alert(
        'Missing Information',
        'Please select equipment type and provide justification'
      );
      return;
    }

    try {
      setSubmitting(true);

      const requestDoc = {
        equipment_type: requestData.equipmentType,
        subtype: requestData.subtype || null,
        quantity: parseInt(requestData.quantity) || 1,
        priority: requestData.priority,
        justification: requestData.justification.trim(),
        estimated_cost: parseFloat(requestData.estimatedCost) || 0,
        purchase_url: requestData.purchaseUrl.trim() || null,
        target_date: requestData.targetDate || null,
        client_id: clientId || null,
        client_name: clientName || null,
        requester_id: user.id,
        requester_name: user.user_metadata?.display_name || user.email,
        status: 'pending',
        submitted_at: new Date().toISOString(),
      };

      const { data: docRef, error } = await supabase
        .from('equipment_purchase_requests')
        .insert(requestDoc)
        .select()
        .single();

      if (error) throw error;

      // Award XP for submitting equipment request
      await XpService.awardXp(user.id, 5, 'equipment_request', {
        requestId: docRef.id,
        equipmentType: requestData.equipmentType,
        estimatedCost: requestDoc.estimated_cost,
      });

      Alert.alert(
      'Request Submitted! 🎉',
      'Your equipment request has been submitted and will be reviewed by management.\n\n+5 XP for submitting request',
      [
          {
            text: 'Submit Another',
            onPress: () => {
              // Reset form
              setRequestData({
                equipmentType: '',
                subtype: '',
                quantity: '1',
                priority: 'medium',
                justification: '',
                estimatedCost: '',
                purchaseUrl: '',
                targetDate: '',
              });
            },
          },
          {
            text: 'Done',
            onPress: () => navigation.goBack(),
          }
        ],
      );
    } catch (error) {
      logger.error('Error submitting equipment request:', error);
      Alert.alert('Error', 'Failed to submit equipment request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        {/* <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Icon name="arrow-left" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Request Equipment</Text> */}
        {clientName && <Text style={styles.clientName}>{clientName}</Text>}
      </View>

      <View style={styles.form}>
        {/* Equipment Type */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Equipment Type *</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.typeSelector}>
            {Object.entries(VALET_EQUIPMENT_TYPES).map(([key, type]) => (
              <TouchableOpacity
                key={key}
                style={[
                  styles.typeButton,
                  requestData.equipmentType === key && styles.typeButtonActive,
                ]}
                onPress={() => handleTypeChange(key)}>
                <Text style={styles.typeIcon}>{type.icon}</Text>
                <Text
                  style={[
                    styles.typeLabel,
                    requestData.equipmentType === key && styles.typeLabelActive,
                  ]}>
                  {type.label}
                </Text>
                <Text style={styles.typeCost}>~${type.averageCost}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Sign Subtypes */}
        {requestData.equipmentType === 'signs' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Sign Type</Text>
            {Object.entries(SIGN_SUBTYPES).map(([key, subtype]) => (
              <TouchableOpacity
                key={key}
                style={[
                  styles.subtypeOption,
                  requestData.subtype === key && styles.subtypeOptionActive,
                ]}
                onPress={() => handleSubtypeChange(key)}>
                <View style={styles.subtypeInfo}>
                  <Text
                    style={[
                      styles.subtypeLabel,
                      requestData.subtype === key && styles.subtypeLabelActive,
                    ]}>
                    {subtype.label}
                  </Text>
                  <Text style={styles.subtypeCost}>${subtype.cost}</Text>
                </View>
                {requestData.subtype === key && (
                  <Icon name="check-circle" size={20} color={colors.primary} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Quantity and Priority Row */}
        <View style={styles.row}>
          <View style={[styles.inputGroup, styles.halfWidth]}>
            <Text style={styles.label}>Quantity *</Text>
            <TextInput
              style={styles.input}
              value={requestData.quantity}
              onChangeText={handleQuantityChange}
              keyboardType="numeric"
              placeholder="1"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          <View style={[styles.inputGroup, styles.halfWidth]}>
            <Text style={styles.label}>Priority</Text>
            <View style={styles.prioritySelector}>
              {Object.entries(PRIORITY_LEVELS).map(([key, priority]) => (
                <TouchableOpacity
                  key={key}
                  style={[
                    styles.priorityButton,
                    requestData.priority === key && {
                      backgroundColor: priority.color,
                    },
                  ]}
                  onPress={() =>
                    setRequestData(prev => ({...prev, priority: key}))
                  }>
                  <Text
                    style={[
                      styles.priorityButtonText,
                      requestData.priority === key &&
                        styles.priorityButtonTextActive,
                    ]}>
                    {priority.label.split(' ')[0]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Priority Description */}
        {selectedPriority && (
          <View style={styles.priorityDescription}>
            <Icon name="information" size={16} color={selectedPriority.color} />
            <Text
              style={[
                styles.priorityDescriptionText,
                {color: selectedPriority.color},
              ]}>
              {selectedPriority.description}
            </Text>
          </View>
        )}

        {/* Justification */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Justification *</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={requestData.justification}
            onChangeText={text =>
              setRequestData(prev => ({...prev, justification: text}))
            }
            placeholder="Explain why this equipment is needed..."
            multiline
            numberOfLines={4}
            placeholderTextColor={colors.textSecondary}
          />
        </View>

        {/* Cost and URL Row */}
        <View style={styles.row}>
          <View style={[styles.inputGroup, styles.halfWidth]}>
            <Text style={styles.label}>Estimated Cost ($)</Text>
            <TextInput
              style={styles.input}
              value={requestData.estimatedCost}
              onChangeText={text =>
                setRequestData(prev => ({...prev, estimatedCost: text}))
              }
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          <View style={[styles.inputGroup, styles.halfWidth]}>
            <Text style={styles.label}>Purchase URL</Text>
            <TextInput
              style={styles.input}
              value={requestData.purchaseUrl}
              onChangeText={text =>
                setRequestData(prev => ({...prev, purchaseUrl: text}))
              }
              placeholder="https://..."
              placeholderTextColor={colors.textSecondary}
            />
          </View>
        </View>

        {/* Target Date */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Target Date (Optional)</Text>
          <TextInput
            style={styles.input}
            value={requestData.targetDate}
            onChangeText={text =>
              setRequestData(prev => ({...prev, targetDate: text}))
            }
            placeholder="When do you need this by?"
            placeholderTextColor={colors.textSecondary}
          />
        </View>

        {/* Request Summary */}
        {requestData.equipmentType && (
          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>Request Summary</Text>
            <View style={styles.summaryContent}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Equipment:</Text>
                <Text style={styles.summaryValue}>
                  {selectedType?.icon} {selectedType?.label}
                  {requestData.subtype &&
                    ` (${SIGN_SUBTYPES[requestData.subtype]?.label})`}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Quantity:</Text>
                <Text style={styles.summaryValue}>{requestData.quantity}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Priority:</Text>
                <Text
                  style={[
                    styles.summaryValue,
                    {color: selectedPriority?.color},
                  ]}>
                  {selectedPriority?.label}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Est. Cost:</Text>
                <Text style={styles.summaryValue}>
                  ${requestData.estimatedCost || '0'}
                </Text>
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Submit Button */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={[
            styles.submitButton,
            submitting && styles.submitButtonDisabled,
          ]}
          onPress={handleSubmitRequest}
          disabled={submitting}>
          {submitting ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <>
              <Icon name="send" size={20} color="white" />
              <Text style={styles.submitButtonText}>
                Submit Request (+5 XP)
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const getStyles = (colors, theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      padding: theme.sizes.padding,
      paddingTop: theme.sizes.padding * 2,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backButton: {
      marginBottom: theme.sizes.base,
    },
    title: {
      fontSize: theme.sizes.h2,
      fontWeight: 'bold',
      color: colors.text,
      marginBottom: theme.sizes.base,
    },
    clientName: {
      fontSize: theme.sizes.body3,
      color: colors.primary,
      fontWeight: '600',
    },
    form: {
      padding: theme.sizes.padding,
    },
    section: {
      marginBottom: theme.sizes.padding * 1.5,
    },
    sectionTitle: {
      fontSize: theme.sizes.h3,
      fontWeight: 'bold',
      color: colors.text,
      marginBottom: theme.sizes.base,
    },
    typeSelector: {
      flexDirection: 'row',
    },
    typeButton: {
      alignItems: 'center',
      padding: theme.sizes.padding,
      marginRight: theme.sizes.base,
      borderRadius: theme.sizes.radius,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      minWidth: 100,
    },
    typeButtonActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    typeIcon: {
      fontSize: 28,
      marginBottom: theme.sizes.base / 2,
    },
    typeLabel: {
      fontSize: theme.sizes.body4,
      color: colors.text,
      textAlign: 'center',
      marginBottom: theme.sizes.base / 2,
    },
    typeLabelActive: {
      color: 'white',
      fontWeight: 'bold',
    },
    typeCost: {
      fontSize: theme.sizes.body5,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    subtypeOption: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: theme.sizes.padding,
      marginBottom: theme.sizes.base,
      backgroundColor: colors.card,
      borderRadius: theme.sizes.radius,
      borderWidth: 1,
      borderColor: colors.border,
    },
    subtypeOptionActive: {
      backgroundColor: colors.primary + '20',
      borderColor: colors.primary,
    },
    subtypeInfo: {
      flex: 1,
    },
    subtypeLabel: {
      fontSize: theme.sizes.body3,
      color: colors.text,
      fontWeight: '600',
      marginBottom: theme.sizes.base / 2,
    },
    subtypeLabelActive: {
      color: colors.primary,
    },
    subtypeCost: {
      fontSize: theme.sizes.body4,
      color: colors.textSecondary,
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: theme.sizes.padding,
    },
    halfWidth: {
      width: '48%',
    },
    inputGroup: {
      marginBottom: theme.sizes.padding,
    },
    label: {
      fontSize: theme.sizes.body3,
      fontWeight: '600',
      color: colors.text,
      marginBottom: theme.sizes.base,
    },
    input: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: theme.sizes.radius,
      padding: theme.sizes.padding,
      fontSize: theme.sizes.body3,
      color: colors.text,
    },
    textArea: {
      height: 100,
      textAlignVertical: 'top',
    },
    prioritySelector: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    priorityButton: {
      flex: 1,
      padding: theme.sizes.base,
      marginHorizontal: 2,
      borderRadius: theme.sizes.radius / 2,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    priorityButtonText: {
      fontSize: theme.sizes.body5,
      color: colors.text,
      fontWeight: '600',
    },
    priorityButtonTextActive: {
      color: 'white',
    },
    priorityDescription: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      padding: theme.sizes.base,
      borderRadius: theme.sizes.radius / 2,
      marginBottom: theme.sizes.padding,
    },
    priorityDescriptionText: {
      fontSize: theme.sizes.body4,
      marginLeft: theme.sizes.base,
      fontStyle: 'italic',
    },
    summary: {
      backgroundColor: colors.card,
      borderRadius: theme.sizes.radius,
      padding: theme.sizes.padding,
      marginTop: theme.sizes.base,
    },
    summaryTitle: {
      fontSize: theme.sizes.body2,
      fontWeight: 'bold',
      color: colors.text,
      marginBottom: theme.sizes.base,
    },
    summaryContent: {
      gap: theme.sizes.base,
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    summaryLabel: {
      fontSize: theme.sizes.body3,
      color: colors.textSecondary,
    },
    summaryValue: {
      fontSize: theme.sizes.body3,
      color: colors.text,
      fontWeight: '600',
    },
    actions: {
      padding: theme.sizes.padding,
      paddingBottom: theme.sizes.padding * 2,
    },
    submitButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.sizes.padding,
      borderRadius: theme.sizes.radius,
      backgroundColor: colors.primary,
    },
    submitButtonDisabled: {
      opacity: 0.6,
    },
    submitButtonText: {
      color: 'white',
      fontSize: theme.sizes.body3,
      fontWeight: 'bold',
      marginLeft: theme.sizes.base,
    },
  });

export default EquipmentRequestScreen;
