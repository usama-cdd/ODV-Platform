// GSeat-Pro Home Screen - Role-Based UI Example
// Demonstrates how different badge levels see different features

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import { AuthService as UnifiedAuthService } from '../services/UnifiedAuthService.js';
import {useService} from '../contexts/ServiceContext';

// Executive Dashboard for Council Members
const ExecutiveDashboard = () => {
  const navigation = useNavigation();

  return (
    <View style={styles.dashboardContainer}>
      <Text style={styles.dashboardTitle}>Executive Command Center</Text>

      <View style={styles.metricsRow}>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>$2.4M</Text>
          <Text style={styles.metricLabel}>Monthly Revenue</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>847</Text>
          <Text style={styles.metricLabel}>Active Valets</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricValue}>98.7%</Text>
          <Text style={styles.metricLabel}>Client Satisfaction</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.executiveButton}
        onPress={() => navigation?.navigate('TeamMap')}>
        <Text style={styles.buttonText}>📍 Team Map - Fleet Overview</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.executiveButton}>
        <Text style={styles.buttonText}>Strategic Analytics</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.executiveButton}>
        <Text style={styles.buttonText}>Policy Management</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.executiveButton}>
        <Text style={styles.buttonText}>Financial Approvals (3 pending)</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.executiveButton}>
        <Text style={styles.buttonText}>Platform-Wide Insights</Text>
      </TouchableOpacity>
    </View>
  );
};

// Manager Dashboard for KOT/Round Table
const ManagerDashboard = () => {
  const {availableServices} = useService();
  const navigation = useNavigation();

  return (
    <View style={styles.dashboardContainer}>
      <Text style={styles.dashboardTitle}>Operations Management Hub</Text>

      <View style={styles.statsContainer}>
        <Text style={styles.statText}>
          Managing {availableServices.length} Services Today
        </Text>
        <Text style={styles.statText}>
          42 Active Valets | 156 Total Tickets
        </Text>
      </View>

      <TouchableOpacity
        style={styles.managerButton}
        onPress={() => navigation?.navigate('TeamMap')}>
        <Text style={styles.buttonText}>📍 Team Map - Live Locations</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.managerButton}>
        <Text style={styles.buttonText}>Team Performance</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.managerButton}>
        <Text style={styles.buttonText}>Location Analytics</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.managerButton}>
        <Text style={styles.buttonText}>Schedule Builder</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.managerButton}>
        <Text style={styles.buttonText}>Client Relations</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.managerButton}
        onPress={() => navigation?.navigate('SnapMap')}>
        <Text style={styles.buttonText}>Team Map</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.managerButton, styles.payrollButton]}
        onPress={() => navigation?.navigate('PayrollApproval', { user: availableServices?.user })}>
        <Text style={styles.buttonText}>💰 Payroll Approvals</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.managerButton}>
        <Text style={styles.buttonText}>Revenue Optimizer</Text>
      </TouchableOpacity>
    </View>
  );
};

// Standard Dashboard for Certified Valets
const ValetDashboard = ({currentAssignment, navigation}) => (
  <View style={styles.dashboardContainer}>
    <Text style={styles.dashboardTitle}>Valet Operations</Text>

    {currentAssignment ? (
      <View style={styles.assignmentCard}>
        <Text style={styles.assignmentText}>
          Current: {currentAssignment.client_name}
        </Text>
        <Text style={styles.assignmentDetail}>
          {currentAssignment.location}
        </Text>
      </View>
    ) : (
      <Text style={styles.noAssignment}>No active assignment</Text>
    )}

    <TouchableOpacity style={styles.valetButton}>
      <Text style={styles.buttonText}>Create Ticket</Text>
    </TouchableOpacity>

    <TouchableOpacity style={styles.valetButton}>
      <Text style={styles.buttonText}>My Tickets (12)</Text>
    </TouchableOpacity>

    <TouchableOpacity style={styles.valetButton}>
      <Text style={styles.buttonText}>Parking Grid</Text>
    </TouchableOpacity>

    <TouchableOpacity
      style={styles.valetButton}
      onPress={() => navigation?.navigate('Performance')}>
      <Text style={styles.buttonText}>My Earnings</Text>
    </TouchableOpacity>

    <TouchableOpacity
      style={styles.valetButton}
      onPress={() => navigation?.navigate('Availability')}>
      <Text style={styles.buttonText}>My Availability</Text>
    </TouchableOpacity>

    <TouchableOpacity
      style={styles.valetButton}
      onPress={() => navigation?.navigate('BadgeExplorer')}>
      <Text style={styles.buttonText}>My Badges</Text>
    </TouchableOpacity>

    <TouchableOpacity
      style={styles.valetButton}
      onPress={() => navigation?.navigate('TeamMap')}>
      <Text style={styles.buttonText}>📍 Team Map</Text>
    </TouchableOpacity>

    <TouchableOpacity style={styles.valetButton}>
      <Text style={styles.buttonText}>Training Center</Text>
    </TouchableOpacity>
  </View>
);

