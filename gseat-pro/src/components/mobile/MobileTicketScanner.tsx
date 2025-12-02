import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Alert,
  Vibration,
  Modal,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import {
  Camera,
  useCameraDevices,
  useCodeScanner,
} from 'react-native-vision-camera';
import {request, PERMISSIONS, RESULTS} from 'react-native-permissions';
import {
  Play,
  Pause,
  FlashOff,
  Flash,
  X,
  CheckCircle,
} from 'lucide-react-native';
import {OfflineTicketManager} from './OfflineTicketManager';
import {SyncCoordinator} from './SyncCoordinator';

const {width, height} = Dimensions.get('window');

interface TicketData {
  id: string;
  lotId: string;
  vehicleInfo: {
    make: string;
    model: string;
    color: string;
    licensePlate: string;
  };
  timestamp: number;
  location: {
    latitude: number;
    longitude: number;
  };
  valetId: string;
  status: 'scanned' | 'validated' | 'processed';
}

interface MobileTicketScannerProps {
  onTicketScanned: (ticket: TicketData) => void;
  onScannerClose: () => void;
  valetId: string;
  lotId: string;
}

export const MobileTicketScanner: React.FC<MobileTicketScannerProps> = ({
  onTicketScanned,
  onScannerClose,
  valetId,
  lotId,
}) => {
  const [hasPermission, setHasPermission] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<TicketData | null>(null);
  const [showResult, setShowResult] = useState(false);

  const devices = useCameraDevices();
  const device = devices.back;

  const offlineTicketManager = useRef(new OfflineTicketManager()).current;
  const syncCoordinator = useRef(new SyncCoordinator()).current;

  // QR Code Scanner Configuration
  const codeScanner = useCodeScanner({
    codeTypes: ['qr', 'ean-13'],
    onCodeScanned: codes => {
      if (isProcessing || !codes.length) {
        return;
      }

      const code = codes[0];
      if (code.value && code.value !== lastScannedCode) {
        setLastScannedCode(code.value);
        handleQRCodeScanned(code.value);
      }
    },
  });

  useEffect(() => {
    checkCameraPermissions();
  }, []);

  const checkCameraPermissions = async () => {
    try {
      const cameraPermission = await Camera.getCameraPermissionStatus();

      if (cameraPermission !== 'authorized') {
        const newPermission = await Camera.requestCameraPermission();
        setHasPermission(newPermission === 'authorized');
      } else {
        setHasPermission(true);
      }
    } catch (error) {
      console.error('Permission check failed:', error);
      Alert.alert('Permission Error', 'Unable to access camera permissions');
    }
  };

  const handleQRCodeScanned = async (qrData: string) => {
    if (isProcessing) {
      return;
    }

    setIsProcessing(true);
    Vibration.vibrate(100);

    try {
      // Parse QR code data
      const ticketData = await parseQRCode(qrData);

      if (ticketData) {
        // Store ticket offline first
        await offlineTicketManager.storeTicket(ticketData);

        // Attempt immediate sync if online
        syncCoordinator.syncTicket(ticketData);

        setScanResult(ticketData);
        setShowResult(true);
        onTicketScanned(ticketData);

        // Auto-hide result after 3 seconds
        setTimeout(() => {
          setShowResult(false);
          setIsProcessing(false);
          setLastScannedCode(null);
        }, 3000);
      } else {
        Alert.alert(
          'Invalid QR Code',
          'This QR code does not contain valid ticket information',
        );
        setIsProcessing(false);
        setLastScannedCode(null);
      }
    } catch (error) {
      console.error('QR processing error:', error);
      Alert.alert('Scan Error', 'Failed to process QR code');
      setIsProcessing(false);
      setLastScannedCode(null);
    }
  };

  const parseQRCode = async (qrData: string): Promise<TicketData | null> => {
    try {
      // Handle different QR code formats
      let ticketInfo;

      if (qrData.startsWith('{')) {
        // JSON format
        ticketInfo = JSON.parse(qrData);
      } else if (qrData.includes('|')) {
        // Pipe-delimited format: ticketId|lotId|vehicleInfo
        const parts = qrData.split('|');
        ticketInfo = {
          ticketId: parts[0],
          lotId: parts[1],
          vehicleInfo: parts[2] ? JSON.parse(parts[2]) : {},
        };
      } else {
        // Simple ticket ID format
        ticketInfo = {
          ticketId: qrData,
          lotId: lotId,
        };
      }

      // Get current location
      const location = await getCurrentLocation();

      // Create standardized ticket data
      const ticketData: TicketData = {
        id: ticketInfo.ticketId || `ticket_${Date.now()}`,
        lotId: ticketInfo.lotId || lotId,
        vehicleInfo: ticketInfo.vehicleInfo || {
          make: '',
          model: '',
          color: '',
          licensePlate: '',
        },
        timestamp: Date.now(),
        location,
        valetId,
        status: 'scanned',
      };

      return ticketData;
    } catch (error) {
      console.error('QR parsing error:', error);
      return null;
    }
  };

  const getCurrentLocation = (): Promise<{
    latitude: number;
    longitude: number;
  }> => {
    return new Promise(resolve => {
      // Use geolocation to get current position
      // For now, return default location
      resolve({
        latitude: 0,
        longitude: 0,
      });
    });
  };

  const toggleFlash = () => {
    setFlashEnabled(!flashEnabled);
  };

  const toggleScanning = () => {
    setIsActive(!isActive);
  };

  if (!hasPermission) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionText}>
          Camera access required for scanning
        </Text>
        <TouchableOpacity
          style={styles.permissionButton}
          onPress={checkCameraPermissions}>
          <Text style={styles.permissionButtonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Camera not available</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        style={styles.camera}
        device={device}
        isActive={isActive}
        codeScanner={codeScanner}
        torch={flashEnabled ? 'on' : 'off'}
        enableZoomGesture
      />

      {/* Scan Overlay */}
      <View style={styles.overlay}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeButton} onPress={onScannerClose}>
            <X size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.title}>Scan Ticket QR Code</Text>
          <TouchableOpacity style={styles.flashButton} onPress={toggleFlash}>
            {flashEnabled ? (
              <Flash size={24} color="#ffffff" />
            ) : (
              <FlashOff size={24} color="#ffffff" />
            )}
          </TouchableOpacity>
        </View>

        {/* Scan Frame */}
        <View style={styles.scanFrame}>
          <View style={styles.scanArea} />
          <View style={styles.cornerTL} />
          <View style={styles.cornerTR} />
          <View style={styles.cornerBL} />
          <View style={styles.cornerBR} />
        </View>

        {/* Bottom Controls */}
        <View style={styles.controls}>
          <TouchableOpacity
            style={styles.controlButton}
            onPress={toggleScanning}>
            {isActive ? (
              <Pause size={32} color="#ffffff" />
            ) : (
              <Play size={32} color="#ffffff" />
            )}
          </TouchableOpacity>
        </View>

        {/* Processing Indicator */}
        {isProcessing && (
          <View style={styles.processingOverlay}>
            <ActivityIndicator size="large" color="#ffffff" />
            <Text style={styles.processingText}>Processing ticket...</Text>
          </View>
        )}
      </View>

      {/* Scan Result Modal */}
      <Modal visible={showResult} transparent animationType="fade">
        <View style={styles.resultOverlay}>
          <View style={styles.resultContainer}>
            <CheckCircle size={48} color="#4CAF50" />
            <Text style={styles.resultTitle}>Ticket Scanned Successfully!</Text>
            {scanResult && (
              <View style={styles.resultDetails}>
                <Text style={styles.resultText}>
                  Ticket ID: {scanResult.id}
                </Text>
                <Text style={styles.resultText}>Lot: {scanResult.lotId}</Text>
                <Text style={styles.resultText}>
                  Time: {new Date(scanResult.timestamp).toLocaleTimeString()}
                </Text>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'black',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  closeButton: {
    padding: 8,
  },
  title: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
  flashButton: {
    padding: 8,
  },
  scanFrame: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanArea: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderStyle: 'dashed',
  },
  cornerTL: {
    position: 'absolute',
    top: -125,
    left: -125,
    width: 30,
    height: 30,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderColor: '#4CAF50',
  },
  cornerTR: {
    position: 'absolute',
    top: -125,
    right: -125,
    width: 30,
    height: 30,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderColor: '#4CAF50',
  },
  cornerBL: {
    position: 'absolute',
    bottom: -125,
    left: -125,
    width: 30,
    height: 30,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderColor: '#4CAF50',
  },
  cornerBR: {
    position: 'absolute',
    bottom: -125,
    right: -125,
    width: 30,
    height: 30,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderColor: '#4CAF50',
  },
  controls: {
    alignItems: 'center',
    paddingBottom: 50,
  },
  controlButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  processingText: {
    color: '#ffffff',
    fontSize: 18,
    marginTop: 20,
  },
  permissionContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  permissionText: {
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 30,
    color: '#333',
  },
  permissionButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 8,
  },
  permissionButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontSize: 18,
    color: '#999',
  },
  resultOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultContainer: {
    backgroundColor: '#ffffff',
    padding: 30,
    borderRadius: 15,
    alignItems: 'center',
    width: width * 0.8,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginTop: 15,
    marginBottom: 20,
    textAlign: 'center',
  },
  resultDetails: {
    width: '100%',
  },
  resultText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
    textAlign: 'center',
  },
});

export default MobileTicketScanner;
