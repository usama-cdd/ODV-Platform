/**
 * Team Location Widget - Quick access to team map
 * Shows online team members count and provides quick access to full map
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  FlatList,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import LocationTrackingService from '../../services/LocationTrackingService';

const TeamLocationWidget = ({ navigation, onPress }) => {
  const [teamLocations, setTeamLocations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTeamLocations();

    const subscription = LocationTrackingService.subscribeToTeamLocations(() => {
      loadTeamLocations();
    });

    return () => {
      if (subscription) {
        subscription.unsubscribe();
      }
    };
  }, []);

  const loadTeamLocations = async () => {
    try {
      const locations = await LocationTrackingService.getTeamLocations();
      setTeamLocations(locations);
    } catch (error) {
      console.error('Error loading team locations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else if (navigation) {
      navigation.navigate('SnapMap');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return '#27AE60';
      case 'on_break': return '#F39C12';
      case 'off_duty': return '#95A5A6';
      default: return '#E74C3C';
    }
  };

  const renderTeamMember = ({ item }) => (
    <View style={styles.memberItem}>
      {item.valets?.avatar_url ? (
        <Image
          source={{ uri: item.valets.avatar_url }}
          style={styles.memberAvatar}
        />
      ) : (
        <View style={styles.defaultMemberAvatar}>
          <MaterialCommunityIcons name="account" size={20} color="white" />
        </View>
      )}
      <View style={[
        styles.statusDot,
        { backgroundColor: getStatusColor(item.status) }
      ]} />
    </View>
  );

  return (
    <TouchableOpacity style={styles.container} onPress={handlePress}>
      <View style={styles.header}>
        <MaterialCommunityIcons name="map" size={24} color="#AEA36D" />
        <Text style={styles.title}>Team Map</Text>
        <MaterialCommunityIcons name="chevron-right" size={20} color="#666" />
      </View>

      <View style={styles.content}>
        <View style={styles.stats}>
          <Text style={styles.onlineCount}>
            {teamLocations.length} online
          </Text>
          <Text style={styles.subtitle}>
            See where your team is working
          </Text>
        </View>

        <View style={styles.avatarContainer}>
          <FlatList
            data={teamLocations.slice(0, 5)} // Show max 5 avatars
            renderItem={renderTeamMember}
            keyExtractor={(item) => item.valet_id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.avatarList}
          />
          {teamLocations.length > 5 && (
            <View style={styles.moreIndicator}>
              <Text style={styles.moreText}>
                +{teamLocations.length - 5}
              </Text>
            </View>
          )}
        </View>
      </View>

      {loading && (
        <View style={styles.loadingOverlay}>
          <MaterialCommunityIcons name="loading" size={16} color="#666" />
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#333',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    flex: 1,
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 12,
  },
  content: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stats: {
    flex: 1,
  },
  onlineCount: {
    color: '#AEA36D',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  subtitle: {
    color: '#666',
    fontSize: 12,
  },
  avatarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarList: {
    paddingRight: 8,
  },
  memberItem: {
    position: 'relative',
    marginRight: -6, // Overlap avatars slightly
  },
  memberAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#1a1a1a',
  },
  defaultMemberAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#666',
    borderWidth: 2,
    borderColor: '#1a1a1a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#1a1a1a',
  },
  moreIndicator: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#333',
    borderWidth: 2,
    borderColor: '#1a1a1a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '600',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 16,
    right: 16,
  },
});

export default TeamLocationWidget;