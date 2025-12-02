import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  Keyboard,
  Platform,
} from 'react-native';
import {Picker} from '@react-native-picker/picker';
import {
  Car,
  Save,
  Camera,
  MapPin,
  Clock,
  CheckCircle,
  X,
  Search,
  Plus,
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface VehicleInfo {
  id?: string;
  make: string;
  model: string;
  year: string;
  color: string;
  licensePlate: string;
  vin?: string;
  notes?: string;
  customerId?: string;
  timestamp: number;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  photos?: string[];
}

interface VehicleQuickEntryProps {
  onVehicleSaved: (vehicle: VehicleInfo) => void;
  onClose: () => void;
  initialData?: Partial<VehicleInfo>;
  mode?: 'create' | 'edit';
}

const CAR_MAKES = [
  'Acura',
  'Audi',
  'BMW',
  'Chevrolet',
  'Chrysler',
  'Dodge',
  'Ford',
  'GMC',
  'Honda',
  'Hyundai',
  'Infiniti',
  'Jeep',
  'Kia',
  'Lexus',
  'Lincoln',
  'Mazda',
  'Mercedes-Benz',
  'Nissan',
  'Porsche',
  'Subaru',
  'Tesla',
  'Toyota',
  'Volkswagen',
  'Volvo',
];

const CAR_COLORS = [
  'Black',
  'White',
  'Silver',
  'Gray',
  'Red',
  'Blue',
  'Green',
  'Brown',
  'Gold',
  'Orange',
  'Yellow',
  'Purple',
  'Maroon',
  'Navy',
];

export const VehicleQuickEntry: React.FC<VehicleQuickEntryProps> = ({
  onVehicleSaved,
  onClose,
  initialData,
  mode = 'create',
}) => {
  const [vehicleInfo, setVehicleInfo] = useState<VehicleInfo>({
    make: initialData?.make || '',
    model: initialData?.model || '',
    year: initialData?.year || new Date().getFullYear().toString(),
    color: initialData?.color || '',
    licensePlate: initialData?.licensePlate || '',
    vin: initialData?.vin || '',
    notes: initialData?.notes || '',
    timestamp: initialData?.timestamp || Date.now(),
    photos: initialData?.photos || [],
  });

  const [isSaving, setIsSaving] = useState(false);
  const [recentVehicles, setRecentVehicles] = useState<VehicleInfo[]>([]);
  const [showMakePicker, setShowMakePicker] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [makeSearchText, setMakeSearchText] = useState('');
  const [filteredMakes, setFilteredMakes] = useState(CAR_MAKES);

  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    loadRecentVehicles();
    setFilteredMakes(CAR_MAKES);
  }, []);

  useEffect(() => {
    // Filter makes based on search text
    const filtered = CAR_MAKES.filter(make =>
      make.toLowerCase().includes(makeSearchText.toLowerCase()),
    );
    setFilteredMakes(filtered);
  }, [makeSearchText]);

  const loadRecentVehicles = async () => {
    try {
      const stored = await AsyncStorage.getItem('@GSeatPro:RecentVehicles');
      if (stored) {
        const vehicles = JSON.parse(stored);
        setRecentVehicles(vehicles.slice(0, 5)); // Show last 5 vehicles
      }
    } catch (error) {
      console.error('Failed to load recent vehicles:', error);
    }
  };

  const saveRecentVehicle = async (vehicle: VehicleInfo) => {
    try {
      const stored = await AsyncStorage.getItem('@GSeatPro:RecentVehicles');
      let vehicles: VehicleInfo[] = stored ? JSON.parse(stored) : [];

      // Remove existing entry if updating
      vehicles = vehicles.filter(v => v.licensePlate !== vehicle.licensePlate);

      // Add new entry at the beginning
      vehicles.unshift(vehicle);

      // Keep only last 20 vehicles
      vehicles = vehicles.slice(0, 20);

      await AsyncStorage.setItem(
        '@GSeatPro:RecentVehicles',
        JSON.stringify(vehicles),
      );
    } catch (error) {
      console.error('Failed to save recent vehicle:', error);
    }
  };

  const validateForm = (): boolean => {
    const errors: string[] = [];

    if (!vehicleInfo.make.trim()) {
      errors.push('Make is required');
    }
    if (!vehicleInfo.model.trim()) {
      errors.push('Model is required');
    }
    if (!vehicleInfo.color.trim()) {
      errors.push('Color is required');
    }
    if (!vehicleInfo.licensePlate.trim()) {
      errors.push('License plate is required');
    } else if (vehicleInfo.licensePlate.length < 2) {
      errors.push('License plate must be at least 2 characters');
    }

    if (
      !vehicleInfo.year ||
      parseInt(vehicleInfo.year) < 1900 ||
      parseInt(vehicleInfo.year) > new Date().getFullYear() + 1
    ) {
      errors.push('Please enter a valid year');
    }

    if (errors.length > 0) {
      Alert.alert('Validation Error', errors.join('\n'));
      return false;
    }

    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }

    setIsSaving(true);
    Keyboard.dismiss();

    try {
      const vehicleToSave: VehicleInfo = {
        ...vehicleInfo,
        id: initialData?.id || `vehicle_${Date.now()}`,
        licensePlate: vehicleInfo.licensePlate.toUpperCase(),
        timestamp: mode === 'create' ? Date.now() : vehicleInfo.timestamp,
      };

      // Save to recent vehicles
      await saveRecentVehicle(vehicleToSave);

      // Callback to parent
      onVehicleSaved(vehicleToSave);

      // Show success and close
      Alert.alert('Success', 'Vehicle information saved successfully');
      onClose();
    } catch (error) {
      console.error('Failed to save vehicle:', error);
      Alert.alert('Error', 'Failed to save vehicle information');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRecentVehicleSelect = (vehicle: VehicleInfo) => {
    setVehicleInfo({
      ...vehicle,
      timestamp: Date.now(), // Update timestamp for new entry
      id: undefined, // Clear ID for new entry
    });
  };

  const handleInputChange = (field: keyof VehicleInfo, value: string) => {
    setVehicleInfo(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const renderMakeInput = () => (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>Make *</Text>
      <TouchableOpacity
        style={styles.pickerButton}
        onPress={() => setShowMakePicker(true)}>
        <Text
          style={[
            styles.pickerButtonText,
            !vehicleInfo.make && styles.placeholder,
          ]}>
          {vehicleInfo.make || 'Select Make'}
        </Text>
        <Search size={20} color="#666" />
      </TouchableOpacity>
    </View>
  );

  const renderColorInput = () => (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>Color *</Text>
      <TouchableOpacity
        style={styles.pickerButton}
        onPress={() => setShowColorPicker(true)}>
        <View style={styles.colorPreview}>
          {vehicleInfo.color && (
            <View
              style={[
                styles.colorSwatch,
                {backgroundColor: vehicleInfo.color.toLowerCase()},
              ]}
            />
          )}
          <Text
            style={[
              styles.pickerButtonText,
              !vehicleInfo.color && styles.placeholder,
            ]}>
            {vehicleInfo.color || 'Select Color'}
          </Text>
        </View>
      </TouchableOpacity>
    </View>
  );

  return (
    <Modal visible={true} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <X size={24} color="#666" />
          </TouchableOpacity>
          <Text style={styles.title}>
            {mode === 'edit' ? 'Edit Vehicle' : 'Quick Vehicle Entry'}
          </Text>
          <TouchableOpacity onPress={handleSave} disabled={isSaving}>
            {isSaving ? (
              <ActivityIndicator color="#007AFF" />
            ) : (
              <Save size={24} color="#007AFF" />
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          ref={scrollViewRef}
          style={styles.content}
          showsVerticalScrollIndicator={false}>
          {/* Recent Vehicles */}
          {mode === 'create' && recentVehicles.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Recent Vehicles</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.recentList}>
                {recentVehicles.map((vehicle, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.recentItem}
                    onPress={() => handleRecentVehicleSelect(vehicle)}>
                    <Car size={24} color="#007AFF" />
                    <Text style={styles.recentMake}>{vehicle.make}</Text>
                    <Text style={styles.recentModel}>{vehicle.model}</Text>
                    <Text style={styles.recentPlate}>
                      {vehicle.licensePlate}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Vehicle Information Form */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Vehicle Information</Text>

            {/* Make */}
            {renderMakeInput()}

            {/* Model */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Model *</Text>
              <TextInput
                style={styles.textInput}
                value={vehicleInfo.model}
                onChangeText={value => handleInputChange('model', value)}
                placeholder="e.g., Camry, Accord, Model S"
                autoCapitalize="words"
                autoCorrect={false}
              />
            </View>

            {/* Year and Color Row */}
            <View style={styles.row}>
              <View style={styles.halfWidth}>
                <Text style={styles.label}>Year *</Text>
                <TextInput
                  style={styles.textInput}
                  value={vehicleInfo.year}
                  onChangeText={value => handleInputChange('year', value)}
                  placeholder="2024"
                  keyboardType="numeric"
                  maxLength={4}
                />
              </View>

              <View style={styles.halfWidth}>{renderColorInput()}</View>
            </View>

            {/* License Plate */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>License Plate *</Text>
              <TextInput
                style={[styles.textInput, styles.licensePlateInput]}
                value={vehicleInfo.licensePlate}
                onChangeText={value =>
                  handleInputChange('licensePlate', value.toUpperCase())
                }
                placeholder="ABC123"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={10}
              />
            </View>

            {/* VIN (Optional) */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>VIN (Optional)</Text>
              <TextInput
                style={styles.textInput}
                value={vehicleInfo.vin}
                onChangeText={value => handleInputChange('vin', value)}
                placeholder="17-character vehicle identification number"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={17}
              />
            </View>

            {/* Notes */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Notes (Optional)</Text>
              <TextInput
                style={[styles.textInput, styles.notesInput]}
                value={vehicleInfo.notes}
                onChangeText={value => handleInputChange('notes', value)}
                placeholder="Any additional notes about the vehicle..."
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.actionSection}>
            <TouchableOpacity style={styles.secondaryButton} onPress={onClose}>
              <Text style={styles.secondaryButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.primaryButton, isSaving && styles.disabledButton]}
              onPress={handleSave}
              disabled={isSaving}>
              {isSaving ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <CheckCircle size={20} color="#ffffff" />
                  <Text style={styles.primaryButtonText}>Save Vehicle</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Make Picker Modal */}
        <Modal visible={showMakePicker} transparent animationType="slide">
          <View style={styles.pickerOverlay}>
            <View style={styles.pickerContainer}>
              <View style={styles.pickerHeader}>
                <TouchableOpacity onPress={() => setShowMakePicker(false)}>
                  <Text style={styles.pickerCancel}>Cancel</Text>
                </TouchableOpacity>
                <Text style={styles.pickerTitle}>Select Make</Text>
                <TouchableOpacity onPress={() => setShowMakePicker(false)}>
                  <Text style={styles.pickerDone}>Done</Text>
                </TouchableOpacity>
              </View>

              {/* Search */}
              <View style={styles.searchContainer}>
                <Search size={20} color="#666" style={styles.searchIcon} />
                <TextInput
                  style={styles.searchInput}
                  value={makeSearchText}
                  onChangeText={setMakeSearchText}
                  placeholder="Search makes..."
                  autoFocus
                />
              </View>

              <ScrollView style={styles.pickerList}>
                {filteredMakes.map((make, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.pickerItem,
                      vehicleInfo.make === make && styles.selectedPickerItem,
                    ]}
                    onPress={() => {
                      handleInputChange('make', make);
                      setShowMakePicker(false);
                      setMakeSearchText('');
                    }}>
                    <Text
                      style={[
                        styles.pickerItemText,
                        vehicleInfo.make === make &&
                          styles.selectedPickerItemText,
                      ]}>
                      {make}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Color Picker Modal */}
        <Modal visible={showColorPicker} transparent animationType="slide">
          <View style={styles.pickerOverlay}>
            <View style={styles.pickerContainer}>
              <View style={styles.pickerHeader}>
                <TouchableOpacity onPress={() => setShowColorPicker(false)}>
                  <Text style={styles.pickerCancel}>Cancel</Text>
                </TouchableOpacity>
                <Text style={styles.pickerTitle}>Select Color</Text>
                <TouchableOpacity onPress={() => setShowColorPicker(false)}>
                  <Text style={styles.pickerDone}>Done</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.colorGrid}
                contentContainerStyle={styles.colorGridContent}>
                {CAR_COLORS.map((color, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.colorItem,
                      vehicleInfo.color === color && styles.selectedColorItem,
                    ]}
                    onPress={() => {
                      handleInputChange('color', color);
                      setShowColorPicker(false);
                    }}>
                    <View
                      style={[
                        styles.colorSwatch,
                        {backgroundColor: color.toLowerCase()},
                      ]}
                    />
                    <Text
                      style={[
                        styles.colorItemText,
                        vehicleInfo.color === color &&
                          styles.selectedColorItemText,
                      ]}>
                      {color}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  recentList: {
    marginTop: 10,
  },
  recentItem: {
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#f8f9ff',
    borderRadius: 8,
    marginRight: 10,
    minWidth: 100,
    borderWidth: 1,
    borderColor: '#e0e7ff',
  },
  recentMake: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginTop: 5,
  },
  recentModel: {
    fontSize: 12,
    color: '#666',
  },
  recentPlate: {
    fontSize: 12,
    fontWeight: '500',
    color: '#007AFF',
    marginTop: 2,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#ffffff',
  },
  licensePlateInput: {
    textTransform: 'uppercase',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 2,
  },
  notesInput: {
    height: 80,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfWidth: {
    width: '48%',
  },
  pickerButton: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerButtonText: {
    fontSize: 16,
    color: '#333',
  },
  placeholder: {
    color: '#999',
  },
  colorPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  colorSwatch: {
    width: 20,
    height: 20,
    borderRadius: 10,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  actionSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 30,
    gap: 15,
  },
  secondaryButton: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#666',
  },
  primaryButton: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 8,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  // Modal styles
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  pickerContainer: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    maxHeight: '80%',
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  pickerCancel: {
    fontSize: 16,
    color: '#666',
  },
  pickerDone: {
    fontSize: 16,
    fontWeight: '500',
    color: '#007AFF',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 15,
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  pickerList: {
    maxHeight: 300,
  },
  pickerItem: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  selectedPickerItem: {
    backgroundColor: '#e3f2fd',
  },
  pickerItemText: {
    fontSize: 16,
    color: '#333',
  },
  selectedPickerItemText: {
    color: '#007AFF',
    fontWeight: '500',
  },
  colorGrid: {
    maxHeight: 300,
  },
  colorGridContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
  },
  colorItem: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  selectedColorItem: {
    backgroundColor: '#e3f2fd',
  },
  colorItemText: {
    fontSize: 16,
    color: '#333',
    marginLeft: 10,
  },
  selectedColorItemText: {
    color: '#007AFF',
    fontWeight: '500',
  },
});

export default VehicleQuickEntry;
