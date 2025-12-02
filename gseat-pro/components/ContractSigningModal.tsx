import React, {useState, useRef} from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import Signature from 'react-native-signature-canvas';
import { supabase } from '../../utils/supabase';
import {format} from 'date-fns';

const {width: screenWidth, height: screenHeight} = Dimensions.get('window');

interface ContractSigningModalProps {
  visible: boolean;
  onClose: () => void;
  contract: any;
  eventId: string;
  onSignComplete: (contractId: string) => void;
}

/**
 * Contract Signing Modal for GSeat Pro
 *
 * Allows valets and clients to sign event contracts on mobile devices
 * Features:
 * - Display contract terms
 * - Capture digital signature
 * - Store signature in Firestore
 * - Email confirmation
 */
const ContractSigningModal: React.FC<ContractSigningModalProps> = ({
  visible,
  onClose,
  contract,
  eventId,
  onSignComplete,
}) => {
  const [loading, setLoading] = useState(false);
  const [showSignature, setShowSignature] = useState(false);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [scrolledToBottom, setScrolledToBottom] = useState(false);
  const signatureRef = useRef<any>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  const handleScroll = (event: any) => {
    const {layoutMeasurement, contentOffset, contentSize} = event.nativeEvent;
    const isCloseToBottom =
      layoutMeasurement.height + contentOffset.y >= contentSize.height - 20;

    if (isCloseToBottom && !scrolledToBottom) {
      setScrolledToBottom(true);
    }
  };

  const handleSignature = (signature: string) => {
    setSignatureData(signature);
  };

  const handleClearSignature = () => {
    signatureRef.current?.clearSignature();
    setSignatureData(null);
  };

  const handleSubmitSignature = async () => {
    if (!signatureData) {
      Alert.alert('Error', 'Please provide a signature');
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Create signature record
      const signatureRecord = {
        contractId: contract.id,
        eventId,
        signedBy: user.id,
        signedByEmail: user.email,
        signedAt: new Date().toISOString(),
        signatureData, // Base64 encoded signature
        ipAddress: '', // Would need to fetch this
        deviceInfo: {
          platform: Platform.OS,
          version: Platform.Version,
        },
        contractVersion: contract.version || '1.0',
        agreedToTerms: true,
      };

      // Store signature
      const { data: signatureData, error: signatureError } = await supabase
        .from('contract_signatures')
        .insert(signatureRecord)
        .select()
        .single();

      if (signatureError) throw signatureError;

      // Update contract status
      await supabase
        .from('event_contracts')
        .update({
          status: 'signed',
          signatureId: signatureData.id,
          signedAt: new Date().toISOString(),
          signedBy: user.id,
        })
        .eq('id', contract.id);

      // Update event status
      await supabase
        .from('events')
        .update({
          contractStatus: 'signed',
          contractSignedAt: new Date().toISOString(),
        })
        .eq('id', eventId);

      Alert.alert(
        'Success',
        'Contract signed successfully! A copy has been sent to your email.',
        [
          {
            text: 'OK',
            onPress: () => {
              onSignComplete(contract.id);
              onClose();
            },
          },
        ],
      );
    } catch (error) {
      console.error('Error signing contract:', error);
      Alert.alert('Error', 'Failed to sign contract. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const renderContractContent = () => {
    if (!contract) {
      return null;
    }

    return (
      <ScrollView
        ref={scrollViewRef}
        style={styles.contractContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}>
        <View style={styles.header}>
          <Text style={styles.title}>Service Agreement</Text>
          <Text style={styles.contractId}>Contract ID: {contract.id}</Text>
          <Text style={styles.date}>
            Date: {format(new Date(), 'MMMM dd, yyyy')}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Event Details</Text>
          <Text style={styles.text}>
            Event Date:{' '}
            {contract.eventDate
              ? format(contract.eventDate.toDate(), 'MMMM dd, yyyy')
              : 'TBD'}
          </Text>
          <Text style={styles.text}>Location: {contract.venue || 'TBD'}</Text>
          <Text style={styles.text}>
            Service Type: {contract.serviceType || 'Valet Parking Services'}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Terms of Service</Text>
          <Text style={styles.text}>
            {contract.terms ||
              `
1. SERVICE PROVISION
Open Door Valet (ODV) agrees to provide professional valet parking services for the event specified above.

2. STAFFING
ODV will provide adequate, trained, and insured valet attendants based on the expected guest count.

3. INSURANCE & LIABILITY
ODV maintains comprehensive general liability and garage keeper's legal liability insurance. Client agrees to the liability limitations specified in this agreement.

4. PAYMENT TERMS
Payment is due within 30 days of service completion. A 50% deposit may be required for first-time clients.

5. CANCELLATION POLICY
Cancellations must be made at least 48 hours before the event. Late cancellations may incur a fee.

6. DAMAGE CLAIMS
Any damage claims must be reported immediately. ODV's liability is limited to actual damages with valid proof.

7. INDEMNIFICATION
Each party agrees to indemnify and hold harmless the other party from claims arising from their negligence.

8. GOVERNING LAW
This agreement is governed by the laws of the state where services are performed.
          `}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pricing</Text>
          <Text style={styles.text}>
            Hourly Rate: ${contract.hourlyRate || '25'} per valet
          </Text>
          <Text style={styles.text}>
            Minimum Hours: {contract.minimumHours || '4'}
          </Text>
          <Text style={styles.text}>
            Estimated Total: ${contract.estimatedTotal || 'TBD'}
          </Text>
        </View>

        <View style={styles.agreementSection}>
          <Text style={styles.agreementText}>
            By signing below, I acknowledge that I have read, understood, and
            agree to be bound by the terms and conditions of this service
            agreement.
          </Text>
        </View>
      </ScrollView>
    );
  };

  const renderSignatureView = () => {
    return (
      <View style={styles.signatureContainer}>
        <Text style={styles.signatureTitle}>Please Sign Below</Text>

        <View style={styles.signatureBox}>
          <Signature
            ref={signatureRef}
            onOK={handleSignature}
            descriptionText=""
            clearText="Clear"
            confirmText="Save"
            webStyle={signatureWebStyle}
            backgroundColor="#f0f0f0"
            penColor="#000"
          />
        </View>

        <View style={styles.signatureButtons}>
          <TouchableOpacity
            style={[styles.button, styles.clearButton]}
            onPress={handleClearSignature}>
            <Text style={styles.buttonText}>Clear</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.submitButton]}
            onPress={handleSubmitSignature}
            disabled={!signatureData || loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={[styles.buttonText, styles.submitButtonText]}>
                Submit Signature
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => setShowSignature(false)}>
          <Text style={styles.backButtonText}>← Back to Contract</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="fullScreen">
      <View style={styles.container}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Contract Review & Signature</Text>
        </View>

        {showSignature ? renderSignatureView() : renderContractContent()}

        {!showSignature && (
          <View style={styles.footer}>
            {!scrolledToBottom && (
              <Text style={styles.scrollHint}>
                ↓ Scroll to read entire contract ↓
              </Text>
            )}

            <TouchableOpacity
              style={[
                styles.button,
                styles.proceedButton,
                !scrolledToBottom && styles.disabledButton,
              ]}
              onPress={() => setShowSignature(true)}
              disabled={!scrolledToBottom}>
              <Text style={[styles.buttonText, styles.proceedButtonText]}>
                Proceed to Sign
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Modal>
  );
};

const signatureWebStyle = `
  .m-signature-pad {
    box-shadow: none;
    border: 1px solid #e0e0e0;
    margin: 0;
  }
  .m-signature-pad--body {
    border: none;
    background-color: #f0f0f0;
  }
  .m-signature-pad--footer {
    display: none;
  }
  body {
    margin: 0;
    padding: 0;
  }
`;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 15,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  closeButton: {
    padding: 5,
  },
  closeButtonText: {
    color: '#AEA36D',
    fontSize: 24,
    fontWeight: 'bold',
  },
  modalTitle: {
    flex: 1,
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginRight: 30,
  },
  contractContent: {
    flex: 1,
    padding: 20,
  },
  header: {
    marginBottom: 20,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 10,
  },
  contractId: {
    fontSize: 12,
    color: '#888',
    marginBottom: 5,
  },
  date: {
    fontSize: 14,
    color: '#aaa',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 10,
  },
  text: {
    fontSize: 14,
    color: '#ccc',
    lineHeight: 20,
    marginBottom: 5,
  },
  agreementSection: {
    backgroundColor: '#1a1a1a',
    padding: 15,
    borderRadius: 8,
    marginVertical: 20,
  },
  agreementText: {
    fontSize: 14,
    color: '#AEA36D',
    fontStyle: 'italic',
    lineHeight: 20,
  },
  footer: {
    backgroundColor: '#1a1a1a',
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  scrollHint: {
    textAlign: 'center',
    color: '#AEA36D',
    marginBottom: 10,
    fontSize: 14,
  },
  button: {
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 8,
    alignItems: 'center',
  },
  proceedButton: {
    backgroundColor: '#AEA36D',
  },
  proceedButtonText: {
    color: '#000',
    fontWeight: 'bold',
  },
  disabledButton: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  signatureContainer: {
    flex: 1,
    padding: 20,
  },
  signatureTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 20,
    textAlign: 'center',
  },
  signatureBox: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 20,
  },
  signatureButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  clearButton: {
    backgroundColor: '#666',
    flex: 0.45,
  },
  submitButton: {
    backgroundColor: '#AEA36D',
    flex: 0.45,
  },
  submitButtonText: {
    color: '#000',
    fontWeight: 'bold',
  },
  backButton: {
    alignItems: 'center',
  },
  backButtonText: {
    color: '#AEA36D',
    fontSize: 16,
  },
});

export default ContractSigningModal;
