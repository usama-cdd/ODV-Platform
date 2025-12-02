// 📂 Save this file into: /valet-pro/screens/badges/BadgeExplorerScreen.jsx

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import BadgeItem from '../../components/common/BadgeItem';
import {COLORS} from '../../constants/colors';
import BricksOSService from '../../services/bricksOSService';
import logger from '../../utils/logger/LoggerService.js';

const BadgeExplorerScreen = () => {
  const [badges, setBadges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadBadges();
  }, []);

  const loadBadges = async () => {
    try {
      setLoading(true);
      logger.debug('🎯 Loading real BricksOS badge data...');

      const badgeData = await BricksOSService.getBadges();
      setBadges(badgeData);

      logger.debug(`✅ Loaded ${badgeData.length} badges from BricksOS`);
    } catch (err) {
      logger.error('❌ Error loading badges:', err);
      setError('Failed to load badges');
    } finally {
      setLoading(false);
    }
  };

  const renderBadgeItem = ({item}) => <BadgeItem badge={item} />;

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading BricksOS Badges...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.errorText}>{error}</Text>
        <Text style={styles.subText}>Using fallback data</Text>
      </View>
    );
  }
  return (
    <View style={styles.container}>
      <Text style={styles.title}>My BricksOS Badges</Text>
      <Text style={styles.subtitle}>
        {badges.length} badges from BricksOS component registry
      </Text>

      <FlatList
        data={badges}
        keyExtractor={item => item.id}
        renderItem={renderBadgeItem}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={{paddingBottom: 20}}
        refreshing={loading}
        onRefresh={loadBadges}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
    padding: 20,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    color: COLORS.vegasGold,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  loadingText: {
    color: COLORS.vegasGold,
    marginTop: 12,
    fontSize: 16,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 16,
    textAlign: 'center',
  },
  subText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
  },
  row: {
    justifyContent: 'space-between',
    marginBottom: 20,
  },
});

export default BadgeExplorerScreen;
