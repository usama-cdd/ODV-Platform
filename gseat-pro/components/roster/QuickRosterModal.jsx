/**
 * Quick Roster Management - Field-Optimized for GSEAT Pro
 * Add valets to client roster from the field
 * Badge-gated: KOT, Council, GOD, Architect
 *
 * Use Case: In the field, need to quickly roster a valet at current location
 * Flow: Search valet → Select products → Activate → Done (4 taps max)
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import { supabase } from '../../lib/supabase';
import UnifiedAuthService from '../../services/UnifiedAuthService';
import logger from '../../utils/logger/LoggerService';

const QuickRosterModal = ({ visible, onClose, clientId, clientName }) => {
  const [hasAccess, setHasAccess] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  // Selected valet
  const [selectedValet, setSelectedValet] = useState(null);

  // Products state
  const [availableProducts, setAvailableProducts] = useState([]);
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Roster creation state
  const [processing, setProcessing] = useState(false);

  // Check badge access
  useEffect(() => {
    checkBadgeAccess();
  }, []);

  // Load products when modal opens
  useEffect(() => {
    if (visible && clientId) {
      loadClientProducts();
    }
  }, [visible, clientId]);

  const checkBadgeAccess = async () => {
    try {
      setCheckingAccess(true);
      const isKOT = await UnifiedAuthService.hasBadge('kot-manager');
      const isCouncil = await UnifiedAuthService.hasBadge('council-member');
      const isGOD = await UnifiedAuthService.hasBadge('god');
      const isArchitect = await UnifiedAuthService.hasBadge('architect');

      if (isKOT || isCouncil || isGOD || isArchitect) {
        setHasAccess(true);
      } else {
        Alert.alert(
          'Access Denied',
          'You need KOT, Council, GOD, or Architect badge to manage rosters',
          [{ text: 'OK', onPress: onClose }]
        );
      }
    } catch (error) {
      logger.error('Error checking badge access:', error);
      Alert.alert('Error', 'Failed to verify access', [
        { text: 'OK', onPress: onClose }
      ]);
    } finally {
      setCheckingAccess(false);
    }
  };

  const loadClientProducts = async () => {
    try {
      setLoadingProducts(true);
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('client_id', clientId)
        .eq('active', true)
        .order('name');

      if (error) throw error;

      setAvailableProducts(data || []);

      // Pre-select first product if available
      if (data && data.length > 0) {
        setSelectedProducts([data[0].id]);
      }
    } catch (error) {
      logger.error('Failed to load products:', error);
      // Don't block on product load failure
      setAvailableProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  const searchValets = async (query) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    try {
      setSearching(true);

      // Search by name, email, or phone
      const { data, error } = await supabase
        .from('valets')
        .select('*')
        .or(`display_name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%,first_name.ilike.%${query}%,last_name.ilike.%${query}%`)
        .eq('status', 'active')
        .limit(10);

      if (error) throw error;

      setSearchResults(data || []);
    } catch (error) {
      logger.error('Valet search failed:', error);
      Alert.alert('Error', 'Failed to search valets');
    } finally {
      setSearching(false);
    }
  };

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      searchValets(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const selectValet = (valet) => {
    setSelectedValet(valet);
    setSearchQuery('');
    setSearchResults([]);
  };

  const toggleProduct = (productId) => {
    setSelectedProducts(prev =>
      prev.includes(productId)
        ? prev.filter(id => id !== productId)
        : [...prev, productId]
    );
  };

  const handleCreateRoster = async () => {
    try {
      if (!selectedValet) {
        Alert.alert('No Valet', 'Please select a valet');
        return;
      }

      if (selectedProducts.length === 0) {
        Alert.alert('No Products', 'Please select at least one product/position');
        return;
      }

      setProcessing(true);

      // Check if valet already has roster at this client
      const { data: existingRoster } = await supabase
        .from('rosters')
        .select('id')
        .eq('user_id', selectedValet.id)
        .eq('client_id', clientId)
        .maybeSingle();

      if (existingRoster) {
        Alert.alert(
          'Already Rostered',
          `${selectedValet.display_name} is already on the roster at ${clientName}. Would you like to update their products?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Update',
              onPress: async () => {
                await updateExistingRoster(existingRoster.id);
              },
            },
          ]
        );
        setProcessing(false);
        return;
      }

      // Create roster entries for each selected product
      const rosterEntries = selectedProducts.map(productId => ({
        user_id: selectedValet.id,
        client_id: clientId,
        product_id: productId,
        start_date: new Date().toISOString().split('T')[0],
        end_date: null, // Open-ended
        active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));

      const { error: rosterError } = await supabase
        .from('rosters')
        .insert(rosterEntries);

      if (rosterError) throw rosterError;

      Alert.alert(
        'Success',
        `${selectedValet.display_name} added to ${clientName} roster!\n${selectedProducts.length} product(s) activated.`,
        [{ text: 'OK', onPress: () => onClose(true) }]
      );

      // Reset form
      setSelectedValet(null);
      setSelectedProducts([]);
    } catch (error) {
      logger.error('Roster creation failed:', error);
      Alert.alert('Error', error.message || 'Failed to create roster');
    } finally {
      setProcessing(false);
    }
  };

  const updateExistingRoster = async (rosterId) => {
    try {
      setProcessing(true);

      // Delete existing roster entries for this valet/client
      await supabase
        .from('rosters')
        .delete()
        .eq('user_id', selectedValet.id)
        .eq('client_id', clientId);

      // Create new entries with selected products
      const rosterEntries = selectedProducts.map(productId => ({
        user_id: selectedValet.id,
        client_id: clientId,
        product_id: productId,
        start_date: new Date().toISOString().split('T')[0],
        end_date: null,
        active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));

      const { error } = await supabase
        .from('rosters')
        .insert(rosterEntries);

      if (error) throw error;

      Alert.alert(
        'Updated',
        `Roster updated for ${selectedValet.display_name}`,
        [{ text: 'OK', onPress: () => onClose(true) }]
      );

      setSelectedValet(null);
      setSelectedProducts([]);
    } catch (error) {
      logger.error('Roster update failed:', error);
      Alert.alert('Error', 'Failed to update roster');
    } finally {
      setProcessing(false);
    }
  };

  if (checkingAccess) {
    return (
      <Modal visible={visible} transparent animationType="fade">
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.loadingText}>Checking access...</Text>
        </View>
      </Modal>
    );
  }

  if (!hasAccess) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="arrow-back" size={24} color={COLORS.vegasGold} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Add to Roster</Text>
            <Text style={styles.headerSubtitle}>{clientName}</Text>
          </View>
          <View style={styles.placeholder} />
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Step 1: Search & Select Valet */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {selectedValet ? '✓ Valet Selected' : '1. Search Valet'}
            </Text>

            {selectedValet ? (
              <View style={styles.selectedValetCard}>
                <View style={styles.selectedValetInfo}>
                  <Text style={styles.selectedValetName}>
                    {selectedValet.display_name || `${selectedValet.first_name} ${selectedValet.last_name}`}
                  </Text>
                  <Text style={styles.selectedValetDetails}>
                    {selectedValet.email}
                  </Text>
                  {selectedValet.phone && (
                    <Text style={styles.selectedValetDetails}>
                      {selectedValet.phone}
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  onPress={() => setSelectedValet(null)}
                  style={styles.changeButton}
                >
                  <Text style={styles.changeButtonText}>Change</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <View style={styles.searchContainer}>
                  <Ionicons name="search" size={20} color={COLORS.textSecondary} style={styles.searchIcon} />
                  <TextInput
                    style={styles.searchInput}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Search by name, email, or phone..."
                    placeholderTextColor={COLORS.textSecondary}
                    autoCapitalize="none"
                  />
                  {searching && (
                    <ActivityIndicator size="small" color={COLORS.vegasGold} style={styles.searchLoader} />
                  )}
                </View>

                {searchResults.length > 0 && (
                  <View style={styles.searchResults}>
                    {searchResults.map((valet) => (
                      <TouchableOpacity
                        key={valet.id}
                        style={styles.valetResultItem}
                        onPress={() => selectValet(valet)}
                      >
                        <View style={styles.valetResultInfo}>
                          <Text style={styles.valetResultName}>
                            {valet.display_name || `${valet.first_name} ${valet.last_name}`}
                          </Text>
                          <Text style={styles.valetResultDetails}>
                            {valet.email}
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </>
            )}
          </View>

          {/* Step 2: Select Products/Positions */}
          {selectedValet && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>2. Select Products/Positions</Text>

              {loadingProducts ? (
                <ActivityIndicator size="small" color={COLORS.vegasGold} style={styles.loader} />
              ) : availableProducts.length === 0 ? (
                <Text style={styles.emptyText}>No products available for this client</Text>
              ) : (
                availableProducts.map((product) => (
                  <TouchableOpacity
                    key={product.id}
                    style={[
                      styles.productItem,
                      selectedProducts.includes(product.id) && styles.productItemSelected,
                    ]}
                    onPress={() => toggleProduct(product.id)}
                  >
                    <View style={styles.productInfo}>
                      <Text style={styles.productName}>{product.name}</Text>
                      {product.rate && (
                        <Text style={styles.productRate}>${product.rate}/hr</Text>
                      )}
                    </View>
                    <View style={[
                      styles.checkbox,
                      selectedProducts.includes(product.id) && styles.checkboxSelected,
                    ]}>
                      {selectedProducts.includes(product.id) && (
                        <Ionicons name="checkmark" size={18} color={COLORS.darkBg} />
                      )}
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
        </ScrollView>

        {/* Create Roster Button */}
        {selectedValet && selectedProducts.length > 0 && (
          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.createButton, processing && styles.createButtonDisabled]}
              onPress={handleCreateRoster}
              disabled={processing}
            >
              {processing ? (
                <ActivityIndicator size="small" color={COLORS.darkBg} />
              ) : (
                <>
                  <Ionicons name="add-circle" size={20} color={COLORS.darkBg} style={styles.buttonIcon} />
                  <Text style={styles.createButtonText}>
                    Add to Roster ({selectedProducts.length} product{selectedProducts.length > 1 ? 's' : ''})
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.textSecondary,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.3)',
  },
  closeButton: {
    padding: 8,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.vegasGold,
    marginBottom: 12,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    padding: 12,
    color: COLORS.textPrimary,
    fontSize: 16,
  },
  searchLoader: {
    marginLeft: 8,
  },
  searchResults: {
    marginTop: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  valetResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  valetResultInfo: {
    flex: 1,
  },
  valetResultName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  valetResultDetails: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  selectedValetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    borderRadius: 8,
  },
  selectedValetInfo: {
    flex: 1,
  },
  selectedValetName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 4,
  },
  selectedValetDetails: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  changeButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
    backgroundColor: 'rgba(174, 163, 109, 0.3)',
  },
  changeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.vegasGold,
  },
  productItem: {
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
  productItemSelected: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderColor: COLORS.vegasGold,
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  productRate: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: COLORS.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  loader: {
    marginVertical: 20,
  },
  emptyText: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    fontSize: 14,
    padding: 20,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.3)',
  },
  createButton: {
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createButtonDisabled: {
    opacity: 0.5,
  },
  buttonIcon: {
    marginRight: 8,
  },
  createButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.darkBg,
  },
});

export default QuickRosterModal;
