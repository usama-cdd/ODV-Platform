import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';

/**
 * TicketWorkflowDashboard - Visual representation of ticket workflow
 * Shows the complete flow: intake → parked → requested → pull → ready → delivered
 */
const TicketWorkflowDashboard = ({stats, onStatusPress}) => {
  const workflowStages = [
    {
      key: 'intake',
      label: 'Intake',
      icon: 'time',
      color: COLORS.info,
      description: 'Vehicle arrived',
      nextAction: 'Park Vehicle',
    },
    {
      key: 'parked',
      label: 'Parked',
      icon: 'car',
      color: COLORS.success,
      description: 'Location recorded',
      nextAction: 'Wait for request',
    },
    {
      key: 'requested',
      label: 'Requested',
      icon: 'notifications',
      color: COLORS.warning,
      description: 'Customer wants vehicle',
      nextAction: 'Pull Vehicle',
    },
    {
      key: 'pull',
      label: 'Retrieving',
      icon: 'key',
      color: COLORS.warning,
      description: 'Valet getting vehicle',
      nextAction: 'Mark Ready',
    },
    {
      key: 'ready',
      label: 'Ready',
      icon: 'checkmark-circle',
      color: COLORS.primary,
      description: 'Staged for pickup',
      nextAction: 'Deliver',
    },
    {
      key: 'delivered',
      label: 'Delivered',
      icon: 'checkbox',
      color: COLORS.success,
      description: 'Complete & paid',
      nextAction: null,
    },
  ];

  const renderStage = (stage, index) => {
    const count = stats?.byStatus[stage.key] || 0;
    const isLast = index === workflowStages.length - 1;

    return (
      <View key={stage.key} style={styles.stageContainer}>
        <TouchableOpacity
          style={styles.stage}
          onPress={() => onStatusPress(stage.key)}
          activeOpacity={0.7}>
          {/* Stage Icon and Count */}
          <View
            style={[styles.stageIcon, {backgroundColor: stage.color + '20'}]}>
            <Ionicons name={stage.icon} size={32} color={stage.color} />
            {count > 0 && (
              <View style={[styles.countBadge, {backgroundColor: stage.color}]}>
                <Text style={styles.countText}>{count}</Text>
              </View>
            )}
          </View>

          {/* Stage Info */}
          <Text style={styles.stageLabel}>{stage.label}</Text>
          <Text style={styles.stageDescription}>{stage.description}</Text>

          {/* Next Action */}
          {stage.nextAction && count > 0 && (
            <View style={styles.nextAction}>
              <Text style={styles.nextActionText}>{stage.nextAction}</Text>
              <Ionicons
                name="arrow-forward"
                size={12}
                color={COLORS.textSecondary}
              />
            </View>
          )}
        </TouchableOpacity>

        {/* Arrow to next stage */}
        {!isLast && (
          <View style={styles.arrow}>
            <Ionicons
              name="arrow-forward"
              size={24}
              color={COLORS.textSecondary}
            />
          </View>
        )}
      </View>
    );
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}>
      {workflowStages.map((stage, index) => renderStage(stage, index))}
    </ScrollView>
  );
};

const TicketMetricsCard = ({stats}) => {
  if (!stats) {
    return null;
  }

  const metrics = [
    {
      label: 'Active Tickets',
      value: stats.total || 0,
      icon: 'car',
      color: COLORS.primary,
    },
    {
      label: 'Avg. Ready Time',
      value: stats.averageTime?.toReady
        ? `${Math.round(stats.averageTime.toReady)}m`
        : '--',
      icon: 'time',
      color: COLORS.warning,
    },
    {
      label: 'Completed Today',
      value: stats.completedToday || 0,
      icon: 'checkmark-circle',
      color: COLORS.success,
    },
  ];

  return (
    <View style={styles.metricsContainer}>
      {metrics.map((metric, index) => (
        <View key={index} style={styles.metricCard}>
          <View
            style={[styles.metricIcon, {backgroundColor: metric.color + '20'}]}>
            <Ionicons name={metric.icon} size={24} color={metric.color} />
          </View>
          <Text style={styles.metricValue}>{metric.value}</Text>
          <Text style={styles.metricLabel}>{metric.label}</Text>
        </View>
      ))}
    </View>
  );
};

// Combined Dashboard Component
export const TicketDashboard = ({stats, onStatusPress}) => {
  return (
    <View style={styles.dashboardContainer}>
      {/* Metrics Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Today's Performance</Text>
        <TicketMetricsCard stats={stats} />
      </View>

      {/* Workflow Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Ticket Workflow</Text>
        <TicketWorkflowDashboard stats={stats} onStatusPress={onStatusPress} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  stageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stage: {
    alignItems: 'center',
    marginRight: 8,
  },
  stageIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    position: 'relative',
  },
  countBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  countText: {
    fontSize: 12,
    fontFamily: 'Poppins-Bold',
    color: '#fff',
  },
  stageLabel: {
    fontSize: 14,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    marginBottom: 2,
  },
  stageDescription: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  nextAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: COLORS.inputBg,
    borderRadius: 12,
  },
  nextActionText: {
    fontSize: 11,
    fontFamily: 'Poppins-Medium',
    color: COLORS.textSecondary,
  },
  arrow: {
    marginHorizontal: 8,
  },
  // Metrics Styles
  metricsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  metricCard: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  metricIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricValue: {
    fontSize: 24,
    fontFamily: 'Poppins-Bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  metricLabel: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  // Dashboard Styles
  dashboardContainer: {
    backgroundColor: COLORS.background,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    marginBottom: 12,
    paddingHorizontal: 16,
  },
});

export default TicketWorkflowDashboard;
