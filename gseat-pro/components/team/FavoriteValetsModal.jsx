/**
 * FavoriteValetsModal - Manage favorite valet teammates
 * Allows valets to add/remove favorite teammates for collaboration
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  FlatList,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import { supabase } from '../../utils/supabase';
import TeamCollaborationService from '../../services/TeamCollaborationService';
import logger from '../../utils/logger/LoggerService';

const FavoriteValetsModal = ({ visible, onClose, currentValetId, onFavoritesUpdated }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [favoriteValets, setFavoriteValets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (visible && currentValetId) {
      loadFavoriteValets();
    }
  }, [visible, currentValetId]);

  useEffect(() => {
    if (searchQuery.length >= 2) {
      searchValets();
    } else {
      setSearchResults([]);
    }
  }, [searchQuery]);

  const loadFavoriteValets = async () => {
    try {
      setLoading(true);
      const favorites = await TeamCollaborationService.getFavoriteValets(currentValetId);
      setFavoriteValets(favorites);
    } catch (error) {
      logger.error('Error loading favorite valets:', error);
    } finally {
      setLoading(false);
    }
  };

  const searchValets = async () => {
    try {
      setSearching(true);
      const { data, error } = await supabase
        .from('valets')
        .select('id, first_name, last_name, display_name, avatar_url, current_status')
        .or(`first_name.ilike.%${searchQuery}%,last_name.ilike.%${searchQuery}%,display_name.ilike.%${searchQuery}%`)
        .neq('id', currentValetId) // Exclude current user
        .limit(20);

      if (error) throw error;

      // Filter out already favorited valets
      const favoriteIds = new Set(favoriteValets.map(f => f.favorite_valet_id));
      const filteredResults = (data || []).filter(valet => !favoriteIds.has(valet.id));
      
      setSearchResults(filteredResults);
    } catch (error) {
      logger.error('Error searching valets:', error);
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const addFavoriteValet = async (valet) => {
    try {
      const result = await TeamCollaborationService.addFavoriteValet(currentValetId, valet.id);
      if (result.success) {
        Alert.alert('Success', `${valet.display_name || valet.first_name} added to favorites!`);
        loadFavoriteValets();
        setSearchQuery('');
        onFavoritesUpdated?.();
      } else {
        Alert.alert('Error', result.error || 'Failed to add favorite valet');
      }
    } catch (error) {
      logger.error('Error adding favorite valet:', error);
      Alert.alert('Error', 'Failed to add favorite valet');
    }
  };

  const removeFavoriteValet = async (favoriteValetId) => {
    try {
      const result = await TeamCollaborationService.removeFavoriteValet(currentValetId, favoriteValetId);
      if (result.success) {
        Alert.alert('Success', 'Removed from favorites');
        loadFavoriteValets();
        onFavoritesUpdated?.();
      } else {
        Alert.alert('Error', result.error || 'Failed to remove favorite valet');
      }
    } catch (error) {
      logger.error('Error removing favorite valet:', error);
      Alert.alert('Error', 'Failed to remove favorite valet');
    }
  };

  const renderFavoriteValet = ({ item }) => (
    <View style={styles.favoriteItem}>
      <View style={styles.valetInfo}>
        <Text style={styles.valetName}>
          {item.favorite_valet.display_name || `${item.favorite_valet.first_name} ${item.favorite_valet.last_name}`}
        </Text>
        <Text style={styles.valetStatus}>
          {item.favorite_valet.current_status || 'Offline'}
        </Text>
        {item.notes && (
          <Text style={styles.valetNotes}>{item.notes}</Text>
        )}
      </View>
      <TouchableOpacity
        style={styles.removeButton}
        onPress={() => removeFavoriteValet(item.favorite_valet_id)}
      >
        <Ionicons name="heart" size={20} color={COLORS.vegasGold} />
      </TouchableOpacity>
    </View>
  );

  const renderSearchResult = ({ item }) => (
    <TouchableOpacity
      style={styles.searchResultItem}
      onPress={() => addFavoriteValet(item)}
    >
      <View style={styles.valetInfo}>
        <Text style={styles.valetName}>
          {item.display_name || `${item.first_name} ${item.last_name}`}
        </Text>
        <Text style={styles.valetStatus}>
          {item.current_status || 'Offline'}
        </Text>
      </View>
      <Ionicons name="heart-outline" size={20} color={COLORS.textSecondary} />
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Favorite Teammates</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        {/* Search Section */}
        <View style={styles.searchSection}>
          <Text style={styles.sectionTitle}>Add New Favorite</Text>
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color={COLORS.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search valets by name..."
              placeholderTextColor={COLORS.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searching && (
              <ActivityIndicator size="small" color={COLORS.vegasGold} />
            )}
          </View>

          {searchResults.length > 0 && (
            <FlatList
              data={searchResults}
              renderItem={renderSearchResult}
              keyExtractor={(item) => item.id}
              style={styles.searchResults}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>

        {/* Current Favorites */}
        <View style={styles.favoritesSection}>
          <Text style={styles.sectionTitle}>
            Your Favorites ({favoriteValets.length})
          </Text>
          
          {loading ? (
            <ActivityIndicator size="large" color={COLORS.vegasGold} style={styles.loader} />
          ) : favoriteValets.length > 0 ? (
            <FlatList
              data={favoriteValets}
              renderItem={renderFavoriteValet}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
            />
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="heart-outline" size={48} color={COLORS.textSecondary} />
              <Text style={styles.emptyStateText}>No favorite teammates yet</Text>
              <Text style={styles.emptyStateSubtext}>
                Search and add valets you enjoy working with
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  closeButton: {
    padding: 4,
  },
  searchSection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 16,
  },
  searchResults: {
    marginTop: 12,
    maxHeight: 200,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: COLORS.card,
    borderRadius: 8,
    marginBottom: 8,
  },
  favoritesSection: {
    flex: 1,
    padding: 20,
  },
  favoriteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: COLORS.card,
    borderRadius: 8,
    marginBottom: 8,
  },
  valetInfo: {
    flex: 1,
  },
  valetName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 2,
  },
  valetStatus: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  valetNotes: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  removeButton: {
    padding: 8,
  },
  loader: {
    marginTop: 40,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyStateText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 12,
    marginBottom: 4,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});

export default FavoriteValetsModal;
