import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  TextInput,
  Image,
  ActivityIndicator,
  Modal,
} from 'react-native';
import {Camera, useCameraDevices} from 'react-native-vision-camera';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useTheme} from '../../contexts/ThemeContext';
import { supabase } from '../../utils/supabase';
import EquipmentService from '../../services/SharedEquipmentService';
import {XpService} from '../../services/XpService';
import {BadgeService} from '../../services/BadgeService';
import logger from '../../utils/logger/LoggerService.js';

const VALET_EQUIPMENT_TYPES = {
  cones: {label: 'Cones', icon: '🚧', xpReward: 5},
  podiums: {label: 'Podiums', icon: '🏛️', xpReward: 5},
  umbrellas: {label: 'Umbrellas', icon: '☂️', xpReward: 5},
  stanchions: {label: 'Stanchions', icon: '⛓️', xpReward: 5},
  signs: {label: 'Signs', icon: '🪧', xpReward: 5},
  fob_holders: {label: 'Fob Holders', icon: '🔑', xpReward: 5},
  other: {label: 'Other Equipment', icon: '📦', xpReward: 5},
};

const SIGN_SUBTYPES = {
  signdicade: 'Signdicade A-Frame',
  'a-frame-standard': 'A-Frame Standard',
  mdx: 'MDX (Smaller Frame)',
  'windmaster-elite': 'Windmaster Elite',
};