// Trainee Dashboard with Limited Features
const TraineeDashboard = () => (
  <View style={styles.dashboardContainer}>
    <Text style={styles.dashboardTitle}>Training Mode</Text>

    <View style={styles.trainingCard}>
      <Text style={styles.trainingProgress}>Training Progress: 67%</Text>
      <Text style={styles.trainingDetail}>Module 4 of 6: Customer Service</Text>
    </View>

    <TouchableOpacity style={styles.traineeButton}>
      <Text style={styles.buttonText}>Continue Training</Text>
    </TouchableOpacity>

    <TouchableOpacity style={styles.traineeButton}>
      <Text style={styles.buttonText}>Shadow Mode</Text>
    </TouchableOpacity>

    <TouchableOpacity style={[styles.traineeButton, styles.disabled]}>
      <Text style={styles.disabledText}>Create Ticket (Locked)</Text>
    </TouchableOpacity>

    <TouchableOpacity style={styles.traineeButton}>
      <Text style={styles.buttonText}>Ask Supervisor</Text>
    </TouchableOpacity>
  </View>
);

// Main Component that routes based on role
const HomeScreenByRole = () => {
  const navigation = useNavigation();
  const currentUser = UnifiedAuthService.getCurrentUser();
  const userRole = UnifiedAuthService.getUserRole();
  const {currentAssignments} = useService();

  // Find user's current assignment
  const currentAssignment = currentAssignments.find(
    a => a.valet_id === currentUser?.firebaseUser?.uid,
  );

  // Render dashboard based on role
  const renderDashboard = () => {
    switch (userRole) {
      case 'architect':
      case 'council':
        return <ExecutiveDashboard />;

      case 'kot':
        return <ManagerDashboard />;

      case 'valet':
        return (
          <ValetDashboard
            currentAssignment={currentAssignment}
            navigation={navigation}
          />
        );

      case 'trainee':
        return <TraineeDashboard />;

      default:
        return (
          <View style={styles.dashboardContainer}>
            <Text style={styles.errorText}>
              Please log in to access GSeat-Pro
            </Text>
          </View>
        );
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>GSeat-Pro</Text>
        <Text style={styles.roleText}>Role: {userRole.toUpperCase()}</Text>
        {currentUser?.profile && (
          <Text style={styles.userName}>{currentUser.profile.name}</Text>
        )}
      </View>

      {renderDashboard()}

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Access Level: {UnifiedAuthService.getFeatureAccessLevel()}/5
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#1a1a1a',
    padding: 20,
    paddingTop: 40,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffd700',
  },
  roleText: {
    fontSize: 14,
    color: '#ffd700',
    marginTop: 5,
  },
  userName: {
    fontSize: 16,
    color: '#fff',
    marginTop: 5,
  },
  dashboardContainer: {
    padding: 20,
  },
  dashboardTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#333',
  },

  // Executive Styles
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  metricCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 10,
    flex: 1,
    marginHorizontal: 5,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  metricLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 5,
  },
  executiveButton: {
    backgroundColor: '#4a148c',
    padding: 18,
    borderRadius: 10,
    marginBottom: 12,
  },

  // Manager Styles
  statsContainer: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
  },
  statText: {
    fontSize: 16,
    color: '#333',
    marginBottom: 5,
  },
  managerButton: {
    backgroundColor: '#0d47a1',
    padding: 18,
    borderRadius: 10,
    marginBottom: 12,
  },
  payrollButton: {
    backgroundColor: '#AEA36D', // Vegas Gold for payroll management
  },

  // Valet Styles
  assignmentCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#4caf50',
  },
  assignmentText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  assignmentDetail: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
  },
  noAssignment: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    marginVertical: 20,
  },
  valetButton: {
    backgroundColor: '#2e7d32',
    padding: 18,
    borderRadius: 10,
    marginBottom: 12,
  },

  // Trainee Styles
  trainingCard: {
    backgroundColor: '#fff3e0',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#ff9800',
  },
  trainingProgress: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#e65100',
  },
  trainingDetail: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
  },
  traineeButton: {
    backgroundColor: '#ff9800',
    padding: 18,
    borderRadius: 10,
    marginBottom: 12,
  },

  // Common Styles
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  disabled: {
    backgroundColor: '#ccc',
  },
  disabledText: {
    color: '#666',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  footer: {
    padding: 20,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#666',
  },
  errorText: {
    fontSize: 16,
    color: '#f44336',
    textAlign: 'center',
    marginVertical: 20,
  },
});

export default HomeScreenByRole;
