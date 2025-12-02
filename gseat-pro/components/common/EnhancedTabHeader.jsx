import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import HeaderDropdownMenu from './HeaderDropdownMenu';

const { width } = Dimensions.get('window');

/**
 * Enhanced Tab Header - Replaces navigation with tabs in header
 * Features:
 * - Tabs in header instead of separate navigation
 * - Week scrolling with projected earnings/hours
 * - + button instead of lightning bolt
 * - Compact logo
 * - Settings accessible via dropdown
 */
const EnhancedTabHeader = ({
  activeTab = 'assignments',
  onTabChange,
  userData,
  weekData,
  onWeekChange,
  onCreatePress,
}) => {
  const [currentWeekOffset, setCurrentWeekOffset] = useState(0); // 0 = current week, -1 = last week, +1 = next week

  // Tab configuration
  const tabs = [
    { key: 'assignments', label: 'Assignments', icon: 'calendar-outline' },
    { key: 'tickets', label: 'Tickets', icon: 'ticket-outline' },
    { key: 'earnings', label: 'Earnings', icon: 'card-outline' },
    { key: 'profile', label: 'Profile', icon: 'person-outline' },
  ];

  // Calculate week dates and data
  const getWeekData = (offset = 0) => {
    const today = new Date();
    const currentWeekStart = new Date(today);
    currentWeekStart.setDate(today.getDate() - today.getDay() + offset * 7);
    
    const weekEnd = new Date(currentWeekStart);
    weekEnd.setDate(currentWeekStart.getDate() + 6);

    // Format week display
    const formatWeekDisplay = (start, end) => {
      const startMonth = start.toLocaleDateString('en-US', { month: 'short' });
      const endMonth = end.toLocaleDateString('en-US', { month: 'short' });
      const startDay = start.getDate();
      const endDay = end.getDate();
      
      if (startMonth === endMonth) {
        return `${startMonth} ${startDay}-${endDay}`;
      } else {
        return `${startMonth} ${startDay} - ${endMonth} ${endDay}`;
      }
    };

    return {
      display: formatWeekDisplay(currentWeekStart, weekEnd),
      start: currentWeekStart,
      end: weekEnd,
      isCurrentWeek: offset === 0,
      projectedEarnings: weekData?.projectedEarnings || 0,
      projectedHours: weekData?.projectedHours || 0,
      actualEarnings: weekData?.actualEarnings || 0,
      actualHours: weekData?.actualHours || 0,
    };
  };

  const currentWeek = getWeekData(currentWeekOffset);

  const handleWeekScroll = (direction) => {
    const newOffset = currentWeekOffset + direction;
    setCurrentWeekOffset(newOffset);
    if (onWeekChange) {
      onWeekChange(newOffset);
    }
  };

  const handleTabPress = (tabKey) => {
    if (onTabChange) {
      onTabChange(tabKey);
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Row: Logo + User Info + Settings */}
      <View style={styles.topRow}>
        {/* Compact Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/images/odv-logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        {/* User Info */}
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{userData?.name || 'Valet'}</Text>
          <Text style={styles.userLevel}>Level {userData?.level || 1}</Text>
        </View>

        {/* Settings Menu */}
        <View style={styles.settingsContainer}>
          <HeaderDropdownMenu />
        </View>
      </View>

      {/* Week Navigation Row */}
      <View style={styles.weekRow}>
        <TouchableOpacity 
          style={styles.weekArrow}
          onPress={() => handleWeekScroll(-1)}
        >
          <Ionicons name="chevron-back" size={20} color={COLORS.vegasGold} />
        </TouchableOpacity>

        <View style={styles.weekInfo}>
          <Text style={styles.weekDisplay}>{currentWeek.display}</Text>
          <View style={styles.weekStats}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                ${currentWeek.isCurrentWeek ? currentWeek.projectedEarnings : currentWeek.actualEarnings}
              </Text>
              <Text style={styles.statLabel}>
                {currentWeek.isCurrentWeek ? 'Projected' : 'Earned'}
              </Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {currentWeek.isCurrentWeek ? currentWeek.projectedHours : currentWeek.actualHours}h
              </Text>
              <Text style={styles.statLabel}>
                {currentWeek.isCurrentWeek ? 'Projected' : 'Hours'}
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity 
          style={styles.weekArrow}
          onPress={() => handleWeekScroll(1)}
        >
          <Ionicons name="chevron-forward" size={20} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      {/* Tabs Row */}
      <View style={styles.tabsRow}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
        >
          {tabs.map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.tab,
                activeTab === tab.key && styles.activeTab
              ]}
              onPress={() => handleTabPress(tab.key)}
            >
              <Ionicons 
                name={tab.icon} 
                size={18} 
                color={activeTab === tab.key ? COLORS.darkBg : COLORS.textSecondary} 
              />
              <Text style={[
                styles.tabLabel,
                activeTab === tab.key && styles.activeTabLabel
              ]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Create Button (+ instead of lightning) */}
        <TouchableOpacity 
          style={styles.createButton}
          onPress={onCreatePress}
        >
          <Ionicons name="add" size={24} color={COLORS.darkBg} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.darkBg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingTop: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  logoContainer: {
    width: 60,
  },
  logo: {
    width: 50,
    height: 20,
  },
  userInfo: {
    flex: 1,
    marginLeft: 12,
  },
  userName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  userLevel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  settingsContainer: {
    width: 40,
    alignItems: 'flex-end',
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  weekArrow: {
    padding: 8,
  },
  weekInfo: {
    flex: 1,
    alignItems: 'center',
  },
  weekDisplay: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.vegasGold,
    marginBottom: 4,
  },
  weekStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  statLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 20,
    backgroundColor: COLORS.border,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
  },
  tabsContainer: {
    paddingRight: 16,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginRight: 8,
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  activeTab: {
    backgroundColor: COLORS.vegasGold,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginLeft: 6,
  },
  activeTabLabel: {
    color: COLORS.darkBg,
    fontWeight: '600',
  },
  createButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.vegasGold,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
    marginLeft: 8,
  },
});

export default EnhancedTabHeader;
