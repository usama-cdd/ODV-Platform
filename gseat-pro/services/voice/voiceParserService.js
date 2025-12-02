// /services/voice/voiceParserService.js

const intents = [
  {
    intent: 'view_schedule',
    keywords: ['schedule', 'assignment', 'shift'],
  },
  {
    intent: 'view_payout',
    keywords: ['payout', 'earnings', 'tips'],
  },
  {
    intent: 'request_1099',
    keywords: ['1099', 'tax', 'form'],
  },
  {
    intent: 'general_info',
    keywords: ['policy', 'sop', 'rules'],
  },
];

/**
 * Simple voice command parser that matches keywords to intents
 * @param {string} text - The transcribed voice command
 * @returns {Object} - Object containing the matched intent
 */
export const parseVoiceCommand = text => {
  // Convert to lowercase for case-insensitive matching
  const lowerText = text.toLowerCase();

  // Check each intent for matching keywords
  for (const intentObj of intents) {
    for (const keyword of intentObj.keywords) {
      if (lowerText.includes(keyword)) {
        return {
          intent: intentObj.intent,
          confidence: 0.9,
          matchedKeyword: keyword,
        };
      }
    }
  }

  return {
    intent: 'unknown',
    confidence: 0.3,
    matchedKeyword: null,
  };
};
