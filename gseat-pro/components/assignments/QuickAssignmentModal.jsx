/**
 * Quick Assignment Creation Modal
 * Streamlined interface for creating assignments on-the-spot
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { useLocationContext } from '../../contexts/LocationContext';
import QuickAssignmentService from '../../services/QuickAssignmentService';
import logger from '../../utils/logger/LoggerService';

const QuickAssignmentModal = ({ visible, onClose, onAssignmentCreated }) => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { currentLocationCoords } = useLocationContext();
  
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1); // 1: Location, 2: Product, 3: Confirm
  const [locations, setLocations] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [loadingLocations, setLoadingLocations] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Load available locations when modal opens
  useEffect(() => {
    if (visible && user?.valetProfile?.id) {
      loadAvailableLocations();
    }
  }, [visible, user?.valetProfile?.id, currentLocationCoords]);

  // Load products when location is selected
  useEffect(() => {
    if (selectedLocation?.client_id) {
      loadAvailableProducts();
    }
  }, [selectedLocation]);

  const loadAvailableLocations = async () => {
    try {
      setLoadingLocations(true);
      QuickAssignmentService.setCurrentLocation(currentLocationCoords);
      
      const availableLocations = await QuickAssignmentService.getAvailableLocations(
        currentLocationCoords,
        user.valetProfile.id
      );
      
      setLocations(availableLocations);
      
      if (availableLocations.length === 0) {
        Alert.alert(
          'No Locations Available',
          'You don\'t have roster access to any locations. Contact your KOT for assignment access.',
          [{ text: 'OK', onPress: onClose }]
        );
      }
    } catch (error) {
      logger.error('Error loading locations:', error);
      Alert.alert('Error', 'Failed to load available locations');
    } finally {
      setLoadingLocations(false);
    }
  };

  const loadAvailableProducts = async () => {
    try {
      setLoadingProducts(true);
      const availableProducts = await QuickAssignmentService.getAvailableProducts(
        selectedLocation.client_id
      );
      
      setProducts(availableProducts);
      
      // Auto-select "Valet" if available
      const valetProduct = availableProducts.find(p => 
        p.name.toLowerCase() === 'valet'
      );
      if (valetProduct) {
        setSelectedProduct(valetProduct);
      }
    } catch (error) {
      logger.error('Error loading products:', error);
      Alert.alert('Error', 'Failed to load available products');
    } finally {
      setLoadingProducts(false);
    }
  };

  const handleLocationSelect = (location) => {
    setSelectedLocation(location);
    setSelectedProduct(null); // Reset product selection
    setStep(2);
  };

  const handleProductSelect = (product) => {
    setSelectedProduct(product);
    setStep(3);
  };

  const handleCreateAssignment = async () => {
    if (!selectedLocation || !selectedProduct) {
      Alert.alert('Error', 'Please select both location and product');
      return;
    }

    try {
      setLoading(true);
      
      // Create assignment data
      const now = new Date();
      const startTime = now.toTimeString().slice(0, 5); // HH:MM format
      const endTime = new Date(now.getTime() + 8 * 60 * 60 * 1000).toTimeString().slice(0, 5); // +8 hours
      
      const assignmentData = {
        client_id: selectedLocation.client_id,
        location_id: selectedLocation.id,
        product_id: selectedProduct.id,
        date: now.toISOString().split('T')[0], // YYYY-MM-DD format
        start_time: startTime,
        end_time: endTime,
        service_category: selectedProduct.service_category || 'valet',
        base_rate: selectedProduct.valet_rate || 25,
        rate_type: selectedProduct.rate_type || 'flat',
        metadata: {
          quick_create: true,
          location_name: selectedLocation.displayName,
          product_name: selectedProduct.name,
          client_logo: selectedLocation.clientLogo,
          rate_type: selectedProduct.rate_type || 'flat',
          valet_rate: selectedProduct.valet_rate || 25
        }
      };

      const result = await QuickAssignmentService.createQuickAssignment(
        assignmentData,
        user.valetProfile.id
      );

      Alert.alert(
        'Assignment Created!',
        `You've been checked into your ${selectedProduct.name} shift at ${selectedLocation.displayName}. Have a great shift!`,
        [
          {
            text: 'OK',
            onPress: () => {
              onAssignmentCreated?.(result.assignment);
              handleClose();
            }
          }
        ]
      );

    } catch (error) {
      logger.error('Error creating quick assignment:', error);
      Alert.alert(
        'Error',
        error.message || 'Failed to create assignment. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setStep(1);
    setSelectedLocation(null);
    setSelectedProduct(null);
    setLocations([]);
    setProducts([]);
    onClose();
  };

  const formatDistance = (distance) => {
    if (distance === Infinity) return 'Unknown distance';
    if (distance < 1000) return `${distance}m away`;
    return `${(distance / 1000).toFixed(1)}km away`;
  };

  const renderLocationStep = () => (
    <View style={styles.stepContainer}>
      <Text style={[styles.stepTitle, { color: colors.text }]}>
        Select Location
      </Text>
      <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>
        Choose where you want to work (organized by distance)
      </Text>
      
      {loadingLocations ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : (
        <ScrollView style={styles.optionsList}>
          {locations.map((location) => (
            <TouchableOpacity
              key={location.id}
              style={[
                styles.optionItem,
                { 
                  backgroundColor: location.isEligible ? colors.card : colors.cardDisabled,
                  borderColor: location.isEligible ? colors.border : colors.borderDisabled
                }
              ]}
              onPress={() => location.isEligible && handleLocationSelect(location)}
              disabled={!location.isEligible}
            >
              <View style={styles.optionContent}>
                <View style={styles.optionHeader}>
                  <Text style={[
                    styles.optionTitle,
                    { color: location.isEligible ? colors.text : colors.textDisabled }
                  ]}>
                    {location.displayName}
                  </Text>
                  {!location.isEligible && (
                    <Icon name="lock" size={16} color={colors.textDisabled} />
                  )}
                </View>
                <Text style={[
                  styles.optionSubtitle,
                  { color: location.isEligible ? colors.textSecondary : colors.textDisabled }
                ]}>
                  {location.clientName} • {formatDistance(location.distance)}
                </Text>
                {!location.isEligible && (
                  <Text style={[styles.eligibilityText, { color: colors.warning }]}>
                    Not rostered at this location
                  </Text>
                )}
              </View>
              <Icon 
                name="chevron-right" 
                size={20} 
                color={location.isEligible ? colors.textSecondary : colors.textDisabled} 
              />
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );

  const renderProductStep = () => (
    <View style={styles.stepContainer}>
      <Text style={[styles.stepTitle, { color: colors.text }]}>
        Select Service
      </Text>
      <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>
        What type of service will you provide?
      </Text>
      
      {loadingProducts ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : (
        <ScrollView style={styles.optionsList}>
          {products.map((product) => (
            <TouchableOpacity
              key={product.id}
              style={[
                styles.optionItem,
                { 
                  backgroundColor: colors.card,
                  borderColor: selectedProduct?.id === product.id ? colors.primary : colors.border
                }
              ]}
              onPress={() => handleProductSelect(product)}
            >
              <View style={styles.optionContent}>
                <Text style={[styles.optionTitle, { color: colors.text }]}>
                  {product.name}
                </Text>
                <Text style={[styles.optionSubtitle, { color: colors.textSecondary }]}>
                  ${product.valet_rate || 25}/hour • {product.service_category || 'Service'}
                </Text>
              </View>
              <Icon name="chevron-right" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );

  const renderConfirmStep = () => (
    <View style={styles.stepContainer}>
      <Text style={[styles.stepTitle, { color: colors.text }]}>
        Confirm & Check In
      </Text>
      <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>
        Ready to start your shift?
      </Text>
      
      <View style={[styles.confirmCard, { backgroundColor: colors.card }]}>
        <View style={styles.confirmRow}>
          <Icon name="map-marker" size={20} color={colors.primary} />
          <View style={styles.confirmText}>
            <Text style={[styles.confirmLabel, { color: colors.textSecondary }]}>Location</Text>
            <Text style={[styles.confirmValue, { color: colors.text }]}>
              {selectedLocation?.displayName}
            </Text>
          </View>
        </View>
        
        <View style={styles.confirmRow}>
          <Icon name="briefcase" size={20} color={colors.primary} />
          <View style={styles.confirmText}>
            <Text style={[styles.confirmLabel, { color: colors.textSecondary }]}>Service</Text>
            <Text style={[styles.confirmValue, { color: colors.text }]}>
              {selectedProduct?.name} (${selectedProduct?.valet_rate || 25}/hr)
            </Text>
          </View>
        </View>
        
        <View style={styles.confirmRow}>
          <Icon name="clock" size={20} color={colors.primary} />
          <View style={styles.confirmText}>
            <Text style={[styles.confirmLabel, { color: colors.textSecondary }]}>Start Time</Text>
            <Text style={[styles.confirmValue, { color: colors.text }]}>
              Now ({new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
            </Text>
          </View>
        </View>
      </View>
      
      <TouchableOpacity
        style={[styles.createButton, { backgroundColor: colors.primary }]}
        onPress={handleCreateAssignment}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="white" />
        ) : (
          <>
            <Icon name="check-circle" size={20} color="white" />
            <Text style={styles.createButtonText}>Create & Check In</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton} testID="close-button">
            <Icon name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Quick Assignment
          </Text>
          <View style={styles.placeholder} />
        </View>
        
        <View style={styles.progressContainer}>
          {[1, 2, 3].map((stepNumber) => (
            <View
              key={stepNumber}
              style={[
                styles.progressStep,
                {
                  backgroundColor: step >= stepNumber ? colors.primary : colors.border
                }
              ]}
            />
          ))}
        </View>
        
        {step === 1 && renderLocationStep()}
        {step === 2 && renderProductStep()}
        {step === 3 && renderConfirmStep()}
        
        {step > 1 && (
          <TouchableOpacity
            style={[styles.backButton, { backgroundColor: colors.card }]}
            onPress={() => setStep(step - 1)}
          >
            <Icon name="arrow-left" size={20} color={colors.text} />
            <Text style={[styles.backButtonText, { color: colors.text }]}>Back</Text>
          </TouchableOpacity>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  closeButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  placeholder: {
    width: 40,
  },
  progressContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  progressStep: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  stepContainer: {
    flex: 1,
    padding: 16,
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
  },
  stepSubtitle: {
    fontSize: 16,
    marginBottom: 24,
  },
  loader: {
    marginTop: 40,
  },
  optionsList: {
    flex: 1,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  optionContent: {
    flex: 1,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
  },
  optionSubtitle: {
    fontSize: 14,
    marginTop: 4,
  },
  eligibilityText: {
    fontSize: 12,
    marginTop: 4,
    fontStyle: 'italic',
  },
  confirmCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  confirmText: {
    marginLeft: 12,
    flex: 1,
  },
  confirmLabel: {
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  confirmValue: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 2,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  createButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    margin: 16,
    borderRadius: 8,
    gap: 8,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
});

export default QuickAssignmentModal;
