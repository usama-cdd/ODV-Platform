import React, {useState} from 'react';
import {View, StyleSheet, Text, Image} from 'react-native';
import ValetContract from './ValetContract';
import DocumentUpload from './DocumentUpload';
import BankAccountSetup from '../../components/BankAccountSetup'; // Assuming this is the correct path
import {theme} from '../../constants/theme';

const ValetOnboardingFlow = ({onOnboardingComplete}) => {
  const [step, setStep] = useState(1);

  const nextStep = () => setStep(step + 1);
  const prevStep = () => setStep(step - 1);

  const renderStep = () => {
    switch (step) {
      case 1:
        return <ValetContract onAgree={nextStep} />;
      case 2:
        return <DocumentUpload onComplete={nextStep} />;
      case 3:
        // This component needs to be created or adapted for native
        return <BankAccountSetup onComplete={onOnboardingComplete} />;
      default:
        onOnboardingComplete();
        return null;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Image
          source={require('../../../assets/images/odv-logo.png')}
          style={styles.logo}
        />
        <Text style={styles.title}>Valet Onboarding</Text>
      </View>
      <View style={styles.content}>{renderStep()}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background.dark,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  logo: {
    width: 50,
    height: 50,
    marginRight: 15,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: theme.colors.primary.main,
  },
  content: {
    flex: 1,
  },
});

export default ValetOnboardingFlow;
