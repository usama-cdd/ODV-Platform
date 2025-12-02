import React, {useState, useEffect} from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import BadgeAccessService from '../../services/BadgeAccessService';
import {colors} from '../../theme/colors';
import logger from '../../utils/logger/LoggerService.js';

/**
 * FeatureAccessIndicator - Shows what features a user has access to based on badges
 */
const FeatureAccessIndicator = ({onPress, style}) => {
  const [accessSummary, setAccessSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAccessSummary();
  }, []);

  const loadAccessSummary = async () => {
    try {
      const summary = await BadgeAccessService.getFeatureAccessSummary();
      setAccessSummary(summary);
    } catch (error) {
      logger.error('Error loading access summary:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !accessSummary) {
    return null;
  }

  const features = [
    {
      name: 'Vegas Jack',
      icon: 'call',
      enabled: accessSummary.features.vegasJack,
      description: 'Customer communication',
    },
    {
      name: 'Real Rap Radio',
      icon: 'radio',
      enabled: accessSummary.features.realRapRadio,
      description: `${accessSummary.features.clientCount} channels`,
    },
    {
      name: 'Schedule Access',
      icon: 'calendar',
      enabled: accessSummary.features.schedule,
      description: `${accessSummary.features.clientCount} clients`,
    },
  ];

  const enabledCount = features.filter(f => f.enabled).length;

  return (
    <TouchableOpacity
      style={[styles.container, style]}
      onPress={onPress}
      activeOpacity={0.8}>
      <View style={styles.header}>
        <Text style={styles.roleText}>{accessSummary.role.toUpperCase()}</Text>
        <View style={styles.levelBadge}>
          <Text style={styles.levelText}>L{accessSummary.accessLevel}</Text>
        </View>
      </View>

      <View style={styles.featuresRow}>
        {features.map((feature, index) => (
          <View key={index} style={styles.featureItem}>
            <Ionicons
              name={feature.icon}
              size={20}
              color={feature.enabled ? colors.primary : colors.textSecondary}
            />
            {feature.enabled && <View style={styles.enabledDot} />}
          </View>
        ))}
      </View>

      <Text style={styles.summaryText}>
        {enabledCount} of {features.length} premium features
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  roleText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.primary,
  },
  levelBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  levelText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: 'black',
  },
  featuresRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  featureItem: {
    alignItems: 'center',
    position: 'relative',
  },
  enabledDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.success,
  },
  summaryText: {
    fontSize: 11,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

export default FeatureAccessIndicator;
