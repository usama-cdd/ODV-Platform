/**
 * Context-Aware Voice Processor
 * Smart field population based on screen context and voice input
 *
 * Examples:
 * - Screen: Ticket Creation + Voice: "555-1234" → Auto-fill phone number
 * - Screen: Ticket Creation + Voice: "Black Mercedes S430" → Auto-fill vehicle
 * - Screen: Ticket Creation + Voice: "ABC123" → Auto-fill license plate
 */

import logger from '../../utils/logger/LoggerService';

class ContextAwareVoiceProcessor {
  constructor() {
    this.currentContext = null;
    this.fieldCallbacks = new Map();
  }

  /**
   * Set the current screen context
   */
  setContext(screenName, callbacks = {}) {
    this.currentContext = screenName;
    this.fieldCallbacks = new Map(Object.entries(callbacks));

    logger.debug('🎯 Voice context set:', {
      screen: screenName,
      availableCallbacks: Array.from(this.fieldCallbacks.keys()),
    });
  }

  /**
   * Clear context when leaving screen
   */
  clearContext() {
    this.currentContext = null;
    this.fieldCallbacks.clear();
    logger.debug('🎯 Voice context cleared');
  }

  /**
   * Process transcription with context awareness
   */
  processTranscription(transcription) {
    if (!this.currentContext) {
      logger.debug('⚠️ No context set, skipping smart population');
      return {processed: false};
    }

    logger.debug('🧠 Processing with context:', {
      context: this.currentContext,
      transcription,
    });

    // Process based on current context
    switch (this.currentContext) {
      case 'ticket_creation':
        return this.processTicketCreationInput(transcription);

      case 'ticket_detail':
        return this.processTicketDetailInput(transcription);

      default:
        return {processed: false};
    }
  }

  /**
   * Process voice input for ticket creation screen
   */
  processTicketCreationInput(text) {
    const normalized = text.toLowerCase().trim();

    // 1. PHONE NUMBER DETECTION
    // Patterns: "555-1234", "5551234", "555 123 4567"
    const phonePatterns = [
      /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/, // 555-123-4567 or variations
      /\b\d{10}\b/, // 5551234567
      /\b\d{3}[-.\s]?\d{4}\b/, // 555-1234
    ];

    for (const pattern of phonePatterns) {
      const match = text.match(pattern);
      if (match) {
        const phone = match[0].replace(/[-.\s]/g, ''); // Clean phone number
        logger.debug('📱 Phone detected:', phone);
        this.populateField('phone', phone);
        return {
          processed: true,
          field: 'phone',
          value: phone,
          confidence: 0.95,
        };
      }
    }

    // 2. LICENSE PLATE DETECTION
    // Patterns: "ABC 123", "ABC123", "license plate ABC123"
    const plateKeywords = ['license plate', 'plate', 'tag'];
    const hasPlateKeyword = plateKeywords.some(kw => normalized.includes(kw));

    if (hasPlateKeyword) {
      // Extract alphanumeric sequence after keyword
      const plateMatch = text.match(/(?:license plate|plate|tag)\s+([A-Z0-9\s-]+)/i);
      if (plateMatch) {
        const plate = plateMatch[1].replace(/\s/g, '').toUpperCase();
        logger.debug('🚗 License plate detected:', plate);
        this.populateField('licensePlate', plate);
        return {
          processed: true,
          field: 'licensePlate',
          value: plate,
          confidence: 0.9,
        };
      }
    }

    // Standalone alphanumeric (6-8 chars, mixed letters/numbers) = likely plate
    const standaloneAlphanumeric = /\b([A-Z0-9]{5,8})\b/i;
    const alphaMatch = text.match(standaloneAlphanumeric);
    if (alphaMatch) {
      const candidate = alphaMatch[1].toUpperCase();
      // Check if it has both letters and numbers (typical plate pattern)
      if (/[A-Z]/.test(candidate) && /[0-9]/.test(candidate)) {
        logger.debug('🚗 License plate detected (standalone):', candidate);
        this.populateField('licensePlate', candidate);
        return {
          processed: true,
          field: 'licensePlate',
          value: candidate,
          confidence: 0.85,
        };
      }
    }

    // 3. VEHICLE DETECTION
    // Pattern: "Black Mercedes S430", "Red Toyota Camry", "Silver BMW"
    const vehicleColors = [
      'black',
      'white',
      'silver',
      'gray',
      'grey',
      'red',
      'blue',
      'green',
      'yellow',
      'orange',
      'brown',
      'beige',
      'gold',
      'purple',
      'pink',
    ];

    const vehicleMakes = [
      'toyota',
      'honda',
      'ford',
      'chevrolet',
      'chevy',
      'nissan',
      'bmw',
      'mercedes',
      'audi',
      'lexus',
      'tesla',
      'mazda',
      'subaru',
      'volkswagen',
      'vw',
      'hyundai',
      'kia',
      'jeep',
      'dodge',
      'ram',
      'gmc',
      'cadillac',
      'porsche',
      'jaguar',
      'land rover',
      'range rover',
      'volvo',
      'acura',
      'infiniti',
    ];

    let detectedColor = null;
    let detectedMake = null;
    let detectedModel = null;

    // Detect color (first word often)
    for (const color of vehicleColors) {
      if (normalized.includes(color)) {
        detectedColor = color.charAt(0).toUpperCase() + color.slice(1);
        break;
      }
    }

    // Detect make
    for (const make of vehicleMakes) {
      const regex = new RegExp(`\\b${make}\\b`, 'i');
      if (regex.test(normalized)) {
        detectedMake = make.charAt(0).toUpperCase() + make.slice(1);
        break;
      }
    }

    // Detect model (word after make)
    if (detectedMake) {
      const makeIndex = normalized.indexOf(detectedMake.toLowerCase());
      const afterMake = text.substring(makeIndex + detectedMake.length).trim();
      const modelMatch = afterMake.match(/^([A-Z0-9\s-]+)/i);
      if (modelMatch) {
        detectedModel = modelMatch[1].trim();
      }
    }

    // If we detected vehicle info, populate fields
    if (detectedColor || detectedMake) {
      logger.debug('🚙 Vehicle detected:', {
        color: detectedColor,
        make: detectedMake,
        model: detectedModel,
      });

      if (detectedColor) this.populateField('vehicleColor', detectedColor);
      if (detectedMake) this.populateField('vehicleMake', detectedMake);
      if (detectedModel) this.populateField('vehicleModel', detectedModel);

      return {
        processed: true,
        field: 'vehicle',
        value: {
          color: detectedColor,
          make: detectedMake,
          model: detectedModel,
        },
        confidence: 0.8,
      };
    }

    // 4. PARKING LOCATION DETECTION
    // Patterns: "spot 5", "space A12", "row 3", "level 2"
    const locationKeywords = ['spot', 'space', 'row', 'level', 'zone', 'area'];
    for (const keyword of locationKeywords) {
      if (normalized.includes(keyword)) {
        const locationMatch = text.match(new RegExp(`${keyword}\\s+([A-Z0-9]+)`, 'i'));
        if (locationMatch) {
          const location = `${keyword.charAt(0).toUpperCase() + keyword.slice(1)} ${locationMatch[1]}`;
          logger.debug('📍 Parking location detected:', location);
          this.populateField('parkingLocation', location);
          return {
            processed: true,
            field: 'parkingLocation',
            value: location,
            confidence: 0.85,
          };
        }
      }
    }

    // 5. CUSTOMER NAME DETECTION
    // Pattern: "customer name John Smith", "name is Jane Doe"
    const nameKeywords = ['customer name', 'name is', 'name'];
    for (const keyword of nameKeywords) {
      if (normalized.includes(keyword)) {
        const nameMatch = text.match(new RegExp(`${keyword}\\s+([A-Z][a-z]+\\s+[A-Z][a-z]+)`, 'i'));
        if (nameMatch) {
          const name = nameMatch[1];
          logger.debug('👤 Customer name detected:', name);
          this.populateField('customerName', name);
          return {
            processed: true,
            field: 'customerName',
            value: name,
            confidence: 0.75,
          };
        }
      }
    }

    logger.debug('❓ No pattern matched for input:', text);
    return {processed: false};
  }

