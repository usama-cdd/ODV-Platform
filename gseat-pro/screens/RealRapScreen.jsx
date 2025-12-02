// screens/RealRapScreen.jsx
import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {COLORS} from '../constants/colors';

const RealRapScreen = ({currentUser}) => {
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState('messages'); // 'messages' or 'radio'

  const handleRadioPress = () => {
    // Navigate to expanded radio view
    navigation.navigate('RealRapRadio');
  };

  const renderMessages = () => {
    return (
      <ScrollView style={styles.contentContainer}>
        <View style={styles.messagesList}>
          {/* Placeholder for messages - will be replaced with actual message components */}
          <View style={styles.messageCard}>
            <View style={styles.messageHeader}>
              <Icon name="account-circle" size={40} color={COLORS.vegasGold} />
              <View style={styles.messageInfo}>
                <Text style={styles.senderName}>System Notification</Text>
                <Text style={styles.messageTime}>2 minutes ago</Text>
              </View>
            </View>
            <Text style={styles.messageText}>
              Your shift at Moxy Hotel starts in 30 minutes
            </Text>
          </View>

          <View style={styles.messageCard}>
            <View style={styles.messageHeader}>
              <Icon name="account-circle" size={40} color={COLORS.vegasGold} />
              <View style={styles.messageInfo}>
                <Text style={styles.senderName}>Doug (Supervisor)</Text>
                <Text style={styles.messageTime}>15 minutes ago</Text>
              </View>
            </View>
            <Text style={styles.messageText}>
              Great job on the VIP service today team!
            </Text>
          </View>

          <View style={styles.messageCard}>
            <View style={styles.messageHeader}>
              <Icon name="account-circle" size={40} color={COLORS.vegasGold} />
              <View style={styles.messageInfo}>
                <Text style={styles.senderName}>Front Desk - Moxy</Text>
                <Text style={styles.messageTime}>1 hour ago</Text>
              </View>
            </View>
            <Text style={styles.messageText}>
              Guest in Room 412 needs their vehicle ready in 10 minutes
            </Text>
          </View>
        </View>

        {/* Quick access to radio */}
        <TouchableOpacity
          style={styles.radioQuickAccess}
          onPress={handleRadioPress}>
          <Icon name="radio" size={24} color={COLORS.vegasGold} />
          <Text style={styles.radioQuickText}>Open Radio Channels</Text>
          <Icon name="chevron-right" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </ScrollView>
    );
  };

  const renderRadioChannels = () => {
    return (
      <ScrollView style={styles.contentContainer}>
        <View style={styles.channelsList}>
          {/* Channel previews */}
          <TouchableOpacity
            style={styles.channelCard}
            onPress={handleRadioPress}>
            <View style={styles.channelHeader}>
              <Icon name="radio-tower" size={24} color={COLORS.vegasGold} />
              <Text style={styles.channelName}>Moxy Team</Text>
              <View style={styles.activeIndicator} />
            </View>
            <Text style={styles.channelStatus}>5 active members</Text>
            <Text style={styles.lastActivity}>Last activity: just now</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.channelCard}
            onPress={handleRadioPress}>
            <View style={styles.channelHeader}>
              <Icon name="radio-tower" size={24} color={COLORS.vegasGold} />
              <Text style={styles.channelName}>Renaissance VIP</Text>
            </View>
            <Text style={styles.channelStatus}>3 active members</Text>
            <Text style={styles.lastActivity}>Last activity: 5 min ago</Text>
          </TouchableOpacity>

          {currentUser?.badges?.includes('council') && (
            <TouchableOpacity
              style={styles.channelCard}
              onPress={handleRadioPress}>
              <View style={styles.channelHeader}>
                <Icon name="crown" size={24} color={COLORS.vegasGold} />
                <Text style={styles.channelName}>Council</Text>
              </View>
              <Text style={styles.channelStatus}>Private channel</Text>
              <Text style={styles.lastActivity}>Last activity: 1 hour ago</Text>
            </TouchableOpacity>
          )}

          {currentUser?.badges?.includes('kot') && (
            <TouchableOpacity
              style={styles.channelCard}
              onPress={handleRadioPress}>
              <View style={styles.channelHeader}>
                <Icon name="chess-knight" size={24} color={COLORS.vegasGold} />
                <Text style={styles.channelName}>The Round Table</Text>
              </View>
              <Text style={styles.channelStatus}>Elite operations</Text>
              <Text style={styles.lastActivity}>Last activity: 30 min ago</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Full radio access button */}
        <TouchableOpacity
          style={styles.fullRadioButton}
          onPress={handleRadioPress}>
          <Icon name="radio" size={24} color="#000" />
          <Text style={styles.fullRadioText}>Open Full Radio Interface</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>RealRap</Text>
        <Text style={styles.subtitle}>Communication Hub</Text>
      </View>

      {/* Tab Selector */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'messages' && styles.activeTab]}
          onPress={() => setActiveTab('messages')}>
          <Icon
            name="message-text"
            size={20}
            color={activeTab === 'messages' ? '#000' : COLORS.vegasGold}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === 'messages' && styles.activeTabText,
            ]}>
            Messages
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'radio' && styles.activeTab]}
          onPress={() => setActiveTab('radio')}>
          <Icon
            name="radio"
            size={20}
            color={activeTab === 'radio' ? '#000' : COLORS.vegasGold}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === 'radio' && styles.activeTabText,
            ]}>
            Radio
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {activeTab === 'messages' ? renderMessages() : renderRadioChannels()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 10,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    gap: 8,
  },
  activeTab: {
    backgroundColor: COLORS.vegasGold,
  },
  tabText: {
    fontSize: 16,
    color: COLORS.vegasGold,
    fontWeight: '500',
  },
  activeTabText: {
    color: '#000',
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: 20,
  },
  messagesList: {
    paddingVertical: 10,
    gap: 12,
  },
  messageCard: {
    backgroundColor: '#1E2132',
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
  },
  messageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  messageInfo: {
    marginLeft: 12,
    flex: 1,
  },
  senderName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.white,
  },
  messageTime: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  messageText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  radioQuickAccess: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 8,
    padding: 16,
    marginVertical: 20,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  radioQuickText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    color: COLORS.vegasGold,
    fontWeight: '500',
  },
  channelsList: {
    paddingVertical: 10,
    gap: 12,
  },
  channelCard: {
    backgroundColor: '#1E2132',
    borderRadius: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
  },
  channelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  channelName: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.white,
    marginLeft: 10,
    flex: 1,
  },
  activeIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
  },
  channelStatus: {
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  lastActivity: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  fullRadioButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
    padding: 16,
    marginVertical: 20,
    gap: 10,
  },
  fullRadioText: {
    fontSize: 16,
    color: '#000',
    fontWeight: '600',
  },
});

export default RealRapScreen;
