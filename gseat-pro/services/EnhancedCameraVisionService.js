import {Platform, PermissionsAndroid, Alert} from 'react-native';
import {launchCamera} from 'react-native-image-picker';
import {PERMISSIONS, request, RESULTS} from 'react-native-permissions';
import RNFS from 'react-native-fs';
import {supabase} from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';

// Safe import with fallback - react-native-config may not work in release builds
let Config = {};
try {
  Config = require('react-native-config').default || {};
} catch (error) {
  logger.warn('react-native-config not available, using empty config');
}

/**
 * Enhanced Camera Vision Service
 *
 * Uses Plate Recognizer API for comprehensive vehicle detection:
 * - License plate OCR
 * - Vehicle make & model
 * - Vehicle color
 * - Vehicle type (sedan, SUV, truck, etc.)
 *
 * Fallback to OpenAI Vision API if Plate Recognizer fails
 */
class EnhancedCameraVisionService {
  constructor() {
    this.isInitialized = false;
    this.cameraRef = null;
    this.lastImageUri = null;

    // API configuration - gracefully handle missing env vars
    this.PLATE_RECOGNIZER_API_KEY = Config.PLATE_RECOGNIZER_API_KEY || null;
    this.PLATE_RECOGNIZER_URL = 'https://api.platerecognizer.com/v1/plate-reader/';
    this.OPENAI_API_KEY = Config.OPENAI_API_KEY || null;

    // Log configuration status (without exposing keys)
    logger.debug('📷 CameraVisionService config:', {
      hasPlateRecognizer: !!this.PLATE_RECOGNIZER_API_KEY,
      hasOpenAI: !!this.OPENAI_API_KEY,
    });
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
      logger.debug('📷 Enhanced Camera Vision Service initialized');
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
        const cameraPermission = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Camera Permission',
            message: 'GSeat Pro needs camera access to scan vehicles and create tickets',
            buttonPositive: 'OK',
            buttonNegative: 'Cancel',
          },
        );

        return cameraPermission === PermissionsAndroid.RESULTS.GRANTED;
      } else {
        const cameraResult = await request(PERMISSIONS.IOS.CAMERA);
        const photoResult = await request(PERMISSIONS.IOS.PHOTO_LIBRARY);

        return cameraResult === RESULTS.GRANTED && photoResult === RESULTS.GRANTED;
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
        quality: 0.9, // Higher quality for better AI detection
        maxWidth: 1920,
        maxHeight: 1080,
        includeBase64: true, // Need base64 for API calls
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
              base64: asset.base64,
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
   * Analyze vehicle using Plate Recognizer API
   * Returns: license plate, make, model, color, vehicle type
   */
  async analyzeVehicleWithPlateRecognizer(imageBase64) {
    try {
      if (!this.PLATE_RECOGNIZER_API_KEY) {
        throw new Error('Plate Recognizer API key not configured');
      }

      const formData = new FormData();
      formData.append('upload', `data:image/jpeg;base64,${imageBase64}`);
      formData.append('regions', 'us'); // Can add more regions: 'us,ca,mx'
      formData.append('camera_id', 'gseat-pro-mobile');

      const response = await fetch(this.PLATE_RECOGNIZER_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${this.PLATE_RECOGNIZER_API_KEY}`,
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Plate Recognizer API error: ${response.status}`);
      }

      const data = await response.json();

      logger.debug('🚗 Plate Recognizer response:', data);

      // Extract vehicle information
      const results = data.results?.[0];
      if (!results) {
        return {
          success: false,
          error: 'No vehicle detected in image',
        };
      }

      return {
        success: true,
        licensePlate: results.plate?.toUpperCase() || null,
        confidence: results.score || 0,
        region: results.region?.code || null,
        vehicle: {
          make: results.vehicle?.make?.[0]?.name || null,
          makeConfidence: results.vehicle?.make?.[0]?.score || 0,
          model: results.vehicle?.model?.[0]?.name || null,
          modelConfidence: results.vehicle?.model?.[0]?.score || 0,
          color: results.vehicle?.color?.[0]?.name || null,
          colorConfidence: results.vehicle?.color?.[0]?.score || 0,
          type: results.vehicle?.type || null, // sedan, suv, truck, etc.
          year: results.vehicle?.year?.[0]?.name || null,
        },
        orientation: results.vehicle?.orientation || null,
        box: results.box, // Bounding box coordinates
        rawData: data, // Full API response for debugging
      };
    } catch (error) {
      logger.error('Plate Recognizer API error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Fallback: Analyze vehicle using OpenAI Vision API
   */
  async analyzeVehicleWithOpenAI(imageBase64) {
    try {
      if (!this.OPENAI_API_KEY) {
        throw new Error('OpenAI API key not configured');
      }

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o', // Latest vision model
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `Analyze this vehicle image and return ONLY a JSON object with this exact structure (no markdown, no explanations):
{
  "licensePlate": "plate number or null",
  "make": "vehicle make",
  "model": "vehicle model",
  "color": "primary color",
  "year": "year or null",
  "type": "sedan|suv|truck|van|motorcycle|other"
}`,
                },
                {
                  type: 'image_url',
                  image_url: {
                    url: `data:image/jpeg;base64,${imageBase64}`,
                  },
                },
              ],
            },
          ],
          max_tokens: 300,
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices[0]?.message?.content;

      if (!content) {
        throw new Error('No response from OpenAI');
      }

      // Parse the JSON response
      const vehicleData = JSON.parse(content.trim());

      logger.debug('🤖 OpenAI Vision response:', vehicleData);

      return {
        success: true,
        licensePlate: vehicleData.licensePlate || null,
        confidence: 0.85, // OpenAI doesn't provide confidence scores
        vehicle: {
          make: vehicleData.make || null,
          model: vehicleData.model || null,
          color: vehicleData.color || null,
          type: vehicleData.type || null,
          year: vehicleData.year || null,
        },
        source: 'openai',
      };
    } catch (error) {
      logger.error('OpenAI Vision API error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Main method: Analyze vehicle image with smart fallback
   */
  async analyzeVehicle(imageUri, imageBase64) {
    try {
      logger.info('🔍 Starting vehicle analysis...');

      // Try Plate Recognizer first (most comprehensive)
      const plateRecognizerResult = await this.analyzeVehicleWithPlateRecognizer(imageBase64);

      if (plateRecognizerResult.success) {
        logger.info('✅ Vehicle analyzed with Plate Recognizer');

        // Store results in Supabase for future reference
        await this.storeAnalysisResults({
          source: 'plate_recognizer',
          ...plateRecognizerResult,
        });

        return plateRecognizerResult;
      }

      // Fallback to OpenAI Vision
      logger.info('⚠️ Plate Recognizer failed, trying OpenAI Vision...');
      const openAIResult = await this.analyzeVehicleWithOpenAI(imageBase64);

      if (openAIResult.success) {
        logger.info('✅ Vehicle analyzed with OpenAI Vision');

        await this.storeAnalysisResults({
          source: 'openai',
          ...openAIResult,
        });

        return openAIResult;
      }

      // Both failed - return manual entry mode
      logger.warn('❌ All AI detection failed - manual entry required');
      return {
        success: false,
        error: 'AI detection failed',
        manualEntryRequired: true,
      };
    } catch (error) {
      logger.error('Vehicle analysis error:', error);
      return {
        success: false,
        error: error.message,
        manualEntryRequired: true,
      };
    }
  }

  /**
   * Store analysis results in Supabase for analytics
   */
  async storeAnalysisResults(results) {
    try {
      const {error} = await supabase.from('vehicle_image_analyses').insert({
        source: results.source,
        license_plate: results.licensePlate,
        make: results.vehicle?.make,
        model: results.vehicle?.model,
        color: results.vehicle?.color,
        vehicle_type: results.vehicle?.type,
        year: results.vehicle?.year,
        confidence: results.confidence,
        raw_data: results.rawData || results,
        created_at: new Date().toISOString(),
      });

      if (error) {
        logger.warn('Failed to store analysis results:', error);
      }
    } catch (error) {
      logger.warn('Error storing analysis:', error);
    }
  }

  /**
   * Upload image to Supabase Storage
   */
  async uploadImageToSupabase(imageUri, folder = 'vehicle_photos') {
    try {
      const timestamp = Date.now();
      const fileName = `${folder}/${timestamp}.jpg`;

      // Read file as blob
      const response = await fetch(imageUri);
      const blob = await response.blob();

      // Upload to Supabase Storage
      const {data, error} = await supabase.storage
        .from('tickets')
        .upload(fileName, blob, {
          contentType: 'image/jpeg',
          cacheControl: '3600',
        });

      if (error) {
        throw error;
      }

      // Get public URL
      const {data: urlData} = supabase.storage
        .from('tickets')
        .getPublicUrl(fileName);

      logger.debug('📤 Image uploaded to Supabase:', urlData.publicUrl);
      return urlData.publicUrl;
    } catch (error) {
      logger.error('Error uploading image to Supabase:', error);
      throw error;
    }
  }

  /**
   * Complete flow: Capture + Analyze + Upload
   */
  async captureAndAnalyzeVehicle() {
    try {
      // Capture photo
      const photo = await this.captureVehiclePhoto();
      if (!photo) {
        return null; // User cancelled
      }

      // Upload to Supabase first
      const imageUrl = await this.uploadImageToSupabase(photo.uri);

      // Analyze vehicle
      const analysis = await this.analyzeVehicle(photo.uri, photo.base64);

      return {
        photo: {
          uri: photo.uri,
          url: imageUrl,
          width: photo.width,
          height: photo.height,
        },
        analysis,
        success: true,
      };
    } catch (error) {
      logger.error('Error in capture and analyze:', error);
      throw error;
    }
  }

  /**
   * Analyze vehicle from existing image URI (without capturing new photo)
   * @param {string} imageUri - Path to the vehicle image
   * @returns {Promise<Object>} - Analysis results
   */
  async analyzeVehicleFromUri(imageUri) {
    try {
      logger.info('🤖 Analyzing vehicle from URI:', imageUri);

      // Convert image URI to base64
      const base64 = await RNFS.readFile(imageUri, 'base64');

      // Analyze vehicle using AI
      const analysis = await this.analyzeVehicle(imageUri, base64);

      return {
        analysis,
        success: true,
      };
    } catch (error) {
      logger.error('Error analyzing vehicle from URI:', error);
      return {
        analysis: null,
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Get service status
   */
  getStatus() {
    return {
      isInitialized: this.isInitialized,
      lastImageUri: this.lastImageUri,
      hasPlateRecognizerKey: !!this.PLATE_RECOGNIZER_API_KEY,
      hasOpenAIKey: !!this.OPENAI_API_KEY,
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
export default new EnhancedCameraVisionService();
