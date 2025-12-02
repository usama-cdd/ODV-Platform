import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Share,
  Clipboard,
  Alert
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const VEGAS_GOLD = '#AEA36D';

/**
 * ShuttleManagerScreen - Quick booking link generator for KOTs/Managers
 * Allows managers to quickly generate and share shuttle booking links
 */
const ShuttleManagerScreen = ({ navigation }) => {
  const [copiedLink, setCopiedLink] = useState(false);

  // Generate booking link (can be customized with pre-fill params)
  const generateBookingLink = (params = {}) => {
    const baseUrl = 'https://app.opendoorvalet.com/shuttle/booking';

    // Add query params if provided
    const queryParams = new URLSearchParams(params).toString();
    return queryParams ? `${baseUrl}?${queryParams}` : baseUrl;
  };

  // Copy link to clipboard
  const copyToClipboard = async (link) => {
    try {
      await Clipboard.setString(link);
      setCopiedLink(true);
      Alert.alert('Copied!', 'Booking link copied to clipboard');

      // Reset after 3 seconds
      setTimeout(() => setCopiedLink(false), 3000);
    } catch (error) {
      Alert.alert('Error', 'Failed to copy link');
    }
  };

  // Share link via native share dialog
  const shareLink = async (link) => {
    try {
      await Share.share({
        message: `Book your shuttle with ODV: ${link}`,
        title: 'ODV Shuttle Booking'
      });
    } catch (error) {
      Alert.alert('Error', 'Failed to share link');
    }
  };

  // Quick action tiles
  const quickActions = [
    {
      id: 'general',
      title: 'General Booking',
      subtitle: 'Standard shuttle booking form',
      icon: 'van-utility',
      color: VEGAS_GOLD,
      action: () => {
        const link = generateBookingLink();
        shareLink(link);
      }
    },
    {
      id: 'airport',
      title: 'Airport Transfer',
      subtitle: 'Pre-filled for airport trips',
      icon: 'airplane',
      color: '#60A5FA',
      action: () => {
        const link = generateBookingLink({
          destination: 'McCarran International Airport',
          vehiclePreference: 'suv'
        });
        shareLink(link);
      }
    },
    {
      id: 'event',
      title: 'Event Shuttle',
      subtitle: 'For conferences & events',
      icon: 'calendar-star',
      color: '#F59E0B',
      action: () => {
        const link = generateBookingLink({
          roundTrip: 'true',
          vehiclePreference: 'van'
        });
        shareLink(link);
      }
    },
    {
      id: 'vip',
      title: 'VIP Transfer',
      subtitle: 'Premium service with sedan',
      icon: 'crown',
      color: '#A855F7',
      action: () => {
        const link = generateBookingLink({
          vehiclePreference: 'sedan',
          service: 'premium'
        });
        shareLink(link);
      }
    }
  ];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Icon name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Shuttle Manager</Text>
          <Text style={styles.headerSubtitle}>Quick booking links</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Info Card */}
        <View style={styles.infoCard}>
          <Icon name="information-outline" size={24} color={VEGAS_GOLD} />
          <View style={styles.infoText}>
            <Text style={styles.infoTitle}>How It Works</Text>
            <Text style={styles.infoDescription}>
              Generate and share booking links with customers. They can fill out their trip details and submit directly.
            </Text>
          </View>
        </View>

        {/* Quick Actions Grid */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.grid}>
            {quickActions.map(action => (
              <TouchableOpacity
                key={action.id}
                style={[styles.tile, { borderColor: action.color }]}
                onPress={action.action}
                activeOpacity={0.7}
              >
                <View style={[styles.tileIcon, { backgroundColor: `${action.color}20` }]}>
                  <Icon name={action.icon} size={32} color={action.color} />
                </View>
                <Text style={styles.tileTitle}>{action.title}</Text>
                <Text style={styles.tileSubtitle}>{action.subtitle}</Text>
                <View style={styles.tileAction}>
                  <Icon name="share-variant" size={16} color={action.color} />
                  <Text style={[styles.tileActionText, { color: action.color }]}>
                    Share Link
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Manual Link Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Manual Actions</Text>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => {
              const link = generateBookingLink();
              copyToClipboard(link);
            }}
          >
            <View style={styles.actionIcon}>
              <Icon name="content-copy" size={24} color={VEGAS_GOLD} />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Copy General Link</Text>
              <Text style={styles.actionSubtitle}>Standard booking form</Text>
            </View>
            <Icon name="chevron-right" size={24} color="#666" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => {
              // Navigate to detailed booking form with pre-fill options
              navigation.navigate('CreateShuttleBooking');
            }}
          >
            <View style={styles.actionIcon}>
              <Icon name="calendar-plus" size={24} color={VEGAS_GOLD} />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Create Booking (Manual)</Text>
              <Text style={styles.actionSubtitle}>Fill out details yourself</Text>
            </View>
            <Icon name="chevron-right" size={24} color="#666" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => {
              // Navigate to shuttle dashboard
              navigation.navigate('ShuttleDashboard');
            }}
          >
            <View style={styles.actionIcon}>
              <Icon name="view-dashboard" size={24} color={VEGAS_GOLD} />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>View Dashboard</Text>
              <Text style={styles.actionSubtitle}>All bookings & fleet status</Text>
            </View>
            <Icon name="chevron-right" size={24} color="#666" />
          </TouchableOpacity>
        </View>

        {/* Stats Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Today's Summary</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>8</Text>
              <Text style={styles.statLabel}>Scheduled</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statValue, { color: VEGAS_GOLD }]}>2</Text>
              <Text style={styles.statLabel}>In Progress</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statValue, { color: '#10B981' }]}>12</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000'
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: '#111',
    borderBottomWidth: 1,
    borderBottomColor: '#222'
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#222',
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center'
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#888',
    textAlign: 'center',
    marginTop: 2
  },
  content: {
    flex: 1,
    padding: 16
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: `${VEGAS_GOLD}20`,
    borderWidth: 1,
    borderColor: `${VEGAS_GOLD}40`,
    borderRadius: 12,
    padding: 16,
    marginBottom: 24
  },
  infoText: {
    flex: 1,
    marginLeft: 12
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: VEGAS_GOLD,
    marginBottom: 4
  },
  infoDescription: {
    fontSize: 12,
    color: '#ccc',
    lineHeight: 18
  },
  section: {
    marginBottom: 32
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12
  },
  tile: {
    width: '48%',
    backgroundColor: '#111',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    minHeight: 160
  },
  tileIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12
  },
  tileTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4
  },
  tileSubtitle: {
    fontSize: 12,
    color: '#888',
    marginBottom: 12,
    flex: 1
  },
  tileAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  tileActionText: {
    fontSize: 12,
    fontWeight: '600'
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111',
    borderWidth: 1,
    borderColor: '#222',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: `${VEGAS_GOLD}20`,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12
  },
  actionContent: {
    flex: 1
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 2
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#888'
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12
  },
  statCard: {
    flex: 1,
    backgroundColor: '#111',
    borderWidth: 1,
    borderColor: '#222',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center'
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4
  },
  statLabel: {
    fontSize: 12,
    color: '#888'
  }
});

export default ShuttleManagerScreen;
