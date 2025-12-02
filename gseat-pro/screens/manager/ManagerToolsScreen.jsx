// screens/manager/ManagerToolsScreen.jsx
import React from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

export default function ManagerToolsScreen({currentUser}) {
  const navigation = useNavigation();
  const VEGAS_GOLD = '#AEA36D';

  const managerTools = [
    {
      label: 'Schedule',
      icon: 'calendar-clock',
      route: 'ScheduleManagement',
      description: 'Manage valet schedules from the field',
      comingSoon: true,
    },
    {
      label: 'Events',
      icon: 'calendar-star',
      route: 'EventBooking',
      description: 'Book and manage events on-the-go',
      comingSoon: true,
    },
    {
      label: 'Onboarding',
      icon: 'account-plus',
      route: 'FieldOnboarding',
      description: 'Start valet onboarding process',
      comingSoon: true,
    },
    {
      label: 'Team Oversight',
      icon: 'account-group',
      route: 'TeamManagement',
      description: 'Monitor team performance and locations',
      comingSoon: true,
    },
    {
      label: 'Analytics',
      icon: 'chart-line',
      route: 'ManagerAnalytics',
      description: 'View performance metrics and insights',
      comingSoon: true,
    },
  ];

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Icon name="shield-account" size={48} color={VEGAS_GOLD} />
        <Text style={styles.title}>Manager Tools</Text>
        <Text style={styles.subtitle}>
          Field operations and team management
        </Text>
      </View>

      <View style={styles.toolsContainer}>
        {managerTools.map(tool => (
          <Pressable
            key={tool.label}
            onPress={() => {
              if (!tool.comingSoon) {
                navigation.navigate(tool.route);
              }
            }}
            style={({pressed}) => [
              styles.toolCard,
              pressed && !tool.comingSoon && styles.toolCardPressed,
              tool.comingSoon && styles.toolCardDisabled,
            ]}
            android_ripple={{
              color: tool.comingSoon ? '#444' : `${VEGAS_GOLD}33`,
            }}
            disabled={tool.comingSoon}>
            <View style={styles.toolIcon}>
              <Icon
                name={tool.icon}
                size={40}
                color={tool.comingSoon ? '#666' : VEGAS_GOLD}
              />
              {tool.comingSoon && (
                <View style={styles.comingSoonBadge}>
                  <Text style={styles.comingSoonText}>Soon</Text>
                </View>
              )}
            </View>
            <View style={styles.toolContent}>
              <Text
                style={[
                  styles.toolLabel,
                  tool.comingSoon && styles.toolLabelDisabled,
                ]}>
                {tool.label}
              </Text>
              <Text
                style={[
                  styles.toolDescription,
                  tool.comingSoon && styles.toolDescriptionDisabled,
                ]}>
                {tool.description}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Badge-controlled access • Manager/Lead only
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    alignItems: 'center',
    padding: 24,
    paddingTop: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginTop: 12,
  },
  subtitle: {
    fontSize: 14,
    color: '#888',
    marginTop: 4,
  },
  toolsContainer: {
    padding: 16,
  },
  toolCard: {
    flexDirection: 'row',
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#374151',
  },
  toolCardPressed: {
    transform: [{scale: 0.98}],
    opacity: 0.8,
  },
  toolCardDisabled: {
    opacity: 0.5,
  },
  toolIcon: {
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    position: 'relative',
  },
  comingSoonBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#AEA36D',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  comingSoonText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#000',
  },
  toolContent: {
    flex: 1,
  },
  toolLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#AEA36D',
    marginBottom: 4,
  },
  toolLabelDisabled: {
    color: '#666',
  },
  toolDescription: {
    fontSize: 14,
    color: '#999',
    lineHeight: 20,
  },
  toolDescriptionDisabled: {
    color: '#555',
  },
  footer: {
    padding: 24,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
});
