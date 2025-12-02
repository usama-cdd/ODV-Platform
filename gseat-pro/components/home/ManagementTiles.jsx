/**
 * Management Tiles - KOT/Council Home Screen Tiles
 *
 * Displays Clients and Valets management tiles
 * Only visible to users with KOT or Council badges
 *
 * Usage:
 * <ManagementTiles /> // Auto-checks permissions and shows/hides
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// Import badge permission checking
import BadgePermissionService from '../../services/BadgePermissionService';

// Import auth context for current user
import { useAuth } from '../../contexts/AuthContext';

const VEGAS_GOLD = '#AEA36D';
const CARD_BG = '#1A1A1A';

const ManagementTiles = () => {
  const navigation = useNavigation();
  const { user, userProfile } = useAuth();
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [permissions, setPermissions] = useState(null);

  useEffect(() => {
    checkPermissions();
  }, [user, userProfile]);

  /**
   * Check if user has KOT/Council badge
   */
  const checkPermissions = async () => {
    console.log('🔍 [ManagementTiles] Checking permissions for user:', {user, userProfile});

    // Get user ID from either user.id or userProfile.id
    const userId = user?.id || userProfile?.id;

    if (!userId) {
      console.log('❌ [ManagementTiles] No user ID found');
      setHasAccess(false);
      setLoading(false);
      return;
    }

    try {
      const perms = await BadgePermissionService.getPermissionSummary(userId);
      console.log('🎫 [ManagementTiles] Permission summary:', perms);
      setPermissions(perms);

      if (perms.isKOT || perms.isCouncil || perms.hasManagementAccess) {
        console.log('✅ [ManagementTiles] Access granted!');
        setHasAccess(true);
      } else {
        console.log('❌ [ManagementTiles] Access denied - no KOT/Council/Management badges');
        setHasAccess(false);
      }
    } catch (error) {
      console.error('❌ [ManagementTiles] Error checking management permissions:', error);
      setHasAccess(false);
    } finally {
      setLoading(false);
    }
  };

  // Don't render anything if no access
  if (!hasAccess || loading) {
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <Icon name="shield-crown" size={24} color={VEGAS_GOLD} />
        <Text style={styles.sectionTitle}>Management</Text>
        {permissions?.isCouncil && (
          <View style={styles.councilBadge}>
            <Text style={styles.councilBadgeText}>COUNCIL</Text>
          </View>
        )}
        {permissions?.isKOT && !permissions?.isCouncil && (
          <View style={styles.kotBadge}>
            <Text style={styles.kotBadgeText}>KOT</Text>
          </View>
        )}
      </View>

      {/* Management Tiles Row */}
      <View style={styles.tilesRow}>
        {/* Clients Tile */}
        <TouchableOpacity
          style={styles.tile}
          onPress={() => navigation.navigate('ClientsManagement')}
          activeOpacity={0.7}
        >
          <View style={[styles.iconCircle, { backgroundColor: '#10B98120' }]}>
            <Icon name="domain" size={32} color="#10B981" />
          </View>
          <Text style={styles.tileTitle}>Clients</Text>
          <Text style={styles.tileSubtitle}>Manage clients</Text>
          <View style={styles.tileArrow}>
            <Icon name="chevron-right" size={20} color={VEGAS_GOLD} />
          </View>
        </TouchableOpacity>

        {/* Valets Tile */}
        <TouchableOpacity
          style={styles.tile}
          onPress={() => navigation.navigate('ValetsManagement')}
          activeOpacity={0.7}
        >
          <View style={[styles.iconCircle, { backgroundColor: '#3B82F620' }]}>
            <Icon name="account-group" size={32} color="#3B82F6" />
          </View>
          <Text style={styles.tileTitle}>Valets</Text>
          <Text style={styles.tileSubtitle}>View roster</Text>
          <View style={styles.tileArrow}>
            <Icon name="chevron-right" size={20} color={VEGAS_GOLD} />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 12,
    flex: 1,
  },
  councilBadge: {
    backgroundColor: '#DC262620',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DC2626',
  },
  councilBadgeText: {
    color: '#DC2626',
    fontSize: 10,
    fontWeight: 'bold',
  },
  kotBadge: {
    backgroundColor: '#8B5CF620',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#8B5CF6',
  },
  kotBadgeText: {
    color: '#8B5CF6',
    fontSize: 10,
    fontWeight: 'bold',
  },
  tilesRow: {
    flexDirection: 'row',
    gap: 16,
  },
  tile: {
    flex: 1,
    backgroundColor: CARD_BG,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#333',
    position: 'relative',
    minHeight: 160,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  tileTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  tileSubtitle: {
    color: '#999',
    fontSize: 14,
  },
  tileArrow: {
    position: 'absolute',
    right: 16,
    bottom: 16,
  },
});

export default ManagementTiles;
