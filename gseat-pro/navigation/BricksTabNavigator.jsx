import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {Ionicons} from '../utils/VectorIcons';
import {COLORS} from '../constants/colors';

// Import BricksOS Mobile Screens
import EnhancedAssignmentsScreen from '../screens/assignments/EnhancedAssignmentsScreen';
import UsersScreen from '../screens/bricks/UsersScreen';
import EventsScreen from '../screens/bricks/EventsScreen';
import PayoutsScreen from '../screens/bricks/PayoutsScreen';
import ClaimsScreen from '../screens/bricks/ClaimsScreen';
import TicketsStackNavigator from './TicketsStackNavigator';

const Tab = createBottomTabNavigator();

const BricksTabNavigator = () => {
  return (
    <Tab.Navigator
      screenOptions={({route}) => ({
        tabBarIcon: ({focused, color, size}) => {
          let iconName;

          switch (route.name) {
            case 'Assignments':
              iconName = focused ? 'calendar' : 'calendar-outline';
              break;
            case 'Users':
              iconName = focused ? 'people' : 'people-outline';
              break;
            case 'Events':
              iconName = focused ? 'star' : 'star-outline';
              break;
            case 'Payouts':
              iconName = focused ? 'card' : 'card-outline';
              break;
            case 'Claims':
              iconName = focused ? 'shield' : 'shield-outline';
              break;
            case 'Tickets':
              iconName = focused ? 'ticket' : 'ticket-outline';
              break;
            default:
              iconName = 'circle';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: COLORS.vegasGold,
        tabBarInactiveTintColor: COLORS.textSecondary,
        tabBarStyle: {
          backgroundColor: COLORS.darkBg,
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          paddingBottom: 5,
          paddingTop: 5,
          height: 60,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
        headerStyle: {
          backgroundColor: COLORS.darkBg,
        },
        headerTintColor: COLORS.vegasGold,
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      })}>
      <Tab.Screen
        name="Assignments"
        component={EnhancedAssignmentsScreen}
        options={{
          title: 'Assignments',
          headerTitle: 'Assignments Dashboard',
        }}
      />
      <Tab.Screen
        name="Users"
        component={UsersScreen}
        options={{
          title: 'Users',
          headerTitle: 'User Management',
        }}
      />
      <Tab.Screen
        name="Events"
        component={EventsScreen}
        options={{
          title: 'Events',
          headerTitle: 'Events Dashboard',
        }}
      />
      <Tab.Screen
        name="Payouts"
        component={PayoutsScreen}
        options={{
          title: 'Payouts',
          headerTitle: 'Payouts Dashboard',
        }}
      />
      <Tab.Screen
        name="Claims"
        component={ClaimsScreen}
        options={{
          title: 'Claims',
          headerTitle: 'Claims Management',
        }}
      />
      <Tab.Screen
        name="Tickets"
        component={TicketsStackNavigator}
        options={{
          title: 'Tickets',
          headerTitle: 'Valet Operations',
          headerShown: false,
        }}
      />
    </Tab.Navigator>
  );
};

export default BricksTabNavigator;
