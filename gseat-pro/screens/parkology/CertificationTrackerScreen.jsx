import React from 'react';
import {View, Text, ScrollView, StyleSheet} from 'react-native';

const CertificationTrackerScreen = () => {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.content}>
        <View style={styles.section}>
          <Text style={styles.title}>
            Certification Tracker
          </Text>
          <Text style={styles.description}>
            Your earned badges, levels, and certification milestones will appear
            here.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
  },
  content: {
    gap: 24,
  },
  section: {
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#F0B429', // Vegas Gold / Yellow
    marginBottom: 8,
  },
  description: {
    fontSize: 16,
    color: '#9CA3AF', // Gray
    lineHeight: 22,
  },
});

export default CertificationTrackerScreen;
