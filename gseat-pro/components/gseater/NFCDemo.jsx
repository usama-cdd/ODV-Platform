import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import NFCTicketService from '../../services/NFCTicketService';

/**
 * NFCDemo - Simple demo component to test NFC functionality
 * Shows NFC status and allows testing touch transfer
 */
const NFCDemo = () => {
  const [nfcStatus, setNfcStatus] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    checkNFCStatus();
  }, []);

  const checkNFCStatus = async () => {
    const status = await NFCTicketService.getNFCStatus();
    setNfcStatus(status);
  };

  const testNFCTransfer = async () => {
    setIsLoading(true);
    
    // Create a demo ticket
    const demoTicket = {
      id: 'demo-123',
      ticket_number: 'DEMO123',
      vehicle_make: 'Tesla',
      vehicle_model: 'Model 3',
      vehicle_color: 'White',
      license_plate: 'DEMO123'
    };

    try {
      const result = await NFCTicketService.shareTicket(demoTicket);
      
      if (result.success) {
        Alert.alert('✅ NFC Success!', 'Demo ticket shared via touch transfer');
      } else {
        Alert.alert('❌ NFC Failed', result.error || 'Touch transfer failed');
      }
    } catch (error) {
      Alert.alert('❌ Error', error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusColor = () => {
    if (!nfcStatus) return COLORS.textSecondary;
    if (nfcStatus.available && nfcStatus.enabled) return COLORS.success;
    if (nfcStatus.available && !nfcStatus.enabled) return COLORS.warning;
    return COLORS.error;
  };

  const getStatusIcon = () => {
    if (!nfcStatus) return 'help-circle';
    if (nfcStatus.available && nfcStatus.enabled) return 'checkmark-circle';
    if (nfcStatus.available && !nfcStatus.enabled) return 'warning';
    return 'close-circle';
  };

  if (Platform.OS !== 'android') {
    return (
      <View style={styles.container}>
        <View style={styles.statusCard}>
          <Ionicons name="phone-portrait" size={48} color={COLORS.textSecondary} />
          <Text style={styles.title}>NFC Not Available</Text>
          <Text style={styles.subtitle}>NFC touch transfer only works on Android devices</Text>
          <Text style={styles.suggestion}>Use QR code or share link instead</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>🚗 NFC Ticket Transfer Demo</Text>
      
      {/* NFC Status Card */}
      <View style={styles.statusCard}>
        <Ionicons 
          name={getStatusIcon()} 
          size={48} 
          color={getStatusColor()} 
        />
        <Text style={styles.title}>NFC Status</Text>
        <Text style={[styles.status, { color: getStatusColor() }]}>
          {nfcStatus?.reason || 'Checking...'}
        </Text>
        <Text style={styles.suggestion}>
          {nfcStatus?.suggestion || 'Please wait...'}
        </Text>
        
        <TouchableOpacity 
          style={styles.refreshButton} 
          onPress={checkNFCStatus}
        >
          <Ionicons name="refresh" size={16} color={COLORS.primary} />
          <Text style={styles.refreshText}>Refresh Status</Text>
        </TouchableOpacity>
      </View>

      {/* Demo Transfer Button */}
      {nfcStatus?.available && nfcStatus?.enabled && (
        <View style={styles.demoCard}>
          <Text style={styles.demoTitle}>Test Touch Transfer</Text>
          <Text style={styles.demoSubtitle}>
            This will create a demo ticket and prepare it for NFC transfer
          </Text>
          
          <TouchableOpacity 
            style={[styles.demoButton, isLoading && styles.demoButtonDisabled]} 
            onPress={testNFCTransfer}
            disabled={isLoading}
          >
            <Ionicons 
              name="radio" 
              size={24} 
              color="white" 
            />
            <Text style={styles.demoButtonText}>
              {isLoading ? 'Preparing...' : 'Start Touch Transfer'}
            </Text>
          </TouchableOpacity>
          
          <Text style={styles.instructions}>
            After tapping the button, touch another NFC-enabled phone to transfer the demo ticket
          </Text>
        </View>
      )}

      {/* Enable NFC Button */}
      {nfcStatus?.available && !nfcStatus?.enabled && (
        <TouchableOpacity 
          style={styles.enableButton} 
          onPress={() => NFCTicketService.promptEnableNFC()}
        >
          <Ionicons name="settings" size={20} color={COLORS.primary} />
          <Text style={styles.enableButtonText}>Enable NFC</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: COLORS.background,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 30,
    color: COLORS.textPrimary,
  },
  statusCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: 10,
    marginBottom: 5,
  },
  status: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 10,
  },
  suggestion: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 15,
    padding: 8,
  },
  refreshText: {
    color: COLORS.primary,
    marginLeft: 5,
    fontSize: 14,
  },
  demoCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  demoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 5,
  },
  demoSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  demoButton: {
    backgroundColor: COLORS.success,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 15,
  },
  demoButtonDisabled: {
    opacity: 0.6,
  },
  demoButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  instructions: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  enableButton: {
    backgroundColor: COLORS.cardBackground,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  enableButtonText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});

export default NFCDemo;
