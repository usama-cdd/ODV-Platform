import {Platform, PermissionsAndroid, Alert} from 'react-native';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {PERMISSIONS, request, check, RESULTS} from 'react-native-permissions';
import {RNCamera} from 'react-native-camera';
import {supabase} from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';
import RNFS from 'react-native-fs';
import TextRecognition from '@react-native-ml-kit/text-recognition';

/**
 * Camera Vision Service - Enhanced mobile camera integration
 * Handles camera permissions, image capture, OCR, QR scanning
 */
class CameraVisionService {
  constructor() {
    this.isInitialized = false;
    this.cameraRef = null;
    this.lastImageUri = null;
  }

  /**
   * Initialize camera permissions and services
   */
  async initialize() {
    if (this.isInitialized) {
      return true;
    }

    try {
      const hasPermissions = await this.requestCameraPermissions();
      if (!hasPermissions) {
        logger.warn('Camera permissions denied');
        return false;
      }

      this.isInitialized = true;
      logger.debug('📷 Camera Vision Service initialized');
      return true;
    } catch (error) {
      logger.error('Error initializing camera service:', error);
      return false;
    }
  }

  /**
   * Request camera and storage permissions
   */
  async requestCameraPermissions() {
    try {
      if (Platform.OS === 'android') {
        // Request camera permission
        const cameraPermission = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Camera Permission',
            message:
              'G-Seat Pro needs camera access to document vehicles and scan tickets',
            buttonPositive: 'OK',
            buttonNegative: 'Cancel',
          },
        );

        // Request storage permission
        const storagePermission = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
          {
            title: 'Storage Permission',
            message: 'G-Seat Pro needs storage access to save photos',
            buttonPositive: 'OK',
            buttonNegative: 'Cancel',
          },
        );

