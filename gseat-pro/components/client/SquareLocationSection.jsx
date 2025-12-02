/**
 * Square Location Section - Map ODV Client to Square Location
 * Essential for payment processing at correct location
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
  TextInput,
  ScrollView,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import logger from '../../utils/logger/LoggerService';

const SquareLocationSection = ({ attributes, updateAttribute, clientName }) => {
  const [squareLocations, setSquareLocations] = useState([]);
  const [loadingLocations, setLoadingLocations] = useState(false);
  const [accessToken, setAccessToken] = useState('');
  const [showTokenInput, setShowTokenInput] = useState(false);

  const currentLocationId = attributes.squareLocationId;
  const squareEnabled = attributes.squareEnabled === true;

  const fetchSquareLocations = async () => {
    if (!accessToken.trim()) {
      Alert.alert('Access Token Required', 'Please enter your Square access token to fetch locations');
      setShowTokenInput(true);
      return;
    }

    try {
      setLoadingLocations(true);

      const response = await fetch('https://connect.squareup.com/v2/locations', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'Square-Version': '2024-01-17'
        }
      });

      const data = await response.json();

      if (data.errors) {
        throw new Error(data.errors[0].detail || 'Failed to fetch Square locations');
      }

      setSquareLocations(data.locations || []);
      setShowTokenInput(false);

      if (data.locations && data.locations.length === 0) {
        Alert.alert('No Locations', 'No Square locations found in this account');
      }
    } catch (error) {
      logger.error('Square locations fetch failed:', error);
      Alert.alert(
        'Error',
        error.message || 'Failed to fetch Square locations. Check your access token.'
      );
    } finally {
      setLoadingLocations(false);
    }
  };

  const selectSquareLocation = (location) => {
    // Update multiple attributes at once
    updateAttribute('squareLocationId', location.id);
    updateAttribute('squareEnabled', true);
    updateAttribute('squareMappedAt', new Date().toISOString());
    updateAttribute('squareLocationData', {
      name: location.name,
      address: location.address,
      timezone: location.timezone,
      currency: location.currency,
      status: location.status,
      merchantId: location.merchant_id
    });

    Alert.alert(
      'Location Mapped',
      `${clientName} is now connected to Square location: ${location.name}`
    );
  };

  const disconnectSquare = () => {
    Alert.alert(
      'Disconnect Square Location?',
      'Payment processing will not work until you reconnect',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: () => {
            updateAttribute('squareLocationId', null);
            updateAttribute('squareEnabled', false);
            updateAttribute('squareUnmappedAt', new Date().toISOString());
          }
        }
      ]
    );
  };

  const getCurrentLocationInfo = () => {
    if (!currentLocationId) return null;

    const locationData = attributes.squareLocationData;
    if (!locationData) return null;

    return locationData;
  };

  const locationInfo = getCurrentLocationInfo();

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Square Payment Integration</Text>

      {/* Current Square Location Status */}
      {currentLocationId && locationInfo ? (
        <View style={styles.connectedCard}>
          <View style={styles.connectedHeader}>
            <Ionicons name="checkmark-circle" size={24} color="#10B981" />
            <Text style={styles.connectedText}>Connected to Square</Text>
          </View>

          <View style={styles.locationDetails}>
            <Text style={styles.locationName}>{locationInfo.name}</Text>
            {locationInfo.address && (
              <Text style={styles.locationAddress}>
                {locationInfo.address.address_line_1}
              </Text>
            )}
            <View style={styles.locationMeta}>
              <Text style={styles.locationMetaText}>
                ID: {currentLocationId.substring(0, 12)}...
              </Text>
              <Text style={styles.locationMetaText}>
                {locationInfo.currency || 'USD'}
              </Text>
              <Text style={[
                styles.locationStatus,
                locationInfo.status === 'ACTIVE' ? styles.statusActive : styles.statusInactive
              ]}>
                {locationInfo.status || 'UNKNOWN'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.disconnectButton}
            onPress={disconnectSquare}
          >
            <Text style={styles.disconnectButtonText}>Disconnect</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.disconnectedCard}>
          <Ionicons name="alert-circle" size={48} color="#F59E0B" />
          <Text style={styles.disconnectedTitle}>Not Connected to Square</Text>
          <Text style={styles.disconnectedText}>
            Payment processing requires Square location mapping
          </Text>

          {!showTokenInput ? (
            <TouchableOpacity
              style={styles.connectButton}
              onPress={() => setShowTokenInput(true)}
            >
              <Ionicons name="link" size={20} color={COLORS.darkBg} style={styles.buttonIcon} />
              <Text style={styles.connectButtonText}>Connect Square Location</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.tokenInputContainer}>
              <Text style={styles.inputLabel}>Square Access Token</Text>
              <TextInput
                style={styles.tokenInput}
                value={accessToken}
                onChangeText={setAccessToken}
                placeholder="Enter Square access token..."
                placeholderTextColor={COLORS.textSecondary}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={styles.tokenActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => {
                    setShowTokenInput(false);
                    setAccessToken('');
                  }}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.fetchButton}
                  onPress={fetchSquareLocations}
                  disabled={loadingLocations || !accessToken.trim()}
                >
                  {loadingLocations ? (
                    <ActivityIndicator size="small" color={COLORS.darkBg} />
                  ) : (
                    <Text style={styles.fetchButtonText}>Fetch Locations</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      {/* Square Locations List */}
      {squareLocations.length > 0 && (
        <View style={styles.locationsContainer}>
          <Text style={styles.locationsTitle}>
            Select Square Location ({squareLocations.length} found)
          </Text>
          <ScrollView style={styles.locationsList} nestedScrollEnabled>
            {squareLocations.map((location) => (
              <TouchableOpacity
                key={location.id}
                style={[
                  styles.locationItem,
                  currentLocationId === location.id && styles.locationItemSelected
                ]}
                onPress={() => selectSquareLocation(location)}
              >
                <View style={styles.locationItemContent}>
                  <Text style={styles.locationItemName}>{location.name}</Text>
                  {location.address && (
                    <Text style={styles.locationItemAddress}>
                      {location.address.address_line_1}
                    </Text>
                  )}
                  <View style={styles.locationItemMeta}>
                    <Text style={styles.locationItemMetaText}>
                      {location.currency || 'USD'}
                    </Text>
                    <Text style={[
                      styles.locationItemStatus,
                      location.status === 'ACTIVE' ? styles.statusActive : styles.statusInactive
                    ]}>
                      {location.status}
                    </Text>
                  </View>
                </View>
                {currentLocationId === location.id && (
                  <Ionicons name="checkmark-circle" size={24} color={COLORS.vegasGold} />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Help Text */}
      <Text style={styles.helpText}>
        💡 Square location must be connected to process curbside payments, group billing, and tips
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 16,
  },
  connectedCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 12,
    padding: 16,
  },
  connectedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  connectedText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10B981',
    marginLeft: 8,
  },
  locationDetails: {
    marginVertical: 12,
  },
  locationName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  locationAddress: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  locationMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  locationMetaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  locationStatus: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusActive: {
    color: '#10B981',
  },
  statusInactive: {
    color: '#F59E0B',
  },
  disconnectButton: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  disconnectButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#EF4444',
  },
  disconnectedCard: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
  },
  disconnectedTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#F59E0B',
    marginTop: 12,
    marginBottom: 4,
  },
  disconnectedText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonIcon: {
    marginRight: 8,
  },
  connectButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.darkBg,
  },
  tokenInputContainer: {
    width: '100%',
    marginTop: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  tokenInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    padding: 12,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  tokenActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  fetchButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: COLORS.vegasGold,
    alignItems: 'center',
  },
  fetchButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.darkBg,
  },
  locationsContainer: {
    marginTop: 16,
  },
  locationsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.vegasGold,
    marginBottom: 12,
  },
  locationsList: {
    maxHeight: 300,
  },
  locationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    marginBottom: 8,
  },
  locationItemSelected: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderColor: COLORS.vegasGold,
  },
  locationItemContent: {
    flex: 1,
  },
  locationItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  locationItemAddress: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  locationItemMeta: {
    flexDirection: 'row',
    gap: 12,
  },
  locationItemMetaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  locationItemStatus: {
    fontSize: 12,
    fontWeight: '600',
  },
  helpText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    marginTop: 16,
    lineHeight: 18,
  },
});

export default SquareLocationSection;
