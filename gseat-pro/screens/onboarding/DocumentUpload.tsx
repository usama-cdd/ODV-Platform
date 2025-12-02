import React, {useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Alert} from 'react-native';
import DocumentPicker from 'react-native-document-picker';
import {theme} from '../../constants/theme';
import logger from '../../utils/logger/LoggerService.js';

const DocumentUpload = ({onComplete}) => {
  const [w9, setW9] = useState(null);
  const [license, setLicense] = useState(null);

  const selectDoc = async type => {
    try {
      const res = await DocumentPicker.pick({
        type: [DocumentPicker.types.images, DocumentPicker.types.pdf],
      });
      if (type === 'w9') {
        setW9(res[0]);
      } else {
        setLicense(res[0]);
      }
    } catch (err) {
      if (DocumentPicker.isCancel(err)) {
        // User cancelled the picker
      } else {
        throw err;
      }
    }
  };

  const handleComplete = () => {
    if (!w9 || !license) {
      Alert.alert(
        'Missing Documents',
        "Please upload both your W9 and Driver's License to continue.",
      );
      return;
    }
    // In a real app, you'd upload these files to Firebase Storage here
    logger.debug('W9:', w9);
    logger.debug('License:', license);
    onComplete();
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Upload Documents</Text>
      <Text style={styles.text}>
        Please upload a copy of your W9 form and your driver's license.
      </Text>

      <TouchableOpacity
        style={styles.uploadButton}
        onPress={() => selectDoc('w9')}>
        <Text style={styles.uploadButtonText}>
          {w9 ? `W9: ${w9.name}` : 'Select W9 Form'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.uploadButton}
        onPress={() => selectDoc('license')}>
        <Text style={styles.uploadButtonText}>
          {license ? `License: ${license.name}` : "Select Driver's License"}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.confirmButton]}
        onPress={handleComplete}>
        <Text style={styles.buttonText}>Continue</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: theme.colors.text.light,
    marginBottom: 10,
    textAlign: 'center',
  },
  text: {
    fontSize: 14,
    color: theme.colors.text.secondary,
    marginBottom: 30,
    textAlign: 'center',
  },
  uploadButton: {
    backgroundColor: theme.colors.background.paper,
    padding: 20,
    borderRadius: theme.borderRadius.md,
    marginBottom: 20,
    alignItems: 'center',
  },
  uploadButtonText: {
    color: theme.colors.text.light,
  },
  button: {
    backgroundColor: theme.colors.secondary.main,
    padding: 15,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  confirmButton: {
    backgroundColor: theme.colors.primary.main,
  },
  buttonText: {
    color: theme.colors.text.light,
    fontWeight: 'bold',
  },
});

export default DocumentUpload;
