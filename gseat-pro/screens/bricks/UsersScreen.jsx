import React from 'react';
import {View, StyleSheet} from 'react-native';
// Temporary stub for MobileUsersDashboard during migration
const MobileUsersDashboard = ({navigation, route}) => {
  const {Text} = require('react-native');
  return <Text style={{color: '#AEA36D', textAlign: 'center', marginTop: 50}}>BricksOS Users - Migration in Progress</Text>;
};

const UsersScreen = ({navigation, route}) => {
  return (
    <View style={styles.container}>
      <MobileUsersDashboard navigation={navigation} route={route} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
});

export default UsersScreen;
