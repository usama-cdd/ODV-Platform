import React from 'react';
import {View, StyleSheet} from 'react-native';
import WalletScreen from '../wallet/WalletScreen';

const PayoutsScreen = ({navigation, route}) => {
  return (
    <View style={styles.container}>
      <WalletScreen navigation={navigation} route={route} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
});

export default PayoutsScreen;
