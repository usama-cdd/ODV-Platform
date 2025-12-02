/**
 * SMS Method Selector Component
 * Let valets choose: Twilio (professional) or Their Phone (personal)
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

const SMSMethodSelector = ({ value, onChange, valetName }) => {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>📱 Send Ticket Link:</Text>

      <View style={styles.buttonGroup}>
        {/* Twilio Option - Professional */}
        <TouchableOpacity
          style={[styles.methodButton, value === 'twilio' && styles.active]}
          onPress={() => onChange('twilio')}
          activeOpacity={0.7}
        >
          <View style={styles.iconContainer}>
            <Icon
              name="cloud"
              size={28}
              color={value === 'twilio' ? '#4CAF50' : '#666'}
            />
          </View>
          <View style={styles.buttonText}>
            <Text style={[styles.methodName, value === 'twilio' && styles.activeText]}>
              Twilio
            </Text>
            <Text style={styles.methodDesc}>844-ODV-1283</Text>
            <Text style={styles.methodSubtext}>Professional • Tracked</Text>
          </View>
          {value === 'twilio' && (
            <Icon name="check-circle" size={24} color="#4CAF50" />
          )}
        </TouchableOpacity>

        {/* Native SMS Option - Personal */}
        <TouchableOpacity
          style={[styles.methodButton, value === 'native' && styles.active]}
          onPress={() => onChange('native')}
          activeOpacity={0.7}
        >
          <View style={styles.iconContainer}>
            <Icon
              name="smartphone"
              size={28}
              color={value === 'native' ? '#4CAF50' : '#666'}
            />
          </View>
          <View style={styles.buttonText}>
            <Text style={[styles.methodName, value === 'native' && styles.activeText]}>
              My Phone
            </Text>
            <Text style={styles.methodDesc}>Your number</Text>
            <Text style={styles.methodSubtext}>Personal • Works Offline</Text>
          </View>
          {value === 'native' && (
            <Icon name="check-circle" size={24} color="#4CAF50" />
          )}
        </TouchableOpacity>
      </View>

      {/* Helpful hint based on selection */}
      <View style={styles.hint}>
        {value === 'twilio' ? (
          <Text style={styles.hintText}>
            ℹ️ Customer will receive SMS from 844-ODV-1283
          </Text>
        ) : (
          <Text style={styles.hintText}>
            ℹ️ SMS app will open - you send from your personal number
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 16,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: 12,
  },
  methodButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    minHeight: 85,
  },
  active: {
    backgroundColor: '#E8F5E9',
    borderColor: '#4CAF50',
  },
  iconContainer: {
    width: 40,
    alignItems: 'center',
  },
  buttonText: {
    marginLeft: 8,
    flex: 1,
  },
  methodName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  activeText: {
    color: '#4CAF50',
  },
  methodDesc: {
    fontSize: 13,
    color: '#666',
    marginTop: 2,
  },
  methodSubtext: {
    fontSize: 11,
    color: '#999',
    marginTop: 4,
  },
  hint: {
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#E3F2FD',
    borderRadius: 8,
  },
  hintText: {
    fontSize: 13,
    color: '#1976D2',
  },
});

export default SMSMethodSelector;
