/**
 * RosteredLocationBadges
 * Shows client logos as badges for locations where valet is rostered
 * Tap badge to filter assignments for that location
 */

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {supabase} from '../../utils/supabase';
import RosterAuthorizationService from '../../services/RosterAuthorizationService';
import logger from '../../utils/logger/LoggerService';

const RosteredLocationBadges = ({onLocationSelect, selectedLocationId}) => {
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [collapsed, setCollapsed] = useState(false); // Auto-collapse to save space

  useEffect(() => {
    fetchRosteredLocations();
  }, []);

  const fetchRosteredLocations = async () => {
    try {
      const {data: {user}} = await supabase.auth.getUser();
      if (!user) return;

      // Get valet ID
      const {data: valet} = await supabase
        .from('valets')
        .select('id')
        .eq('auth_user_id', user.id)
        .single();

      if (!valet) {
        setLocations([]);
        setLoading(false);
        return;
      }

      // Get locations where valet has roster badges (not assignment history)
      const rosteredLocations = await RosterAuthorizationService.getRosteredLocations(valet.id);

      const formattedLocations = rosteredLocations.map(loc => ({
        id: loc.id,
        name: loc.name,
        logo: loc.clients?.logo_url,
        clientName: loc.clients?.display_name || loc.clients?.name,
      }));

      setLocations(formattedLocations);
    } catch (error) {
      logger.error('Error fetching rostered locations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleBadgePress = (locationId) => {
    // Toggle: if already selected, deselect (show all)
    if (selectedLocationId === locationId) {
      onLocationSelect(null);
    } else {
      onLocationSelect(locationId);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="small" color={COLORS.vegasGold} />
      </View>
    );
  }

  if (locations.length === 0) {
    return null; // No rostered locations, hide component
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={() => setCollapsed(!collapsed)}
        style={styles.labelContainer}>
        <Text style={styles.label}>
          Rostered Locations {selectedLocationId && '(Filtered)'}
        </Text>
        <Ionicons
          name={collapsed ? 'chevron-down' : 'chevron-up'}
          size={16}
          color={COLORS.textSecondary}
        />
      </TouchableOpacity>

      {!collapsed && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.badgeScroll}>
          {/* "All" badge to clear filter */}
          <TouchableOpacity
            style={[
              styles.badge,
              !selectedLocationId && styles.badgeSelected,
            ]}
            onPress={() => onLocationSelect(null)}>
            <View style={styles.allBadgeIcon}>
              <Ionicons
                name="grid-outline"
                size={24}
                color={!selectedLocationId ? COLORS.darkBg : COLORS.vegasGold}
              />
            </View>
            <Text
              style={[
                styles.badgeName,
                !selectedLocationId && styles.badgeNameSelected,
              ]}>
              All
            </Text>
          </TouchableOpacity>

          {locations.map(location => (
            <TouchableOpacity
              key={location.id}
              style={[
                styles.badge,
                selectedLocationId === location.id && styles.badgeSelected,
              ]}
              onPress={() => handleBadgePress(location.id)}>
              {location.logo ? (
                <Image source={{uri: location.logo}} style={styles.badgeLogo} />
              ) : (
                <View style={styles.badgeLogoFallback}>
                  <Ionicons
                    name="business-outline"
                    size={24}
                    color={
                      selectedLocationId === location.id
                        ? COLORS.darkBg
                        : COLORS.vegasGold
                    }
                  />
                </View>
              )}
              <Text
                style={[
                  styles.badgeName,
                  selectedLocationId === location.id && styles.badgeNameSelected,
                ]}
                numberOfLines={1}>
                {location.clientName}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: COLORS.darkBg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  labelContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  badgeScroll: {
    flexDirection: 'row',
    gap: 12,
  },
  badge: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    minWidth: 70,
  },
  badgeSelected: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  badgeLogo: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginBottom: 4,
    backgroundColor: '#fff',
  },
  badgeLogoFallback: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginBottom: 4,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  allBadgeIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginBottom: 4,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeName: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
    textAlign: 'center',
  },
  badgeNameSelected: {
    color: COLORS.darkBg,
    fontWeight: '600',
  },
});

export default RosteredLocationBadges;
