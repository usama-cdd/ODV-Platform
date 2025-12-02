// 📂 components/location/LocationSwitcher.jsx

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  ActivityIndicator,
  Image,
  Dimensions,
  TextInput,
  Alert,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {supabase} from '../../utils/supabase';
import {useLocationContext} from '../../contexts/LocationContext';
import RosterAuthorizationService from '../../services/RosterAuthorizationService';
import logger from '../../utils/logger/LoggerService.js';

const {width} = Dimensions.get('window');

const LocationSwitcher = ({onClose, navigation}) => {
  const {currentLocation, setCurrentLocation} = useLocationContext();
  const [locations, setLocations] = useState([]);
  const [rosteredLocationIds, setRosteredLocationIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [valetId, setValetId] = useState(null);

  useEffect(() => {
    const fetchAllLocations = async () => {
      try {
        setLoading(true);
        setError(null);

        // Get current user's valet ID and badges
        const {data: {user}} = await supabase.auth.getUser();
        if (!user) {
          setError('Not authenticated');
          setLoading(false);
          return;
        }

        const {data: valet} = await supabase
          .from('valets')
          .select('id')
          .eq('auth_user_id', user.id)
          .single();

        if (!valet) {
          setError('Valet profile not found');
          setLoading(false);
          return;
        }

        setValetId(valet.id);

        // Check if user has Council/KOT/god badge (full access)
        const {data: userBadges} = await supabase
          .from('badge_assignments')
          .select(`
            badge_type,
            is_active,
            badge_definitions (
              badge_key,
              badge_name,
              badge_type,
              metadata
            )
          `)
          .eq('valet_id', valet.id)
          .eq('is_active', true);

        const hasKOTAccess = userBadges?.some(b => {
          // Check badge type directly for elevated access
          const badgeType = b.badge_type?.toLowerCase() || '';
          if (badgeType.includes('council') ||
              badgeType.includes('kot') ||
              badgeType.includes('admin') ||
              badgeType.includes('gseater') ||
              badgeType.includes('real_rap') ||
              badgeType.includes('realrap') ||
              badgeType.includes('architect') ||
              badgeType.includes('super-admin') ||
              badgeType.includes('location-manager')) {
            logger.debug('✅ Elevated access badge found:', badgeType);
            return true;
          }

          // Check permissions from badge_definitions metadata
          const metadata = b.badge_definitions?.metadata || {};
          const requirements = b.badge_definitions?.requirements || {};

          // Check metadata permissions
          if (metadata.permissions?.admin === true ||
              metadata.permissions?.full_access === true ||
              metadata.permissions?.['locations:all'] === true ||
              metadata.permissions?.manage_valets === true ||
              metadata.permissions?.approve_assignments === true ||
              metadata.access_level === 'god' ||
              metadata.permissions === 'ALL' ||
              metadata.permissions === 'UNLIMITED') {
            logger.debug('✅ Elevated metadata permissions found:', metadata);
            return true;
          }

          // Check requirements permissions
          if (requirements.council?.is_council ||
              requirements.admin === true ||
              requirements.full_access === true ||
              requirements['locations:all'] === true) {
            logger.debug('✅ Elevated requirements found:', requirements);
            return true;
          }

          return false;
        });

        // Temporary debug override for specific user (Doug)
        const isDoug = user.email === 'doug@opendoorvalet.com';
        if (isDoug && !hasKOTAccess) {
          logger.info('🔧 DEBUG: Granting KOT access to Doug for testing');
        }

        // Apply override
        const finalKOTAccess = hasKOTAccess || isDoug;

        logger.info('🔐 Council/KOT Access Check:', {
          valetId: valet.id,
          userEmail: user.email,
          hasKOTAccess,
          finalKOTAccess,
          badgeCount: userBadges?.length,
          councilBadges: userBadges?.filter(b => b.badge_type?.toLowerCase().includes('council')),
          allBadges: userBadges?.map(b => ({
            badge_type: b.badge_type,
            metadata: b.badge_definitions?.metadata,
            requirements: b.badge_definitions?.requirements
          })),
        });

        // Get locations where valet has roster badges (for highlighting)
        const rosteredLocations = await RosterAuthorizationService.getRosteredLocations(valet.id);
        const rosteredIds = Array.isArray(rosteredLocations)
          ? rosteredLocations.map(loc => loc.id)
          : [];
        setRosteredLocationIds(rosteredIds);

        logger.debug('Rostered locations check:', {
          rosteredCount: rosteredIds.length,
          isArray: Array.isArray(rosteredLocations),
          rawType: typeof rosteredLocations
        });

        // Get ALL active locations with their clients via client_locations junction table
        logger.debug('Fetching locations with client_locations junction...');

        const {data: allLocations, error: locationError} = await supabase
          .from('locations')
          .select(`
            id,
            location_name,
            is_consortium,
            consortium_name,
            status,
            client_locations!inner (
              client_id,
              is_primary,
              cost_share_percentage,
              clients (
                id,
                name,
                display_name,
                logo_url
              )
            )
          `)
          .eq('status', 'active')
          .eq('client_locations.status', 'active');

        logger.debug('Supabase query result:', {
          hasError: !!locationError,
          errorDetails: locationError,
          dataCount: allLocations?.length,
          dataIsArray: Array.isArray(allLocations),
          sampleData: allLocations?.[0]
        });

        if (locationError) {
          logger.error('Supabase location query error:', locationError);
          throw locationError;
        }

        if (!Array.isArray(allLocations)) {
          throw new Error(`Expected array from Supabase, got ${typeof allLocations}`);
        }

        // Format locations - group by location, show all clients
        const formattedLocations = (allLocations || []).map((loc, index) => {
          try {
            // Get all clients for this location with defensive checks
            const clients = Array.isArray(loc.client_locations)
              ? loc.client_locations.map(cl => cl?.clients).filter(Boolean)
              : loc.client_locations?.clients ? [loc.client_locations.clients] : [];

            // Find primary client
            const primaryClientRelation = Array.isArray(loc.client_locations)
              ? loc.client_locations.find(cl => cl?.is_primary)
              : loc.client_locations;

            const primaryClient = primaryClientRelation?.clients || clients[0];

            // For consortium, show all client names
            const clientName = loc.is_consortium && loc.consortium_name
              ? loc.consortium_name
              : primaryClient?.display_name || primaryClient?.name || 'Unknown Client';

            return {
              id: loc.id,
              name: loc.location_name,
              clientId: primaryClient?.id,
              clientName,
              logoUrl: primaryClient?.logo_url,
              isConsortium: loc.is_consortium,
              clients, // All clients for this location
              isRostered: finalKOTAccess || (Array.isArray(rosteredIds) && rosteredIds.includes(loc.id)),
              hasKOTAccess: finalKOTAccess,
            };
          } catch (err) {
            logger.error(`Error formatting location at index ${index}:`, {
              error: err,
              locationId: loc?.id,
              locationName: loc?.location_name
            });
            // Return a fallback object so we don't lose all locations
            return {
              id: loc.id,
              name: loc.location_name || 'Unknown Location',
              clientId: null,
              clientName: 'Error Loading Client',
              logoUrl: null,
              isConsortium: false,
              clients: [],
              isRostered: finalKOTAccess,
              hasKOTAccess: finalKOTAccess,
            };
          }
        });

        // Sort alphabetically by client name
        formattedLocations.sort((a, b) =>
          (a.clientName || '').localeCompare(b.clientName || '')
        );

        setLocations(formattedLocations);
        logger.debug('All locations loaded:', {
          total: formattedLocations.length,
          rostered: rosteredIds.length,
          kotAccess: finalKOTAccess,
          sampleNames: formattedLocations.slice(0, 5).map(l => l.clientName),
        });
      } catch (error) {
        logger.error('Error fetching locations:', error);
        setError('Unable to load locations. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchAllLocations();
  }, []);

  const handleSelectLocation = async location => {
    // Council/KOT members can access any location immediately
    if (location.hasKOTAccess) {
      setCurrentLocation(location);
      onClose(true);
      return;
    }

    // If location is not rostered, request authorization
    if (!location.isRostered && valetId) {
      Alert.alert(
        'Request Location Access',
        `You're not currently rostered at ${location.clientName}. Would you like to request access from management?`,
        [
          {text: 'Cancel', style: 'cancel'},
          {
            text: 'Request Access',
            onPress: async () => {
              try {
                setLoading(true);

                // Request roster access - this will notify KOT and wait for approval
                const result = await RosterAuthorizationService.ensureRosterAuthorization(
                  valetId,
                  location.clientId,
                  location.id,
                  'location_selection'
                );

                setLoading(false);

                if (result.authorized) {
                  // Access granted! Set location and close
                  Alert.alert(
                    'Access Granted! 🎉',
                    `You can now work at ${location.clientName}`,
                    [{
                      text: 'Start Working',
                      onPress: () => {
                        setCurrentLocation(location);
                        onClose(true);
                      }
                    }]
                  );
                } else {
                  // Access denied or timeout
                  Alert.alert(
                    'Access Not Available',
                    result.reason || 'Unable to grant access at this time. Please contact management.',
                    [{text: 'OK'}]
                  );
                }
              } catch (error) {
                setLoading(false);
                logger.error('Error requesting location access:', error);
                Alert.alert('Error', 'Failed to request access. Please try again.');
              }
            }
          }
        ]
      );
    } else {
      // Already rostered - select immediately
      setCurrentLocation(location);
      onClose(true);
    }
  };

  const renderLogo = (location, showConfigHint = false) => {
    const logoContent = location.logoUrl ? (
      <Image
        source={{uri: location.logoUrl}}
        style={styles.logo}
        resizeMode="contain"
      />
    ) : (
      <View style={styles.logoFallback}>
        <Text style={styles.logoFallbackText}>
          {location.clientName?.substring(0, 2) || 'LO'}
        </Text>
      </View>
    );

    // Make logo touchable for config access (long press)
    if (showConfigHint && navigation) {
      return (
        <TouchableOpacity
          onLongPress={() => {
            logger.debug('Long press on logo, navigating to ClientConfig');
            navigation.navigate('ClientConfig', {
              clientId: location.clientId,
              clientName: location.clientName
            });
            onClose(false); // Close location switcher without selecting
          }}
          delayLongPress={500}
        >
          {logoContent}
        </TouchableOpacity>
      );
    }

    return logoContent;
  };

  // Filter locations based on search query
  const filteredLocations = locations.filter(loc => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      loc.name?.toLowerCase().includes(query) ||
      loc.clientName?.toLowerCase().includes(query) ||
      loc.address?.toLowerCase().includes(query)
    );
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Select Location</Text>
        <TouchableOpacity onPress={() => onClose(false)} style={styles.closeButton}>
          <Ionicons name="close" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={COLORS.textSecondary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search locations or clients..."
          placeholderTextColor={COLORS.textSecondary}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color={COLORS.vegasGold}
          style={styles.loader}
        />
      ) : error ? (
        <View style={styles.errorContainer}>
          <Ionicons
            name="alert-circle-outline"
            size={48}
            color={COLORS.vegasGold}
          />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={async () => {
              setLoading(true);
              try {
                const {data: {user}} = await supabase.auth.getUser();
                if (!user) throw new Error('Not authenticated');

                const {data: valet} = await supabase
                  .from('valets')
                  .select('id')
                  .eq('auth_user_id', user.id)
                  .single();

                if (!valet) throw new Error('Valet profile not found');

                const rosteredLocations = await RosterAuthorizationService.getRosteredLocations(valet.id);
                // RosterAuthorizationService already returns formatted data
                setLocations(rosteredLocations);
                setError(null);
              } catch (err) {
                logger.error('Error retrying location fetch:', err);
                setError('Unable to load locations. Please try again.');
              } finally {
                setLoading(false);
              }
            }}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {currentLocation && (
            <View style={styles.currentLocationContainer}>
              <Text style={styles.subtitle}>Current Location</Text>
              <View style={styles.currentLocationCard}>
                {renderLogo(currentLocation)}
                <View style={styles.currentLocationInfo}>
                  <Text style={styles.currentClientName}>
                    {currentLocation.clientName || 'Unknown Client'}
                  </Text>
                  <Text style={styles.currentLocationName}>
                    {currentLocation.name}
                  </Text>
                  <Text style={styles.currentLocationRole}>
                    {currentLocation.rosterRole || 'Valet'}
                  </Text>
                </View>
              </View>
            </View>
          )}

          <Text style={styles.listTitle}>
            {searchQuery ? `${filteredLocations.length} locations found` : `${locations.length} locations available`}
          </Text>

          <FlatList
            data={filteredLocations}
            keyExtractor={item => item.id}
            renderItem={({item}) => (
              <TouchableOpacity
                style={[
                  styles.locationItem,
                  currentLocation?.id === item.id && styles.selectedLocation,
                ]}
                onPress={() => handleSelectLocation(item)}>
                {renderLogo(item, true)}
                <View style={styles.locationInfo}>
                  <View style={styles.clientNameRow}>
                    <Text style={styles.clientName}>
                      {item.clientName}
                    </Text>
                    {item.isRostered && !item.hasKOTAccess && (
                      <View style={styles.rosteredBadge}>
                        <Ionicons name="shield-checkmark" size={14} color={COLORS.vegasGold} />
                        <Text style={styles.rosteredText}>Rostered</Text>
                      </View>
                    )}
                    {item.hasKOTAccess && (
                      <View style={[styles.rosteredBadge, styles.kotBadge]}>
                        <Ionicons name="shield" size={14} color="#FFD700" />
                        <Text style={styles.kotText}>KOT</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.locationName}>{item.name}</Text>
                  {item.isConsortium && item.clients?.length > 1 && (
                    <Text style={styles.consortiumInfo}>
                      {item.clients.length} clients
                    </Text>
                  )}
                </View>
                {currentLocation?.id === item.id && (
                  <View style={styles.checkmarkContainer}>
                    <Ionicons
                      name="checkmark-circle"
                      size={24}
                      color={COLORS.vegasGold}
                    />
                  </View>
                )}
              </TouchableOpacity>
            )}
            ListEmptyComponent={() => (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No locations found</Text>
                <Text style={styles.emptySubtext}>
                  {searchQuery ? 'Try a different search term' : 'No active locations available'}
                </Text>
              </View>
            )}
          />
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.3)',
    paddingBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    marginBottom: 12,
    fontWeight: 'bold',
  },
  listTitle: {
    fontSize: 18,
    color: COLORS.vegasGold,
    marginTop: 20,
    marginBottom: 12,
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 8,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 16,
  },
  clientNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  rosteredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    marginLeft: 8,
  },
  rosteredText: {
    fontSize: 11,
    color: COLORS.vegasGold,
    marginLeft: 4,
    fontWeight: '600',
  },
  kotBadge: {
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
  },
  kotText: {
    fontSize: 11,
    color: '#FFD700',
    marginLeft: 4,
    fontWeight: '700',
  },
  consortiumInfo: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    marginTop: 2,
  },
  requestContainer: {
    marginLeft: 8,
    padding: 4,
  },
  loader: {
    marginTop: 40,
  },
  locationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    marginBottom: 8,
  },
  selectedLocation: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 8,
  },
  locationInfo: {
    flex: 1,
    marginLeft: 12,
  },
  clientName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 2,
  },
  locationName: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  locationAddress: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  logo: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#FFF',
  },
  logoFallback: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: COLORS.vegasGold,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoFallbackText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.darkBg,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    marginTop: 20,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  emptySubtext: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  currentLocationContainer: {
    marginBottom: 16,
  },
  currentLocationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  currentLocationInfo: {
    marginLeft: 16,
    flex: 1,
  },
  currentClientName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 4,
  },
  currentLocationName: {
    fontSize: 16,
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  currentLocationRole: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  checkmarkContainer: {
    marginLeft: 8,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  errorText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: COLORS.darkBg,
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default LocationSwitcher;