const EquipmentDocumentationScreen = ({navigation, route}) => {
  const {colors, theme} = useTheme();
  const styles = getStyles(colors, theme);

  const {clientId, clientName} = route.params || {};

  const [cameraPermission, setCameraPermission] = useState('not-determined');
  const [showCamera, setShowCamera] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Form state
  const [equipmentData, setEquipmentData] = useState({
    name: '',
    type: '',
    subtype: '',
    quantity: '1',
    healthPercentage: 100,
    location: '',
    notes: '',
    purchasePrice: '',
    purchaseUrl: '',
  });

  const cameraRef = useRef(null);
  const devices = useCameraDevices();
  const device = devices.back;

  useEffect(() => {
    checkCameraPermission();
  }, []);

  const checkCameraPermission = async () => {
    const permission = await Camera.getCameraPermissionStatus();
    setCameraPermission(permission);

    if (permission === 'not-determined') {
      const newPermission = await Camera.requestCameraPermission();
      setCameraPermission(newPermission);
    }
  };

  const handleTakePhoto = async () => {
    if (!device || !cameraRef.current) {
      return;
    }

    try {
      const photo = await cameraRef.current.takePhoto({
        qualityPrioritization: 'quality',
        enableAutoRedEyeReduction: true,
        enableAutoStabilization: true,
      });

      setCapturedImage(photo);
      setShowCamera(false);
    } catch (error) {
      logger.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
    }
  };

  const uploadImageToSupabase = async imageUri => {
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (!user || authError) {
        throw new Error('User not authenticated');
      }

      const response = await fetch(imageUri);
      const blob = await response.blob();

      const filename = `equipment/${user.id}/${Date.now()}.jpg`;

      const { data, error } = await supabase.storage
        .from('equipment-images')
        .upload(filename, blob);

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from('equipment-images')
        .getPublicUrl(filename);

      return publicUrl;
    } catch (error) {
      logger.error('Error uploading image:', error);
      throw error;
    }
  };

  const handleSubmitDocumentation = async () => {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (!user || authError) {
      Alert.alert('Error', 'Please sign in to document equipment');
      return;
    }

    if (!equipmentData.name.trim() || !equipmentData.type) {
      Alert.alert(
        'Missing Information',
        'Please provide equipment name and type'
      );
      return;
    }

    try {
      setUploading(true);

      let imageUrl = null;
      if (capturedImage) {
        imageUrl = await uploadImageToSupabase(capturedImage.path);
      }

      // Create equipment document
      const equipmentDoc = {
        name: equipmentData.name.trim(),
        type: equipmentData.type,
        subtype: equipmentData.subtype || null,
        quantity: parseInt(equipmentData.quantity) || 1,
        healthPercentage: equipmentData.healthPercentage,
        location: equipmentData.location.trim() || null,
        notes: equipmentData.notes.trim() || null,
        purchasePrice: equipmentData.purchasePrice
          ? parseFloat(equipmentData.purchasePrice)
          : null,
        purchaseUrl: equipmentData.purchaseUrl.trim() || null,
        imageUrl: imageUrl,
        clientId: clientId || null,
        needsReplacement: equipmentData.healthPercentage < 40,
        documented_by: user.id,
        documented_by_name: user.user_metadata?.display_name || user.email,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data: docRef, error } = await supabase
        .from('equipment')
        .insert(equipmentDoc)
        .select()
        .single();

      if (error) throw error;

      // Award XP for equipment documentation
      const xpReward = VALET_EQUIPMENT_TYPES[equipmentData.type]?.xpReward || 5;
      await XpService.awardXp(user.id, xpReward, 'equipment_documentation', {
        equipmentId: docRef.id,
        equipmentType: equipmentData.type,
        equipmentName: equipmentData.name,
      });

      // Check for documentation badges
      await BadgeService.checkEquipmentDocumentationBadges(user.id);

      // Additional XP for photo upload
      if (imageUrl) {
        await XpService.awardXp(user.id, 5, 'equipment_photo', {
          equipmentId: docRef.id,
          photoUrl: imageUrl,
        });
      }

      Alert.alert(
      'Equipment Documented! 🎉',
      `Successfully documented ${
          equipmentData.name
        }.\n\n+${xpReward} XP for documentation${
          imageUrl ? '\n+5 XP for photo upload' : ''
        }`,
      [
          {
            text: 'Document Another',
            onPress: () => {
              // Reset form
              setEquipmentData({
                name: '',
                type: '',
                subtype: '',
                quantity: '1',
                healthPercentage: 100,
                location: '',
                notes: '',
                purchasePrice: '',
                purchaseUrl: '',
              });
              setCapturedImage(null);
            },
          },
          {
            text: 'Done',
            onPress: () => navigation.goBack(),
          },
        ],
      );
    } catch (error) {
      logger.error('Error documenting equipment:', error);
      Alert.alert('Error', 'Failed to save equipment documentation. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleRequestMoreEquipment = () => {
    Alert.alert(
      'Request Equipment',
      'Would you like to submit a request for more equipment of this type?',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Submit Request',
          onPress: () => {
            // Navigate to equipment request screen or show form
            navigation.navigate('EquipmentRequest', {
              equipmentType: equipmentData.type,
              clientId: clientId,
              clientName: clientName,
            });
          },
        },
      ],
    );
  };

  const HealthSlider = ({value, onChange}) => (
    <View style={styles.sliderContainer}>
      <Text style={styles.sliderLabel}>Condition: {value}%</Text>
      <View style={styles.sliderTrack}>
        <View
          style={[
            styles.sliderFill,
            {
              width: `${value}%`,
              backgroundColor:
                value >= 80
                  ? colors.success
                  : value >= 60
                  ? '#FFA000'
                  : value >= 40
                  ? colors.warning
                  : colors.error,
            },
          ]}
        />
        <TouchableOpacity
          style={[styles.sliderThumb, {left: `${value - 2}%`}]}
          onPressIn={() => {
            // Add gesture handling for slider
          }}
        />
      </View>
      <View style={styles.sliderButtons}>
        {[25, 50, 75, 100].map(preset => (
          <TouchableOpacity
            key={preset}
            style={[
              styles.presetButton,
              value === preset && styles.presetButtonActive,
            ]}
            onPress={() => onChange(preset)}>
            <Text
              style={[
                styles.presetButtonText,
                value === preset && styles.presetButtonTextActive,
              ]}>
              {preset}%
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  if (cameraPermission !== 'authorized' && showCamera) {
    return (
      <View style={styles.permissionContainer}>
        <Icon name="camera-off" size={64} color={colors.text} />
        <Text style={styles.permissionText}>
          Camera permission is required to document equipment
        </Text>
        <TouchableOpacity
          style={styles.permissionButton}
          onPress={checkCameraPermission}>
          <Text style={styles.permissionButtonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (showCamera && device) {
    return (
      <View style={styles.cameraContainer}>
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={showCamera}
          photo={true}
        />
        <View style={styles.cameraOverlay}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => setShowCamera(false)}>
            <Icon name="close" size={24} color="white" />
          </TouchableOpacity>

          <View style={styles.cameraControls}>
            <TouchableOpacity
              style={styles.captureButton}
              onPress={handleTakePhoto}>
              <View style={styles.captureButtonInner} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Icon name="arrow-left" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Document Equipment</Text>
        {clientName && <Text style={styles.clientName}>{clientName}</Text>}
      </View>

      {/* Photo Section */}
      <View style={styles.photoSection}>
        {capturedImage ? (
          <View style={styles.imageContainer}>
            <Image
              source={{uri: capturedImage.path}}
              style={styles.capturedImage}
            />
            <TouchableOpacity
              style={styles.retakeButton}
              onPress={() => setShowCamera(true)}>
              <Icon name="camera-retake" size={20} color="white" />
              <Text style={styles.retakeButtonText}>Retake</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.photoPlaceholder}
            onPress={() => setShowCamera(true)}>
            <Icon name="camera-plus" size={48} color={colors.primary} />
            <Text style={styles.photoPlaceholderText}>
              Take Equipment Photo
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Equipment Details Form */}
      <View style={styles.form}>
        <Text style={styles.sectionTitle}>Equipment Details</Text>

        {/* Equipment Name */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Equipment Name *</Text>
          <TextInput
            style={styles.input}
            value={equipmentData.name}
            onChangeText={text =>
              setEquipmentData(prev => ({...prev, name: text}))
            }
            placeholder="Enter equipment name"
            placeholderTextColor={colors.textSecondary}
          />
        </View>

        {/* Equipment Type */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Equipment Type *</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.typeSelector}>
            {Object.entries(VALET_EQUIPMENT_TYPES).map(([key, type]) => (
              <TouchableOpacity
                key={key}
                style={[
                  styles.typeButton,
                  equipmentData.type === key && styles.typeButtonActive,
                ]}
                onPress={() =>
                  setEquipmentData(prev => ({...prev, type: key, subtype: ''}))
                }>
                <Text style={styles.typeIcon}>{type.icon}</Text>
                <Text
                  style={[
                    styles.typeLabel,
                    equipmentData.type === key && styles.typeLabelActive,
                  ]}>
                  {type.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Sign Subtypes */}
        {equipmentData.type === 'signs' && (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Sign Type</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.subtypeSelector}>
              {Object.entries(SIGN_SUBTYPES).map(([key, label]) => (
                <TouchableOpacity
                  key={key}
                  style={[
                    styles.subtypeButton,
                    equipmentData.subtype === key && styles.subtypeButtonActive,
                  ]}
                  onPress={() =>
                    setEquipmentData(prev => ({...prev, subtype: key}))
                  }>
                  <Text
                    style={[
                      styles.subtypeLabel,
                      equipmentData.subtype === key &&
                        styles.subtypeLabelActive,
                    ]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Quantity (for cones) */}
        {equipmentData.type === 'cones' && (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Quantity</Text>
            <TextInput
              style={styles.input}
              value={equipmentData.quantity}
              onChangeText={text =>
                setEquipmentData(prev => ({...prev, quantity: text}))
              }
              placeholder="Number of cones"
              keyboardType="numeric"
              placeholderTextColor={colors.textSecondary}
            />
          </View>
        )}

        {/* Health Percentage */}
        <View style={styles.inputGroup}>
          <HealthSlider
            value={equipmentData.healthPercentage}
            onChange={value =>
              setEquipmentData(prev => ({...prev, healthPercentage: value}))
            }
          />
        </View>

        {/* Location */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Location</Text>
          <TextInput
            style={styles.input}
            value={equipmentData.location}
            onChangeText={text =>
              setEquipmentData(prev => ({...prev, location: text}))
            }
            placeholder="Where is this equipment located?"
            placeholderTextColor={colors.textSecondary}
          />
        </View>

        {/* Notes */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Notes</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={equipmentData.notes}
            onChangeText={text =>
              setEquipmentData(prev => ({...prev, notes: text}))
            }
            placeholder="Any additional notes about condition, issues, etc."
            multiline
            numberOfLines={3}
            placeholderTextColor={colors.textSecondary}
          />
        </View>

        {/* Purchase Information */}
        <Text style={styles.sectionTitle}>Purchase Information (Optional)</Text>

        <View style={styles.row}>
          <View style={[styles.inputGroup, styles.halfWidth]}>
            <Text style={styles.label}>Price ($)</Text>
            <TextInput
              style={styles.input}
              value={equipmentData.purchasePrice}
              onChangeText={text =>
                setEquipmentData(prev => ({...prev, purchasePrice: text}))
              }
              placeholder="0.00"
              keyboardType="decimal-pad"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          <View style={[styles.inputGroup, styles.halfWidth]}>
            <Text style={styles.label}>Purchase URL</Text>
            <TextInput
              style={styles.input}
              value={equipmentData.purchaseUrl}
              onChangeText={text =>
                setEquipmentData(prev => ({...prev, purchaseUrl: text}))
              }
              placeholder="https://..."
              placeholderTextColor={colors.textSecondary}
            />
          </View>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.requestButton}
          onPress={handleRequestMoreEquipment}>
          <Icon name="plus-circle" size={20} color={colors.primary} />
          <Text style={styles.requestButtonText}>Request More</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.submitButton,
            uploading && styles.submitButtonDisabled,
          ]}
          onPress={handleSubmitDocumentation}
          disabled={uploading}>
          {uploading ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <>
              <Icon name="check-circle" size={20} color="white" />
              <Text style={styles.submitButtonText}>
                Document Equipment (+5 XP)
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
    photoSection: {
      padding: theme.sizes.padding,
    },
    photoPlaceholder: {
      height: 200,
      backgroundColor: colors.card,
      borderRadius: theme.sizes.radius,
      borderWidth: 2,
      borderColor: colors.border,
      borderStyle: 'dashed',
      justifyContent: 'center',
      alignItems: 'center',
    },
    photoPlaceholderText: {
      color: colors.textSecondary,
      fontSize: theme.sizes.body3,
      marginTop: theme.sizes.base,
    },
    imageContainer: {
      position: 'relative',
    },
    capturedImage: {
      width: '100%',
      height: 200,
      borderRadius: theme.sizes.radius,
    },
    retakeButton: {
      position: 'absolute',
      top: theme.sizes.base,
      right: theme.sizes.base,
      backgroundColor: 'rgba(0,0,0,0.7)',
      padding: theme.sizes.base,
      borderRadius: theme.sizes.radius,
      flexDirection: 'row',
      alignItems: 'center',
    },
    retakeButtonText: {
      color: 'white',
      fontSize: theme.sizes.body4,
      marginLeft: theme.sizes.base / 2,
    },
    form: {
      padding: theme.sizes.padding,
    },
    sectionTitle: {
      fontSize: theme.sizes.h3,
      fontWeight: 'bold',
      color: colors.text,
      marginBottom: theme.sizes.padding,
      marginTop: theme.sizes.base,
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
      height: 80,
      textAlignVertical: 'top',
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
      minWidth: 80,
    },
    typeButtonActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    typeIcon: {
      fontSize: 24,
      marginBottom: theme.sizes.base / 2,
    },
    typeLabel: {
      fontSize: theme.sizes.body4,
      color: colors.text,
      textAlign: 'center',
    },
    typeLabelActive: {
      color: 'white',
      fontWeight: 'bold',
    },
    subtypeSelector: {
      flexDirection: 'row',
    },
    subtypeButton: {
      padding: theme.sizes.base,
      marginRight: theme.sizes.base,
      borderRadius: theme.sizes.radius / 2,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    subtypeButtonActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    subtypeLabel: {
      fontSize: theme.sizes.body4,
      color: colors.text,
    },
    subtypeLabelActive: {
      color: 'white',
      fontWeight: 'bold',
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    halfWidth: {
      width: '48%',
    },
    sliderContainer: {
      marginVertical: theme.sizes.base,
    },
    sliderLabel: {
      fontSize: theme.sizes.body3,
      fontWeight: '600',
      color: colors.text,
      marginBottom: theme.sizes.base,
    },
    sliderTrack: {
      height: 6,
      backgroundColor: colors.border,
      borderRadius: 3,
      position: 'relative',
      marginBottom: theme.sizes.padding,
    },
    sliderFill: {
      height: 6,
      borderRadius: 3,
    },
    sliderThumb: {
      position: 'absolute',
      top: -6,
      width: 18,
      height: 18,
      backgroundColor: colors.primary,
      borderRadius: 9,
      shadowColor: '#000',
      shadowOffset: {width: 0, height: 2},
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 4,
    },
    sliderButtons: {
      flexDirection: 'row',
      justifyContent: 'space-around',
    },
    presetButton: {
      padding: theme.sizes.base,
      borderRadius: theme.sizes.radius / 2,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      minWidth: 50,
      alignItems: 'center',
    },
    presetButtonActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    presetButtonText: {
      fontSize: theme.sizes.body4,
      color: colors.text,
    },
    presetButtonTextActive: {
      color: 'white',
      fontWeight: 'bold',
    },
    actions: {
      padding: theme.sizes.padding,
      paddingBottom: theme.sizes.padding * 2,
    },
    requestButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.sizes.padding,
      borderRadius: theme.sizes.radius,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.primary,
      marginBottom: theme.sizes.base,
    },
    requestButtonText: {
      color: colors.primary,
      fontSize: theme.sizes.body3,
      fontWeight: '600',
      marginLeft: theme.sizes.base,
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
    cameraContainer: {
      flex: 1,
    },
    cameraOverlay: {
      flex: 1,
      justifyContent: 'space-between',
    },
    closeButton: {
      position: 'absolute',
      top: 50,
      right: 20,
      backgroundColor: 'rgba(0,0,0,0.5)',
      padding: 10,
      borderRadius: 20,
      zIndex: 1,
    },
    cameraControls: {
      alignItems: 'center',
      paddingBottom: 50,
    },
    captureButton: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: 'rgba(255,255,255,0.3)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    captureButtonInner: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: 'white',
    },
    permissionContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: theme.sizes.padding,
      backgroundColor: colors.background,
    },
    permissionText: {
      fontSize: theme.sizes.body2,
      color: colors.text,
      textAlign: 'center',
      marginVertical: theme.sizes.padding,
    },
    permissionButton: {
      backgroundColor: colors.primary,
      padding: theme.sizes.padding,
      borderRadius: theme.sizes.radius,
    },
    permissionButtonText: {
      color: 'white',
      fontSize: theme.sizes.body3,
      fontWeight: 'bold',
    },
  });

export default EquipmentDocumentationScreen;
