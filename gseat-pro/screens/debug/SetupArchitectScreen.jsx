// Migrated from Firebase to pure Supabase
import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import supabaseService from '../../services/supabase/SupabaseService';

const SetupArchitectScreen = ({navigation}) => {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(
    'Ready to setup Doug as Architect with maxed stats',
  );

  const setupDougArchitect = async () => {
    setLoading(true);
    setStatus('Setting up Doug as Architect...');

    try {
      // Search for Doug's profile
      const existingUsers = await supabaseService.getMany('users', {
        email: 'doug@opendoorvalet.com',
      });

      let userId;
      let currentData = {};

      if (!existingUsers || existingUsers.length === 0) {
        setStatus('No existing profile found, creating new one...');
        // Will create new user with upsert
        userId = null;
      } else {
        const userDoc = existingUsers[0];
        userId = userDoc.id;
        currentData = userDoc;
        setStatus('Found existing profile, updating...');
      }

      // Define maxed architect profile
      const maxedArchitectProfile = {
        // Basic Info
        email: 'doug@opendoorvalet.com',
        name: 'Doug (ODV Architect)',
        displayName: 'Doug - Architect',
        role: 'architect',

        // Architect Badges
        badges: [
          'architect',
          'council',
          'garage-all',
          'cert-valet-base',
          'cert-valet-advanced',
          'cert-valet-master',
          'real_rap_radio_member',
          'realrap_radio_certified',
          'garage-ops',
          'vegas-jack-access',
          'admin-access',
          'full-system-access',
          'harvey-ai-access',
          'newman-access',
          'marty-access',
          'claims-management',
        ],

        // Access Levels
        accessLevel: 'architect',
        isOwner: true,
        isAdmin: true,
        isArchitect: true,

        // Claims Access
        claimsAccess: true,
        canManageClaims: true,
        canProcessClaims: true,
        canApproveClaims: true,

        // Maxed Stats
        level: 100,
        xp: 1000000, // 1M XP
        powerScore: 100,

        // All Attributes at 100
        attributes: {
          strength: 100,
          dexterity: 100,
          intelligence: 100,
          charisma: 100,
          wisdom: 100,
          constitution: 100,
          luck: 100,
          leadership: 100,
        },

        // Valet Stats (maxed)
        valetStats: {
          totalAssignments: 1000,
          successfulAssignments: 1000,
          averageRating: 5.0,
          totalEarnings: 100000,
          efficiency: 100,
          reliability: 100,
          customerSatisfaction: 100,
        },

        // Garage Access
        accessibleGarages: ['all'],
        garagePermissions: {
          all: true,
          manage: true,
          assign: true,
          review: true,
        },

        // System Permissions
        systemPermissions: {
          fullAccess: true,
          canCreateUsers: true,
          canModifySystem: true,
          canAccessAnalytics: true,
          canManageFinance: true,
          canManageContracts: true,
        },

        // Timestamps
        createdAt: currentData.createdAt || new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),

        // Metadata
        platform: 'gseat-pro',
        mobileUser: true,
        updatedBy: 'SetupArchitectScreen',
        profileVersion: '2.0',
      };

      // Merge with existing data to preserve any custom fields
      const finalProfile = {
        ...currentData,
        ...maxedArchitectProfile,
      };

      setStatus('Saving architect profile...');

      // Save the profile (create or update)
      if (userId) {
        // Update existing user
        await supabaseService.update('users', userId, finalProfile);
      } else {
        // Create new user
        await supabaseService.create('users', finalProfile);
      }

      setStatus("✅ Doug's architect profile setup completed!");

      Alert.alert(
        'Setup Complete!',
        'Doug is now an Architect with:\n' +
          '• Level 100\n' +
          '• 1,000,000 XP\n' +
          '• Power Score 100\n' +
          '• All Attributes at 100\n' +
          '• Full System Access\n' +
          '• Claims Management Access\n\n' +
          'Please restart the app to see all changes.',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ],
      );
    } catch (error) {
      console.error('Error setting up architect profile:', error);
      setStatus('❌ Error: ' + error.message);
      Alert.alert(
        'Setup Failed',
        'Could not setup architect profile: ' + error.message,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <Text style={styles.title}>Setup Doug as Architect</Text>

        <Text style={styles.description}>
          This will set Doug (doug@opendoorvalet.com) as an Architect with:
        </Text>

        <View style={styles.featuresList}>
          <Text style={styles.feature}>• Level 100</Text>
          <Text style={styles.feature}>• 1,000,000 XP</Text>
          <Text style={styles.feature}>• Power Score 100</Text>
          <Text style={styles.feature}>• All Attributes at 100</Text>
          <Text style={styles.feature}>• Architect Badge</Text>
          <Text style={styles.feature}>• Full System Access</Text>
          <Text style={styles.feature}>• Claims Management Access</Text>
          <Text style={styles.feature}>• All Garage Access</Text>
          <Text style={styles.feature}>• Complete Badge Collection</Text>
        </View>

        <Text style={styles.status}>{status}</Text>

        <TouchableOpacity
          style={[styles.setupButton, loading && styles.disabledButton]}
          onPress={setupDougArchitect}
          disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={styles.setupButtonText}>Setup Architect Profile</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.navigate('ParkingLocationDemo')}>
          <Text style={styles.backButtonText}>🗺️ Test Parking Location Maps</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.backButton, {marginTop: 10}]}
          onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  scrollContainer: {
    padding: 20,
    paddingTop: 50,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D',
    textAlign: 'center',
    marginBottom: 20,
  },
  description: {
    fontSize: 16,
    color: '#CCCCCC',
    textAlign: 'center',
    marginBottom: 20,
  },
  featuresList: {
    backgroundColor: '#1A1A1A',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
  },
  feature: {
    fontSize: 14,
    color: '#AEA36D',
    marginBottom: 8,
  },
  status: {
    fontSize: 14,
    color: '#CCCCCC',
    textAlign: 'center',
    marginBottom: 20,
    minHeight: 20,
  },
  setupButton: {
    backgroundColor: '#AEA36D',
    paddingVertical: 15,
    borderRadius: 10,
    marginBottom: 20,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#666',
  },
  setupButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
  },
  backButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#AEA36D',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  backButtonText: {
    color: '#AEA36D',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default SetupArchitectScreen;
