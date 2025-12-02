import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';

const GseaterScreen = () => {
  const [isCameraActive, setIsCameraActive] = useState(false);
  const {hasPermission, requestPermission} = useCameraPermission();
  const device = useCameraDevice('back');
  const camera = useRef(null);

  useEffect(() => {
    if (!hasPermission) {
      requestPermission();
    }
  }, [hasPermission, requestPermission]);

  const openCamera = () => {
    if (hasPermission && device) {
      setIsCameraActive(true);
    } else {
      alert('Camera not ready yet. Please wait or grant permission.');
    }
  };

  const closeCamera = () => {
    setIsCameraActive(false);
  };

  if (isCameraActive) {
    return (
      <View style={styles.cameraContainer}>
        {device ? (
          <Camera
            ref={camera}
            style={StyleSheet.absoluteFill}
            device={device}
            isActive={isCameraActive}
            photo={true}
          />
        ) : (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#AEA36D" />
            <Text>Loading Camera...</Text>
          </View>
        )}
        <TouchableOpacity style={styles.closeButton} onPress={closeCamera}>
          <Text style={styles.closeButtonText}>Close Camera</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome to GSEATer</Text>
      <TouchableOpacity style={styles.openButton} onPress={openCamera}>
        <Text style={styles.buttonText}>Open Camera</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1F2937',
  },
  title: {
    fontSize: 24,
    color: '#AEA36D',
    marginBottom: 20,
  },
  openButton: {
    backgroundColor: '#AEA36D',
    padding: 15,
    borderRadius: 8,
  },
  buttonText: {
    color: '#111827',
    fontWeight: 'bold',
    fontSize: 16,
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: 'black',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButton: {
    position: 'absolute',
    bottom: 50,
    backgroundColor: '#AEA36D',
    padding: 10,
    borderRadius: 5,
  },
  closeButtonText: {
    color: '#111827',
    fontWeight: 'bold',
  },
});

export default GseaterScreen;
