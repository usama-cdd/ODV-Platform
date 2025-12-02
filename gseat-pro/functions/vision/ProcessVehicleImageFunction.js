// 📂 Save this file into: /valet-pro/functions/vision/ProcessVehicleImageFunction.js

const functions = require('firebase-functions');
const vision = require('@google-cloud/vision');
const logger = functions.logger;

// Create a client for Google Cloud Vision API
const client = new vision.ImageAnnotatorClient();

/**
 * Cloud Function: processVehicleImage
 * Analyzes a vehicle image to extract make, model, and color
 *
 * @param {string} imageUrl - URL to the vehicle image in Firebase Storage
 * @returns {Object} Vehicle details (make, model, color)
 */
exports.processVehicleImage = functions.https.onCall(async (data, context) => {
  const {imageUrl} = data;

  if (!imageUrl) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'Image URL is required.',
    );
  }

  try {
    // Perform image analysis with Vision API
    const [labelDetection] = await client.labelDetection(imageUrl);
    const [imageProperties] = await client.imageProperties(imageUrl);

    // Extract vehicle make and model from labels
    const labels = labelDetection.labelAnnotations || [];
    let make = '';
    let model = '';

    // Common car manufacturers to look for in labels
    const carMakes = [
      'Toyota',
      'Honda',
      'Ford',
      'Chevrolet',
      'BMW',
      'Mercedes',
      'Audi',
      'Nissan',
      'Hyundai',
      'Kia',
      'Lexus',
      'Volkswagen',
      'Subaru',
      'Tesla',
    ];

    // Look for car makes in the labels
    for (const label of labels) {
      const description = label.description;

      // Check if the label matches any car make
      const matchedMake = carMakes.find(make =>
        description.toLowerCase().includes(make.toLowerCase()),
      );

      if (matchedMake && !make) {
        make = matchedMake;
      }

      // Try to extract model information
      if (
        description.includes('sedan') ||
        description.includes('SUV') ||
        description.includes('truck') ||
        description.includes('coupe')
      ) {
        model = description;
      }
    }

    // Extract dominant color
    let color = '';
    if (
      imageProperties.dominantColors &&
      imageProperties.dominantColors.colors &&
      imageProperties.dominantColors.colors.length > 0
    ) {
      // Get the most dominant color
      const dominantColor = imageProperties.dominantColors.colors[0];
      const rgb = dominantColor.color;

      // Map RGB to common car colors
      color = mapRgbToCommonCarColor(rgb.red, rgb.green, rgb.blue);
    }

    logger.debug('Vehicle analysis results:', {make, model, color});
    return {make, model, color};
  } catch (error) {
    logger.error('Error analyzing vehicle image:', error);
    throw new functions.https.HttpsError(
      'internal',
      'Failed to analyze vehicle image.',
    );
  }
});

/**
 * Maps RGB values to common car colors
 * @param {number} r - Red value (0-255)
 * @param {number} g - Green value (0-255)
 * @param {number} b - Blue value (0-255)
 * @returns {string} Common car color name
 */
function mapRgbToCommonCarColor(r, g, b) {
  // Simple color mapping based on RGB values
  if (r > 200 && g > 200 && b > 200) {
    return 'White';
  }
  if (r < 50 && g < 50 && b < 50) {
    return 'Black';
  }
  if (r > 150 && g < 50 && b < 50) {
    return 'Red';
  }
  if (r < 50 && g < 50 && b > 150) {
    return 'Blue';
  }
  if (r < 50 && g > 150 && b < 50) {
    return 'Green';
  }
  if (r > 200 && g > 150 && b < 50) {
    return 'Yellow';
  }
  if (r > 150 && g > 100 && b < 50) {
    return 'Orange';
  }
  if (r > 100 && g > 100 && b > 100) {
    return 'Silver';
  }
  if (r > 50 && g > 30 && b < 30) {
    return 'Brown';
  }
  return 'Unknown';
}

/**
 * Enhanced function to detect license plates using OCR
 */
exports.processLicensePlate = functions.https.onCall(async (data, context) => {
  const {imageUrl} = data;

  if (!imageUrl) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'Image URL is required for license plate detection.',
    );
  }

  try {
    // Perform text detection for license plate
    const [textDetection] = await client.textDetection(imageUrl);
    const annotations = textDetection.textAnnotations || [];

    if (annotations.length === 0) {
      return {
        licensePlate: null,
        confidence: 0,
        message: 'No text detected in image',
      };
    }

    // First annotation is usually the full text
    const fullText = annotations[0].description;

    // Extract potential license plate patterns
    const licensePlatePattern = /[A-Z0-9]{2,8}/gi;
    const matches = fullText.match(licensePlatePattern) || [];

    // Filter for most likely license plate
    let bestMatch = '';
    let confidence = 0;

    for (const match of matches) {
      // License plates typically have 6-8 characters
      if (match.length >= 5 && match.length <= 8) {
        const hasNumbers = /\d/.test(match);
        const hasLetters = /[A-Z]/i.test(match);

        if (hasNumbers && hasLetters) {
          bestMatch = match.toUpperCase();
          confidence = 0.9;
          break;
        } else if (match.length >= 6) {
          bestMatch = match.toUpperCase();
          confidence = 0.7;
        }
      }
    }

    logger.debug('License plate detection results:', {
      fullText,
      matches,
      bestMatch,
      confidence,
    });

    return {
      licensePlate: bestMatch || null,
      confidence,
      fullText,
      allMatches: matches,
    };
  } catch (error) {
    logger.error('Error detecting license plate:', error);
    throw new functions.https.HttpsError(
      'internal',
      'Failed to detect license plate in image.',
    );
  }
});
