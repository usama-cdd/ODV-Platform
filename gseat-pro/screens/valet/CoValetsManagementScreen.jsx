import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  FlatList,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { COLORS } from '../../constants/colors';
import UnifiedAuthService from '../../services/UnifiedAuthService';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

const CoValetsManagementScreen = ({ navigation }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [allValets, setAllValets] = useState([]);
  const [preferredValets, setPreferredValets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const user = UnifiedAuthService.getCurrentUser();
      const valetId = user?.firebaseUser?.uid;
      setCurrentUser(user);

      if (!valetId) {
        Alert.alert('Error', 'Unable to identify current user');
        return;
      }

      // Load all valets
      const { data: valets, error: valetsError } = await supabase
        .from('valets')
        .select('id, name, email, phone, profile_image_url, metadata')
        .neq('id', valetId) // Exclude current user
        .eq('is_active', true)
        .order('name');

      if (valetsError) throw valetsError;

      // Load preferred co-valets
      const { data: preferences, error: prefsError } = await supabase
        .from('valet_preferences')
        .select('preferred_co_valets')
        .eq('valet_id', valetId)
        .single();

      if (prefsError && prefsError.code !== 'PGRST116') throw prefsError;

      setAllValets(valets || []);
      setPreferredValets(preferences?.preferred_co_valets || []);
    } catch (error) {
      logger.error('Error loading co-valets data:', error);
      Alert.alert('Error', 'Failed to load data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const togglePreferredValet = async (valetId) => {
    try {
      const currentUserId = currentUser?.firebaseUser?.uid;
      if (!currentUserId) return;

      let updatedPreferred;
      if (preferredValets.includes(valetId)) {
        // Remove from preferred
        updatedPreferred = preferredValets.filter(id => id !== valetId);
      } else {
        // Add to preferred
        updatedPreferred = [...preferredValets, valetId];
      }

      // Update in database
      const { error } = await supabase
        .from('valet_preferences')
        .upsert({
          valet_id: currentUserId,
          preferred_co_valets: updatedPreferred,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      setPreferredValets(updatedPreferred);
    } catch (error) {
      logger.error('Error updating preferred co-valets:', error);
      Alert.alert('Error', 'Failed to update preferences. Please try again.');
    }
  };

  const filteredValets = allValets.filter(valet =>
    valet.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    valet.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const renderValetItem = ({ item }) => {
    const isPreferred = preferredValets.includes(item.id);
    const position = item.metadata?.position || 'Valet';
    const location = item.metadata?.location || 'Unknown Location';

    return (
      <TouchableOpacity
        style={[styles.valetItem, isPreferred && styles.preferredValetItem]}
        onPress={() => togglePreferredValet(item.id)}
      >
        <View style={styles.valetInfo}>
          {item.profile_image_url ? (
            <Image
              source={{ uri: item.profile_image_url }}
              style={styles.valetAvatar}
            />
          ) : (
            <View style={styles.valetAvatarPlaceholder}>
              <Icon name="person" size={24} color={COLORS.vegasGold} />
            </View>
          )}
          
          <View style={styles.valetDetails}>
            <Text style={styles.valetName}>{item.name}</Text>
            <Text style={styles.valetPosition}>{position}</Text>
            <Text style={styles.valetLocation}>{location}</Text>
          </View>
        </View>

        <View style={styles.preferredIndicator}>
          {isPreferred ? (
            <Icon name="favorite" size={24} color={COLORS.vegasGold} />
          ) : (
            <Icon name="favorite-border" size={24} color="#666" />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading valets...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Preferred Co-Valets</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        <Text style={styles.description}>
          Select valets you prefer to work with. This helps with scheduling and team assignments.
        </Text>

        <View style={styles.searchContainer}>
          <Icon name="search" size={20} color="#666" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search valets..."
            placeholderTextColor="#666"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        <View style={styles.statsContainer}>
          <Text style={styles.statsText}>
            {preferredValets.length} preferred • {filteredValets.length} total valets
          </Text>
        </View>

        <FlatList
          data={filteredValets}
          renderItem={renderValetItem}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
        />
      </View>
    </SafeAreaView>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  description: {
    fontSize: 14,
    color: '#ccc',
    marginVertical: 16,
    lineHeight: 20,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: 40,
    color: '#fff',
    fontSize: 16,
  },
  statsContainer: {
    marginBottom: 16,
  },
  statsText: {
    fontSize: 12,
    color: '#888',
  },
  listContainer: {
    paddingBottom: 20,
  },
  valetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  preferredValetItem: {
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  valetInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  valetAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  valetAvatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  valetDetails: {
    flex: 1,
  },
  valetName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 2,
  },
  valetPosition: {
    fontSize: 12,
    color: COLORS.vegasGold,
    marginBottom: 2,
  },
  valetLocation: {
    fontSize: 12,
    color: '#888',
  },
  preferredIndicator: {
    padding: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#ccc',
  },
});

export default CoValetsManagementScreen;
