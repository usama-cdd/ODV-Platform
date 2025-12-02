// components/assignments/LocationSelectorDropdown.jsx
// Location selector with client logos and search for Schedules tab

import React, {useState, useMemo} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  FlatList,
  Image,
  StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const LocationSelectorDropdown = ({
  locations = [],
  selectedLocation,
  onSelectLocation,
  placeholder = 'Select Location',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Filter locations by search query
  const filteredLocations = useMemo(() => {
    if (!searchQuery.trim()) return locations;
    const query = searchQuery.toLowerCase();
    return locations.filter(location =>
      location.name?.toLowerCase().includes(query) ||
      location.client_name?.toLowerCase().includes(query)
    );
  }, [locations, searchQuery]);

  const selectedLocationData = locations.find(loc => loc.id === selectedLocation);

  const renderLocationItem = ({item}) => (
    <TouchableOpacity
      style={[
        styles.locationItem,
        item.id === selectedLocation && styles.locationItemSelected,
      ]}
      onPress={() => {
        onSelectLocation(item.id);
        setIsOpen(false);
        setSearchQuery('');
      }}>
      {/* Client Logo */}
      <View style={styles.logoContainer}>
        {item.logo_url ? (
          <Image
            source={{uri: item.logo_url}}
            style={styles.logo}
            resizeMode="contain"
          />
        ) : (
          <View style={styles.logoPlaceholder}>
            <Icon name="office-building" size={20} color="#AEA36D" />
          </View>
        )}
      </View>

      {/* Location Details */}
      <View style={styles.locationDetails}>
        <Text style={styles.locationName} numberOfLines={1}>
          {item.name}
        </Text>
        {item.client_name && (
          <Text style={styles.clientName} numberOfLines={1}>
            {item.client_name}
          </Text>
        )}
      </View>

      {/* Selected Indicator */}
      {item.id === selectedLocation && (
        <Icon name="check-circle" size={24} color="#AEA36D" />
      )}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Dropdown Trigger */}
      <TouchableOpacity
        style={styles.trigger}
        onPress={() => setIsOpen(true)}>
        <View style={styles.triggerContent}>
          {selectedLocationData?.logo_url ? (
            <Image
              source={{uri: selectedLocationData.logo_url}}
              style={styles.triggerLogo}
              resizeMode="contain"
            />
          ) : (
            <Icon name="map-marker" size={20} color="#AEA36D" />
          )}
          <View style={styles.triggerText}>
            <Text style={styles.selectedText} numberOfLines={1}>
              {selectedLocationData?.name || placeholder}
            </Text>
            {selectedLocationData?.client_name && (
              <Text style={styles.selectedSubtext} numberOfLines={1}>
                {selectedLocationData.client_name}
              </Text>
            )}
          </View>
        </View>
        <Icon
          name={isOpen ? 'chevron-up' : 'chevron-down'}
          size={24}
          color="#AEA36D"
        />
      </TouchableOpacity>

      {/* Dropdown Modal */}
      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsOpen(false)}>
          <View style={styles.modalContent} onStartShouldSetResponder={() => true}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Location</Text>
              <TouchableOpacity onPress={() => setIsOpen(false)}>
                <Icon name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            {/* Search Bar */}
            <View style={styles.searchContainer}>
              <Icon name="magnify" size={20} color="#666" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search locations or clients..."
                placeholderTextColor="#666"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoFocus
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Icon name="close-circle" size={20} color="#666" />
                </TouchableOpacity>
              )}
            </View>

            {/* "All Locations" Option */}
            <TouchableOpacity
              style={[
                styles.locationItem,
                !selectedLocation && styles.locationItemSelected,
              ]}
              onPress={() => {
                onSelectLocation(null);
                setIsOpen(false);
                setSearchQuery('');
              }}>
              <View style={styles.logoContainer}>
                <View style={styles.logoPlaceholder}>
                  <Icon name="view-grid" size={20} color="#AEA36D" />
                </View>
              </View>
              <View style={styles.locationDetails}>
                <Text style={styles.locationName}>All Locations</Text>
                <Text style={styles.clientName}>View all schedules</Text>
              </View>
              {!selectedLocation && (
                <Icon name="check-circle" size={24} color="#AEA36D" />
              )}
            </TouchableOpacity>

            {/* Locations List */}
            <FlatList
              data={filteredLocations}
              keyExtractor={item => item.id}
              renderItem={renderLocationItem}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Icon name="map-marker-off" size={48} color="#666" />
                  <Text style={styles.emptyText}>No locations found</Text>
                </View>
              }
              style={styles.locationsList}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginVertical: 12,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  triggerContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  triggerLogo: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#2a2a2a',
  },
  triggerText: {
    flex: 1,
  },
  selectedText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  selectedSubtext: {
    color: '#999',
    fontSize: 13,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    width: '90%',
    maxHeight: '80%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  modalTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2a2a2a',
    margin: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 8,
  },
  searchIcon: {
    marginRight: 4,
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
    paddingVertical: 12,
  },
  locationsList: {
    maxHeight: 400,
  },
  locationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
    gap: 12,
  },
  locationItemSelected: {
    backgroundColor: '#2a2a2a',
  },
  logoContainer: {
    width: 48,
    height: 48,
    borderRadius: 8,
    overflow: 'hidden',
  },
  logo: {
    width: '100%',
    height: '100%',
    backgroundColor: '#2a2a2a',
  },
  logoPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#2a2a2a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  locationDetails: {
    flex: 1,
  },
  locationName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  clientName: {
    color: '#999',
    fontSize: 13,
    marginTop: 2,
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    color: '#666',
    fontSize: 15,
    marginTop: 12,
  },
});

export default LocationSelectorDropdown;
