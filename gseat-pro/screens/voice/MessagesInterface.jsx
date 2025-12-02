
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const MessagesInterface = () => {
  return (
    <View style={styles.container}>
      <Text>Messages Interface</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default MessagesInterface;
