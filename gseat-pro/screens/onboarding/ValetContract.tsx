import React, {useRef} from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import SignatureScreen from 'react-native-signature-canvas';
import {theme} from '../../constants/theme';
import logger from '../../utils/logger/LoggerService.js';

const ValetContract = ({onAgree}) => {
  const signatureRef = useRef();

  const handleOK = signature => {
    logger.debug(signature);
    onAgree();
  };

  const handleClear = () => {
    signatureRef.current.clearSignature();
  };

  const handleConfirm = () => {
    signatureRef.current.readSignature();
  };

  const webStyle = '.m-signature-pad--footer {display: none; margin: 0px;}';

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Independent Contractor Agreement</Text>
      <Text style={styles.text}>
        Please review the terms and conditions of the Independent Contractor
        Agreement. By signing below, you acknowledge that you have read,
        understood, and agree to be bound by its terms.
      </Text>
      <View style={styles.signatureBox}>
        <SignatureScreen
          ref={signatureRef}
          onOK={handleOK}
          webStyle={webStyle}
          backgroundColor={theme.colors.background.paper}
          penColor={theme.colors.text.light}
        />
      </View>
      <View style={styles.buttonRow}>
        <TouchableOpacity style={styles.button} onPress={handleClear}>
          <Text style={styles.buttonText}>Clear</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, styles.confirmButton]}
          onPress={handleConfirm}>
          <Text style={styles.buttonText}>Confirm & Agree</Text>
        </TouchableOpacity>
      </View>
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
    marginBottom: 20,
    textAlign: 'center',
  },
  signatureBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: theme.colors.border.main,
    borderRadius: theme.borderRadius.md,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  button: {
    backgroundColor: theme.colors.secondary.main,
    padding: 15,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 5,
  },
  confirmButton: {
    backgroundColor: theme.colors.primary.main,
  },
  buttonText: {
    color: theme.colors.text.light,
    fontWeight: 'bold',
  },
});

export default ValetContract;
