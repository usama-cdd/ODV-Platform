import React, {useState, useEffect} from 'react';
import {View, StyleSheet, Modal} from 'react-native';
// Temporary stubs for Claims components during migration
const MobileClaimsDashboard = ({navigation, route, onCreateNewClaim}) => {
  const {Text, TouchableOpacity} = require('react-native');
  return (
    <>
      <Text style={{color: '#AEA36D', textAlign: 'center', marginTop: 50}}>BricksOS Claims - Migration in Progress</Text>
      <TouchableOpacity onPress={onCreateNewClaim} style={{backgroundColor: '#AEA36D', padding: 10, margin: 20, borderRadius: 5}}>
        <Text style={{textAlign: 'center', color: '#000'}}>Create New Claim</Text>
      </TouchableOpacity>
    </>
  );
};
const CreateClaimFormNative = ({visible, onClose, onSuccess}) => {
  const {Text, TouchableOpacity} = require('react-native');
  return (
    <Text style={{color: '#AEA36D', textAlign: 'center', margin: 20}}>Claim Form - Migration in Progress</Text>
  );
};

const ClaimsScreen = ({navigation, route}) => {
  const [showNewClaimModal, setShowNewClaimModal] = useState(false);

  // Check if we should open the new claim form immediately
  useEffect(() => {
    if (route?.params?.openNewClaim) {
      setShowNewClaimModal(true);
    }
  }, [route?.params?.openNewClaim]);

  const handleClaimSuccess = claimId => {
    setShowNewClaimModal(false);
    // Could refresh the dashboard or navigate to claim detail
  };

  const handleCancel = () => {
    setShowNewClaimModal(false);
  };

  return (
    <View style={styles.container}>
      <MobileClaimsDashboard navigation={navigation} route={route} />

      {/* New Claim Modal */}
      <Modal
        visible={showNewClaimModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleCancel}>
        <View style={styles.modalContainer}>
          <CreateClaimFormNative
            onSuccess={handleClaimSuccess}
            onCancel={handleCancel}
          />
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
});

export default ClaimsScreen;