  /**
   * Process voice input for ticket detail screen
   */
  processTicketDetailInput(text) {
    const normalized = text.toLowerCase().trim();

    // Action keywords for ticket operations
    if (normalized.includes('park') || normalized.includes('parked')) {
      this.executeAction('markParked');
      return {processed: true, action: 'markParked'};
    }

    if (normalized.includes('pull') || normalized.includes('retrieve')) {
      this.executeAction('markRetrieving');
      return {processed: true, action: 'markRetrieving'};
    }

    if (normalized.includes('ready') || normalized.includes('delivered')) {
      this.executeAction('markReady');
      return {processed: true, action: 'markReady'};
    }

    return {processed: false};
  }

  /**
   * Populate a specific field via callback
   */
  populateField(fieldName, value) {
    const callback = this.fieldCallbacks.get(fieldName);
    if (callback && typeof callback === 'function') {
      logger.debug(`✅ Populating field: ${fieldName} = ${value}`);
      callback(value);
    } else {
      logger.warn(`⚠️ No callback registered for field: ${fieldName}`);
    }
  }

  /**
   * Execute an action via callback
   */
  executeAction(actionName) {
    const callback = this.fieldCallbacks.get(actionName);
    if (callback && typeof callback === 'function') {
      logger.debug(`🎬 Executing action: ${actionName}`);
      callback();
    } else {
      logger.warn(`⚠️ No callback registered for action: ${actionName}`);
    }
  }

  /**
   * Get help text for current context
   */
  getContextHelp() {
    switch (this.currentContext) {
      case 'ticket_creation':
        return {
          title: 'Ticket Creation Voice Commands',
          examples: [
            'Say phone number: "555-1234"',
            'Say vehicle: "Black Mercedes S430"',
            'Say license plate: "ABC 123"',
            'Say parking spot: "Spot A12"',
            'Say customer name: "John Smith"',
          ],
        };

      case 'ticket_detail':
        return {
          title: 'Ticket Actions',
          examples: [
            'Say "park" to mark as parked',
            'Say "pull" to start retrieving',
            'Say "ready" to mark as ready',
          ],
        };

      default:
        return null;
    }
  }
}

export default new ContextAwareVoiceProcessor();
