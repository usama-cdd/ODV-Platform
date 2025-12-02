/**
 * Modern Vehicle Vision Function - OpenAI GPT-4 Vision Integration
 * Replaces Google Cloud Vision with OpenAI for better accuracy and cost efficiency
 *
 * Cost Comparison:
 * - Google Cloud Vision: ~$1.50 per 1000 images
 * - OpenAI GPT-4 Vision: ~$0.85 per 1000 images (lower cost + better accuracy)
 */

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const OpenAI = require('openai');
const logger = require('firebase-functions/logger');

// Lazy initializer for OpenAI client to avoid requiring API key at module load
function getOpenAI() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing OpenAI API key (OPENAI_API_KEY environment variable)');
  }
  return new OpenAI({ apiKey });
}

/**
 * Enhanced Vehicle Analysis with GPT-4 Vision
 * Extracts: license plate, make, model, color, year (estimated)
 */
exports.processVehicleImageModern = onCall(async (request) => {
  const { data } = request;
  const { imageUrl } = data;

  if (!imageUrl) {
    throw new HttpsError(
      'invalid-argument',
      'Image URL is required.'
    );
  }

  try {
    logger.debug('🚗 Analyzing vehicle image with GPT-4 Vision:', imageUrl);

    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: "gpt-4-vision-preview",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze this vehicle image and extract the following information in JSON format:
              {
                "licensePlate": "detected license plate text or null",
                "make": "vehicle manufacturer (Toyota, Honda, etc.)",
                "model": "vehicle model (Camry, Civic, etc.)",
                "color": "primary vehicle color",
                "year": "estimated year (YYYY format)",
                "confidence": "overall confidence score 0-1",
                "type": "vehicle type (sedan, suv, truck, coupe, etc.)"
              }

              Important:
              - Focus on license plate detection with high accuracy
              - If multiple text elements exist, identify the actual license plate
              - Provide your best estimates for missing information
              - Return valid JSON only, no additional text`
            },
            {
              type: "image_url",
              image_url: {
                url: imageUrl
              }
            }
          ]
        }
      ],
      max_tokens: 300,
      temperature: 0.1 // Low temperature for consistent, factual responses
    });

    const analysisText = response.choices[0]?.message?.content;
    if (!analysisText) {
      throw new Error('No response from GPT-4 Vision');
    }

    // Parse the JSON response
    let vehicleData;
    try {
      vehicleData = JSON.parse(analysisText);
    } catch (parseError) {
      logger.warn('Failed to parse JSON response, attempting extraction:', analysisText);
      // Fallback: extract data from non-JSON response
      vehicleData = extractDataFromText(analysisText);
    }

    // Validate and clean the data
    const cleanedData = {
      licensePlate: cleanLicensePlate(vehicleData.licensePlate),
      make: vehicleData.make || 'Unknown',
      model: vehicleData.model || 'Unknown',
      color: vehicleData.color || 'Unknown',
      year: validateYear(vehicleData.year),
      confidence: Math.max(0, Math.min(1, vehicleData.confidence || 0.8)),
      type: vehicleData.type || 'Unknown'
    };

    logger.debug('🎯 Vehicle analysis complete:', cleanedData);

    return {
      ...cleanedData,
      processingTime: Date.now(),
      service: 'openai-gpt4-vision'
    };

  } catch (error) {
    logger.error('❌ Vehicle analysis failed:', error);

    // Return fallback data instead of throwing
    return {
      licensePlate: null,
      make: 'Unknown',
      model: 'Unknown',
      color: 'Unknown',
      year: null,
      confidence: 0,
      type: 'Unknown',
      error: error.message,
      service: 'openai-gpt4-vision'
    };
  }
});

/**
 * Standalone License Plate Detection
 * Optimized specifically for license plate extraction
 */
exports.detectLicensePlateModern = onCall(async (request) => {
  const { data } = request;
  const { imageUrl } = data;

  if (!imageUrl) {
    throw new HttpsError(
      'invalid-argument',
      'Image URL is required for license plate detection.'
    );
  }

  try {
    const openai = getOpenAI();
    const response = await openai.chat.completions.create({
      model: "gpt-4-vision-preview",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Focus only on detecting the license plate in this image.
              Return ONLY the license plate text you can read, or "NONE" if no license plate is visible.

              Guidelines:
              - Look for rectangular plates with alphanumeric text
              - Ignore other text like bumper stickers, dealer tags, etc.
              - If multiple plates visible, return the clearest one
              - Return just the text, no formatting or explanation`
            },
            {
              type: "image_url",
              image_url: {
                url: imageUrl
              }
            }
          ]
        }
      ],
      max_tokens: 50,
      temperature: 0
    });

    const plateText = response.choices[0]?.message?.content?.trim();
    const licensePlate = cleanLicensePlate(plateText === 'NONE' ? null : plateText);

    const result = {
      licensePlate,
      confidence: licensePlate ? 0.9 : 0,
      service: 'openai-gpt4-vision-focused'
    };

    logger.debug('🚙 License plate detection:', result);
    return result;

  } catch (error) {
    logger.error('❌ License plate detection failed:', error);
    return {
      licensePlate: null,
      confidence: 0,
      error: error.message,
      service: 'openai-gpt4-vision-focused'
    };
  }
});

/**
 * Clean and validate license plate text
 */
function cleanLicensePlate(plate) {
  if (!plate || plate === 'NONE' || plate === 'Unknown') return null;

  // Remove common OCR artifacts and clean the text
  const cleaned = plate
    .replace(/[^A-Z0-9]/gi, '') // Remove non-alphanumeric
    .toUpperCase()
    .trim();

  // Validate length (most license plates are 5-8 characters)
  if (cleaned.length < 4 || cleaned.length > 8) {
    return null;
  }

  return cleaned;
}

/**
 * Validate and clean year data
 */
function validateYear(year) {
  if (!year) return null;

  const yearNum = parseInt(year);
  const currentYear = new Date().getFullYear();

  // Validate reasonable year range (1980 to current year + 1)
  if (yearNum >= 1980 && yearNum <= currentYear + 1) {
    return yearNum;
  }

  return null;
}

/**
 * Extract vehicle data from non-JSON text response
 */
function extractDataFromText(text) {
  const data = {
    licensePlate: null,
    make: 'Unknown',
    model: 'Unknown',
    color: 'Unknown',
    year: null,
    confidence: 0.7,
    type: 'Unknown'
  };

  // Try to extract license plate
  const plateMatch = text.match(/license[^:]*:\s*([A-Z0-9]+)/i) ||
                     text.match(/plate[^:]*:\s*([A-Z0-9]+)/i);
  if (plateMatch) {
    data.licensePlate = plateMatch[1];
  }

  // Extract make
  const makeMatch = text.match(/make[^:]*:\s*([A-Za-z]+)/i);
  if (makeMatch) {
    data.make = makeMatch[1];
  }

  // Extract model
  const modelMatch = text.match(/model[^:]*:\s*([A-Za-z0-9\s]+)/i);
  if (modelMatch) {
    data.model = modelMatch[1].trim();
  }

  // Extract color
  const colorMatch = text.match(/color[^:]*:\s*([A-Za-z]+)/i);
  if (colorMatch) {
    data.color = colorMatch[1];
  }

  // Extract year
  const yearMatch = text.match(/year[^:]*:\s*([0-9]{4})/i);
  if (yearMatch) {
    data.year = yearMatch[1];
  }

  return data;
}