        return (
          cameraPermission === PermissionsAndroid.RESULTS.GRANTED &&
          storagePermission === PermissionsAndroid.RESULTS.GRANTED
        );
      } else {
        // iOS permissions
        const cameraResult = await request(PERMISSIONS.IOS.CAMERA);
        const photoResult = await request(PERMISSIONS.IOS.PHOTO_LIBRARY);

        return (
          cameraResult === RESULTS.GRANTED && photoResult === RESULTS.GRANTED
        );
      }
    } catch (error) {
      logger.error('Error requesting permissions:', error);
      return false;
    }
  }

  /**
   * Capture photo for vehicle documentation
   */
  async captureVehiclePhoto(options = {}) {
    try {
      await this.initialize();

      const defaultOptions = {
        mediaType: 'photo',
        quality: 0.8,
        maxWidth: 1920,
        maxHeight: 1080,
        includeBase64: false,
        storageOptions: {
          skipBackup: true,
          path: 'images',
        },
      };

      const imageOptions = {...defaultOptions, ...options};

      return new Promise((resolve, reject) => {
        launchCamera(imageOptions, response => {
          if (response.didCancel) {
            resolve(null);
            return;
          }

          if (response.errorMessage) {
            logger.error('Camera error:', response.errorMessage);
            reject(new Error(response.errorMessage));
            return;
          }

          const asset = response.assets[0];
          if (asset) {
            this.lastImageUri = asset.uri;
            logger.debug('📷 Photo captured:', asset.uri);
            resolve({
              uri: asset.uri,
              fileName: asset.fileName,
              fileSize: asset.fileSize,
              type: asset.type,
              width: asset.width,
              height: asset.height,
            });
          } else {
            reject(new Error('No image captured'));
          }
        });
      });
    } catch (error) {
      logger.error('Error capturing photo:', error);
      throw error;
    }
  }

  /**
   * Process vehicle image for make, model, color detection
   */
  async processVehicleImage(imageUri) {
    try {
      if (!imageUri) {
        throw new Error('Image URI is required');
      }

      logger.debug('📸 Reading image file for vehicle analysis...');
      
      // Read image as base64
      const imageBase64 = await RNFS.readFile(imageUri, 'base64');
      
      logger.debug('🌐 Calling Supabase Edge Function: analyze-vehicle');
      logger.debug(`Image size: ${imageBase64.length} bytes (base64)`);

      // Call Supabase Edge Function for vehicle analysis
      const { data, error } = await supabase.functions.invoke('analyze-vehicle', {
        body: { imageBase64 }
      });

      if (error) {
        logger.error('❌ Supabase Edge Function error:', error);
        throw new Error(JSON.stringify(error));
      }

      logger.debug('✅ Vehicle analysis complete:', data);
      
      // Handle response structure
      return {
        make: data?.make || 'Unknown',
        model: data?.model || 'Unknown',
        color: data?.color || 'Unknown',
        year: data?.year || null,
        confidence: data?.confidence || { make: 0, model: 0, color: 0 },
        success: data?.success,
      };
    } catch (error) {
      logger.error('❌ Error processing vehicle image:', error);
      logger.error('Error details:', {
        message: error.message,
        stack: error.stack,
      });

      // Fallback: basic analysis without cloud function
      return {
        make: 'Unknown',
        model: 'Unknown',
        color: 'Unknown',
        year: null,
        confidence: { make: 0, model: 0, color: 0 },
        error: error.message,
        fallback: true,
      };
    }
  }

  /**
   * Detect license plate from image
   */
  async detectLicensePlate(imageUri) {
    try {
      if (!imageUri) {
        throw new Error('Image URI is required');
      }

      logger.debug('📸 Reading image file for license plate detection...');

      // Read image as base64
      const imageBase64 = await RNFS.readFile(imageUri, 'base64');

      logger.debug('🌐 Calling Supabase Edge Function: detect-license-plate');
      logger.debug(`Image size: ${imageBase64.length} bytes (base64)`);

      // Call Supabase Edge Function for license plate detection
      const { data, error } = await supabase.functions.invoke('detect-license-plate', {
        body: { imageBase64 }
      });

      if (error) {
        logger.error('❌ Supabase Edge Function error:', error);
        logger.warn('⚠️ Falling back to ML Kit for license plate detection...');
        
        // Automatic fallback to ML Kit
        return await this.detectLicensePlateWithMLKit(imageUri);
      }

      logger.debug('✅ License plate detection complete:', data);
      return {
        licensePlate: data?.licensePlate || null,
        confidence: data?.confidence || 0,
        state: data?.state || null,
        country: data?.country || null,
        method: 'supabase-openai',
        success: data?.success,
      };
    } catch (error) {
      logger.error('❌ Error detecting license plate:', error);
      logger.error('Error details:', {
        message: error.message,
        stack: error.stack,
      });

      // Fallback to ML Kit for offline detection
      logger.warn('⚠️ Falling back to ML Kit for license plate detection...');
      try {
        return await this.detectLicensePlateWithMLKit(imageUri);
      } catch (mlkitError) {
        logger.error('❌ ML Kit fallback also failed:', mlkitError);
        return {
          licensePlate: null,
          confidence: 0,
          error: error.message,
          fallback: true,
          method: 'failed',
        };
      }
    }
  }

  /**
   * Detect license plate using ML Kit OCR (offline fallback)
   * This runs on-device and doesn't require internet connection
   */
  async detectLicensePlateWithMLKit(imageUri) {
    try {
      if (!imageUri) {
        throw new Error('Image URI is required');
      }

      logger.debug('🔍 Running ML Kit OCR for license plate...');

      // Run ML Kit text recognition
      const result = await TextRecognition.recognize(imageUri);

      if (!result || !result.text) {
        logger.warn('ML Kit: No text detected in image');
        return {
          licensePlate: null,
          confidence: 0,
          method: 'mlkit',
          fallback: true,
        };
      }

      logger.debug('📝 ML Kit raw text:', result.text);

      // Extract license plate from detected text
      // License plates are typically 5-8 alphanumeric characters
      const licensePlatePattern = /\b[A-Z0-9]{5,8}\b/gi;
      const matches = result.text.match(licensePlatePattern);

      if (matches && matches.length > 0) {
        // Take the first match (usually the most prominent text)
        const detectedPlate = matches[0].toUpperCase();
        logger.debug('✅ ML Kit detected license plate:', detectedPlate);

        return {
          licensePlate: detectedPlate,
          confidence: 0.7, // ML Kit doesn't provide confidence, use fixed value
          method: 'mlkit',
          allMatches: matches, // Include all potential matches
        };
      }

      logger.warn('ML Kit: Text detected but no license plate pattern found');
      return {
        licensePlate: null,
        confidence: 0,
        method: 'mlkit',
        rawText: result.text, // Include raw text for debugging
        fallback: true,
      };
    } catch (error) {
      logger.error('Error in ML Kit license plate detection:', error);
      return {
        licensePlate: null,
        confidence: 0,
        method: 'mlkit',
        error: error.message,
        fallback: true,
      };
    }
  }

  /**
   * Scan QR code from camera feed
   */
  async scanQRCode() {
    try {
      await this.initialize();

      // This would integrate with a QR scanner component
      // For now, return a placeholder implementation
      logger.debug('📱 QR Code scanning initiated');

      return new Promise(resolve => {
        // In real implementation, this would open QR scanner
        // and resolve with scanned data
        setTimeout(() => {
          resolve({
            type: 'QR_CODE',
            data: null,
            message:
              'QR Scanner not fully implemented - use camera to capture and process manually',
          });
        }, 1000);
      });
    } catch (error) {
      logger.error('Error scanning QR code:', error);
      throw error;
    }
  }

  /**
   * Upload image to Firebase Storage
   */
  async uploadImage(imageUri, folder = 'photos') {
    try {
      const timestamp = Date.now();
      const fileName = `${folder}/${timestamp}.jpg`;
      const reference = storage().ref(fileName);

      // Upload the file
      await reference.putFile(imageUri);

      // Get download URL
      const downloadUrl = await reference.getDownloadURL();

      logger.debug('📤 Image uploaded:', downloadUrl);
      return downloadUrl;
    } catch (error) {
      logger.error('Error uploading image:', error);
      throw error;
    }
  }

  /**
   * Compress image before upload
   */
  async compressImage(imageUri, quality = 0.7, maxWidth = 1200) {
    try {
      // This would use a compression library like react-native-image-resizer
      // For now, return original URI
      logger.debug('🗜️ Image compression (placeholder)');
      return imageUri;
    } catch (error) {
      logger.error('Error compressing image:', error);
      return imageUri; // Return original if compression fails
    }
  }

  /**
   * Analyze vehicle image (simple version for SmartTicketCreateModal)
   * Returns flat object with make, model, color, licensePlate
   */
  async analyzeVehicle(imageUri) {
    try {
      logger.debug('🚗 Starting complete vehicle analysis...');
      const completeAnalysis = await this.analyzeVehicleComplete(imageUri);
      
      logger.debug('📊 Complete analysis result:', {
        vehicleDetected: completeAnalysis.vehicle?.make !== 'Unknown',
        plateDetected: !!completeAnalysis.licensePlate?.licensePlate,
        method: completeAnalysis.licensePlate?.method,
        success: completeAnalysis.success,
      });
      
      // Flatten the response for easier use
      return {
        success: completeAnalysis.success,
        make: completeAnalysis.vehicle?.make || 'Unknown',
        model: completeAnalysis.vehicle?.model || 'Unknown',
        color: completeAnalysis.vehicle?.color || 'Unknown',
        licensePlate: completeAnalysis.licensePlate?.licensePlate || null,
        confidence: completeAnalysis.licensePlate?.confidence || 0,
        imageUri: completeAnalysis.imageUri,
        timestamp: completeAnalysis.timestamp,
        error: completeAnalysis.error || null,
        method: completeAnalysis.licensePlate?.method || 'unknown',
        vehicleConfidence: completeAnalysis.vehicle?.confidence,
      };
    } catch (error) {
      logger.error('❌ Error analyzing vehicle:', error);
      return {
        success: false,
        make: 'Unknown',
        model: 'Unknown',
        color: 'Unknown',
        licensePlate: null,
        confidence: 0,
        imageUri,
        timestamp: new Date().toISOString(),
        error: error.message,
        method: 'failed',
      };
    }
  }

  /**
   * Analyze image for multiple purposes (vehicle + license plate)
   */
  async analyzeVehicleComplete(imageUri) {
    try {
      const [vehicleData, licensePlateData] = await Promise.all([
        this.processVehicleImage(imageUri),
        this.detectLicensePlate(imageUri),
      ]);

      const analysis = {
        vehicle: vehicleData,
        licensePlate: licensePlateData,
        imageUri,
        timestamp: new Date().toISOString(),
        success: true,
      };

      logger.debug('📊 Complete vehicle analysis:', analysis);
      return analysis;
    } catch (error) {
      logger.error('Error in complete vehicle analysis:', error);
      return {
        vehicle: {make: 'Unknown', model: 'Unknown', color: 'Unknown'},
        licensePlate: {licensePlate: null, confidence: 0},
        imageUri,
        timestamp: new Date().toISOString(),
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Capture and analyze vehicle in one step
   */
  async captureAndAnalyzeVehicle() {
    try {
      const photo = await this.captureVehiclePhoto();
      if (!photo) {
        return null;
      }

      const analysis = await this.analyzeVehicleComplete(photo.uri);

      return {
        photo,
        analysis,
        success: true,
      };
    } catch (error) {
      logger.error('Error in capture and analyze:', error);
      throw error;
    }
  }

  /**
   * Get camera status
   */
  getStatus() {
    return {
      isInitialized: this.isInitialized,
      lastImageUri: this.lastImageUri,
      hasPermissions: this.isInitialized,
    };
  }

  /**
   * Cleanup resources
   */
  cleanup() {
    this.cameraRef = null;
    this.lastImageUri = null;
    this.isInitialized = false;
  }
}

// Export singleton instance
export default new CameraVisionService();
