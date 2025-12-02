/**
 * Notification Method Selector
 * Smart SMS/WhatsApp selector - automatically detects foreign numbers
 * OOBEO KILLER: Shows "WhatsApp" for foreign numbers that fail in Oobeo!
 */

import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import WhatsAppService from '../../services/WhatsAppService';

const NotificationMethodSelector = ({
  customerPhone,
  onMethodChange,
  disabled = false
}) => {
  const [selectedMethod, setSelectedMethod] = useState('auto');
  const [isForeign, setIsForeign] = useState(false);
  const [recommendedMethod, setRecommendedMethod] = useState('sms');

  useEffect(() => {
    if (customerPhone) {
      // Detect if foreign number
      const foreign = WhatsAppService.isForeignNumber(customerPhone);
      setIsForeign(foreign);

      // Set recommended method
      const method = foreign ? 'whatsapp' : 'sms';
      setRecommendedMethod(method);

      // Auto-select recommended method
      if (selectedMethod === 'auto') {
        onMethodChange?.(method);
      }
    }
  }, [customerPhone]);

  const handleMethodSelect = (method) => {
    setSelectedMethod(method);

    // If auto, use recommended method
    const actualMethod = method === 'auto' ? recommendedMethod : method;
    onMethodChange?.(actualMethod);
  };

  const methods = [
    {
      id: 'auto',
      name: 'Smart Auto',
      icon: 'auto-fix',
      description: isForeign
        ? '🌍 WhatsApp (Foreign #)'
        : '📱 SMS (US/Canada)',
      color: '#aea36d', // Vegas Gold
    },
    {
      id: 'sms',
      name: 'SMS Only',
      icon: 'message-text',
      description: 'Twilio SMS',
      color: '#4A90E2',
      warning: isForeign ? '⚠️ May not work for foreign numbers' : null,
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp',
      icon: 'whatsapp',
      description: 'Better for international',
      color: '#25D366', // WhatsApp green
    },
    {
      id: 'native',
      name: 'Your Phone',
      icon: 'cellphone',
      description: 'Send from your device',
      color: '#FF6B6B',
    },
  ];

  return (
    <View style={styles.container}>
      {/* Header with detection result */}
      <View style={styles.header}>
        <Text style={styles.title}>Send Ticket Via:</Text>
        {isForeign && (
          <View style={styles.badge}>
            <Icon name="earth" size={14} color="#fff" />
            <Text style={styles.badgeText}>Foreign Number Detected</Text>
          </View>
        )}
      </View>

      {/* Method options */}
      <View style={styles.methodsGrid}>
        {methods.map((method) => {
          const isSelected = selectedMethod === method.id;
          const isRecommended = method.id === 'auto' ||
                               (method.id === recommendedMethod && selectedMethod === 'auto');

          return (
            <TouchableOpacity
              key={method.id}
              style={[
                styles.methodCard,
                isSelected && styles.methodCardSelected,
                isSelected && { borderColor: method.color },
                disabled && styles.methodCardDisabled,
              ]}
              onPress={() => !disabled && handleMethodSelect(method.id)}
              disabled={disabled}
            >
              {/* Icon */}
              <Icon
                name={method.icon}
                size={32}
                color={isSelected ? method.color : '#999'}
              />

              {/* Method name */}
              <Text style={[
                styles.methodName,
                isSelected && styles.methodNameSelected,
              ]}>
                {method.name}
              </Text>

              {/* Description */}
              <Text style={styles.methodDescription}>
                {method.description}
              </Text>

              {/* Warning if applicable */}
              {method.warning && (
                <Text style={styles.methodWarning}>
                  {method.warning}
                </Text>
              )}

              {/* Recommended badge */}
              {isRecommended && (
                <View style={[styles.recommendedBadge, { backgroundColor: method.color }]}>
                  <Icon name="star" size={12} color="#fff" />
                  <Text style={styles.recommendedText}>Recommended</Text>
                </View>
              )}

              {/* Selected indicator */}
              {isSelected && (
                <View style={[styles.selectedIndicator, { backgroundColor: method.color }]}>
                  <Icon name="check-circle" size={20} color="#fff" />
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Info box */}
      <View style={styles.infoBox}>
        <Icon name="information-outline" size={16} color="#666" />
        <Text style={styles.infoText}>
          {isForeign
            ? "🌍 Foreign number detected! WhatsApp is recommended for better delivery."
            : "📱 US/Canada number - SMS and WhatsApp both work great!"
          }
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF6B6B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  badgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },
  methodsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  methodCard: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    alignItems: 'center',
    position: 'relative',
  },
  methodCardSelected: {
    backgroundColor: '#fff',
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  methodCardDisabled: {
    opacity: 0.5,
  },
  methodName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  methodNameSelected: {
    color: '#333',
  },
  methodDescription: {
    fontSize: 11,
    color: '#999',
    marginTop: 4,
    textAlign: 'center',
  },
  methodWarning: {
    fontSize: 10,
    color: '#FF6B6B',
    marginTop: 4,
    textAlign: 'center',
    fontWeight: '500',
  },
  recommendedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 2,
  },
  recommendedText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '600',
  },
  selectedIndicator: {
    position: 'absolute',
    top: -6,
    right: -6,
    borderRadius: 16,
    padding: 2,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#f0f7ff',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: '#666',
    lineHeight: 16,
  },
});

export default NotificationMethodSelector;
