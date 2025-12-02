import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Vibration,
} from 'react-native';
import { Phone, MessageSquare, Clock, Settings } from 'lucide-react-native';
import PhoneAccessService from '../../services/PhoneAccessService';
import TwilioVoiceService from '../../services/TwilioVoiceService';
import DTMFSoundService from '../../services/DTMFSoundService';

/**
 * PhoneHomeScreen - Main phone interface in GSEAT Pro
 * Shows: Line selector, dialer, recent calls, quick actions
 */
const PhoneHomeScreen = () => {
  const [selectedLine, setSelectedLine] = useState(null);
  const [availableLines, setAvailableLines] = useState([]);
  const [recentCalls, setRecentCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialNumber, setDialNumber] = useState('');

  useEffect(() => {
    initializePhone();
  }, []);

  const initializePhone = async () => {
    try {
      // Initialize services
      await PhoneAccessService.initialize();
      await TwilioVoiceService.initialize();

      // Get available phone lines
      const lines = await PhoneAccessService.getOutboundNumbers();
      setAvailableLines(lines);
      if (lines.length > 0) {
        setSelectedLine(lines[0]);
      }

      // Get recent calls
      const calls = await PhoneAccessService.getCallHistory(10);
      setRecentCalls(calls);

      setLoading(false);
    } catch (error) {
      console.error('Error initializing phone:', error);
      setLoading(false);
    }
  };

  const handleMakeCall = async () => {
    if (!dialNumber || !selectedLine) return;

    // Add haptic feedback for call initiation
    Vibration.vibrate(100); // Longer vibration for important action

    try {
      await TwilioVoiceService.makeCall(
        dialNumber,
        selectedLine.number,
        selectedLine.clientId
      );
      setDialNumber('');
    } catch (error) {
      console.error('Error making call:', error);
      alert('Failed to make call: ' + error.message);
    }
  };

  const handleDialPad = async (digit) => {
    // Add haptic feedback for better touch experience
    Vibration.vibrate(50); // Short vibration

    // Play DTMF sound for authentic phone experience
    try {
      await DTMFSoundService.playTone(digit);
    } catch (error) {
      console.debug('DTMF sound failed (non-critical):', error);
    }

    setDialNumber(prev => prev + digit);
  };

  const handleBackspace = () => {
    // Add haptic feedback for backspace
    Vibration.vibrate(30); // Shorter vibration for backspace
    setDialNumber(prev => prev.slice(0, -1));
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading phone...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Phone</Text>
          <TouchableOpacity onPress={() => {}}>
            <Settings size={24} color="#D4AF37" />
          </TouchableOpacity>
        </View>

        {/* Line Selector */}
        <View style={styles.lineSelector}>
          <Text style={styles.lineSelectorLabel}>Calling from:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {availableLines.map((line) => (
              <TouchableOpacity
                key={line.number}
                style={[
                  styles.lineChip,
                  selectedLine?.number === line.number && styles.lineChipActive,
                ]}
                onPress={() => setSelectedLine(line)}
              >
                <Text
                  style={[
                    styles.lineChipText,
                    selectedLine?.number === line.number && styles.lineChipTextActive,
                  ]}
                >
                  {line.displayName}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Dial Display */}
        <View style={styles.dialDisplay}>
          <Text style={styles.dialNumber}>
            {dialNumber || 'Enter number'}
          </Text>
          {dialNumber && (
            <TouchableOpacity onPress={handleBackspace} style={styles.backspace}>
              <Text style={styles.backspaceText}>⌫</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Dial Pad */}
        <View style={styles.dialPad}>
          {[
            ['1', '2', '3'],
            ['4', '5', '6'],
            ['7', '8', '9'],
            ['*', '0', '#'],
          ].map((row, rowIndex) => (
            <View key={rowIndex} style={styles.dialPadRow}>
              {row.map((digit) => (
                <TouchableOpacity
                  key={digit}
                  style={styles.dialPadButton}
                  onPress={() => handleDialPad(digit)}
                  activeOpacity={0.7}
                  delayPressIn={0}
                >
                  <Text style={styles.dialPadButtonText}>{digit}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ))}
        </View>

        {/* Call Button */}
        <TouchableOpacity
          style={[styles.callButton, !dialNumber && styles.callButtonDisabled]}
          onPress={handleMakeCall}
          disabled={!dialNumber}
          activeOpacity={0.8}
        >
          <Phone size={36} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickAction}>
            <MessageSquare size={24} color="#D4AF37" />
            <Text style={styles.quickActionText}>SMS</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction}>
            <Clock size={24} color="#D4AF37" />
            <Text style={styles.quickActionText}>History</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Calls */}
        <View style={styles.recentCalls}>
          <Text style={styles.sectionTitle}>Recent Calls</Text>
          {recentCalls.length === 0 ? (
            <Text style={styles.emptyText}>No recent calls</Text>
          ) : (
            recentCalls.slice(0, 5).map((call) => (
              <TouchableOpacity key={call.id} style={styles.callItem}>
                <View style={styles.callItemLeft}>
                  <Text style={styles.callItemNumber}>
                    {call.direction === 'outbound' ? call.toNumber : call.fromNumber}
                  </Text>
                  <Text style={styles.callItemDate}>
                    {new Date(call.timestamp).toLocaleDateString()}
                  </Text>
                </View>
                <View style={styles.callItemRight}>
                  <Text style={styles.callItemStatus}>{call.status}</Text>
                  <Text style={styles.callItemDuration}>
                    {call.duration ? `${Math.floor(call.duration / 60)}:${(call.duration % 60).toString().padStart(2, '0')}` : '-'}
                  </Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#030712',
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#9CA3AF',
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  lineSelector: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#111827',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
  },
  lineSelectorLabel: {
    color: '#9CA3AF',
    fontSize: 12,
    marginBottom: 8,
  },
  lineChip: {
    backgroundColor: '#1F2937',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#374151',
  },
  lineChipActive: {
    backgroundColor: '#D4AF37',
    borderColor: '#D4AF37',
  },
  lineChipText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '600',
  },
  lineChipTextActive: {
    color: '#000000',
  },
  dialDisplay: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 40,
    marginBottom: 16,
  },
  dialNumber: {
    fontSize: 32,
    color: '#FFFFFF',
    fontWeight: '300',
    letterSpacing: 2,
  },
  backspace: {
    marginLeft: 12,
    padding: 8,
  },
  backspaceText: {
    fontSize: 24,
    color: '#D4AF37',
  },
  dialPad: {
    paddingHorizontal: 20, // Reduced from 40 to bring buttons closer
    marginBottom: 24,
  },
  dialPadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8, // Reduced from 16 to bring rows closer
  },
  dialPadButton: {
    width: 100, // Increased from 80 for bigger touch area
    height: 100, // Increased from 80 for bigger touch area
    borderRadius: 50, // Adjusted for new size
    backgroundColor: '#1F2937',
    justifyContent: 'center',
    alignItems: 'center',
    // Add shadow for better visual feedback
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  dialPadButtonText: {
    fontSize: 42, // Increased from 32 for bigger numbers
    color: '#FFFFFF',
    fontWeight: '400', // Slightly bolder for better visibility
  },
  callButton: {
    width: 80, // Increased from 64 for bigger touch area
    height: 80, // Increased from 64 for bigger touch area
    borderRadius: 40, // Adjusted for new size
    backgroundColor: '#34C759',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  callButtonDisabled: {
    backgroundColor: '#374151',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingHorizontal: 40,
    marginBottom: 32,
    gap: 40,
  },
  quickAction: {
    alignItems: 'center',
  },
  quickActionText: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 8,
  },
  recentCalls: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  emptyText: {
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 20,
  },
  callItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#111827',
    borderRadius: 8,
    marginBottom: 8,
  },
  callItemLeft: {
    flex: 1,
  },
  callItemNumber: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  callItemDate: {
    color: '#6B7280',
    fontSize: 12,
  },
  callItemRight: {
    alignItems: 'flex-end',
  },
  callItemStatus: {
    color: '#D4AF37',
    fontSize: 12,
    marginBottom: 4,
  },
  callItemDuration: {
    color: '#9CA3AF',
    fontSize: 12,
  },
});

export default PhoneHomeScreen;
