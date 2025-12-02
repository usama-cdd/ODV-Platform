import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const ChannelSelector = ({channels, selectedChannel, onSelectChannel}) => {
  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        {channels.map(channel => (
          <TouchableOpacity
            key={channel.id}
            style={[
              styles.channelButton,
              selectedChannel === channel.id && styles.selectedChannel,
            ]}
            onPress={() => onSelectChannel(channel.id)}>
            <Icon
              name={channel.id === 'voice-ai' ? 'robot' : 'radio-tower'}
              size={16}
              color={selectedChannel === channel.id ? '#1A1A1A' : '#AEA36D'}
            />
            <Text
              style={[
                styles.channelText,
                selectedChannel === channel.id && styles.selectedChannelText,
              ]}>
              {channel.name}
            </Text>
            {channel.active && <View style={styles.activeIndicator} />}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 50,
  },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  channelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
    paddingVertical: 8,
    marginRight: 10,
    borderRadius: 20,
    backgroundColor: '#222222',
    borderWidth: 1,
    borderColor: '#AEA36D',
  },
  selectedChannel: {
    backgroundColor: '#AEA36D',
  },
  channelText: {
    color: '#AEA36D',
    marginLeft: 5,
    fontSize: 14,
  },
  selectedChannelText: {
    color: '#1A1A1A',
    fontWeight: 'bold',
  },
  activeIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
    marginLeft: 5,
  },
});

export default ChannelSelector;
