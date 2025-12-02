// models/ratingSystem.js
// Comprehensive rating system for valets, KOTs, and service quality

export const VALET_ATTRIBUTES = {
  speed: {
    name: 'Speed',
    description: 'How quickly the valet completed the service',
    icon: 'speedometer-outline',
    weight: 0.2, // 20% of overall rating
  },
  hospitality: {
    name: 'Hospitality',
    description: 'Friendliness and customer service attitude',
    icon: 'heart-outline',
    weight: 0.25, // 25% of overall rating
  },
  professionalism: {
    name: 'Professionalism',
    description: 'Professional appearance and conduct',
    icon: 'business-outline',
    weight: 0.2, // 20% of overall rating
  },
  communication: {
    name: 'Communication',
    description: 'Clear and helpful communication throughout service',
    icon: 'chatbubble-outline',
    weight: 0.15, // 15% of overall rating
  },
  attention_to_detail: {
    name: 'Attention to Detail',
    description: 'Careful handling of vehicle and personal items',
    icon: 'eye-outline',
    weight: 0.2, // 20% of overall rating
  },
};

export const RATING_SOURCES = {
  GUEST: 'guest',
  CLIENT: 'client',
  KOT: 'kot',
  SUPERVISOR: 'supervisor',
  PEER: 'peer',
  SELF: 'self',
};

export const RATING_WEIGHTS = {
  [RATING_SOURCES.GUEST]: 0.4, // 40% - Most important
  [RATING_SOURCES.CLIENT]: 0.3, // 30% - Very important
  [RATING_SOURCES.KOT]: 0.2, // 20% - Professional evaluation
  [RATING_SOURCES.SUPERVISOR]: 0.15, // 15% - Management perspective
  [RATING_SOURCES.PEER]: 0.05, // 5% - Team feedback
  [RATING_SOURCES.SELF]: 0.02, // 2% - Self assessment
};

export const POWERSCORE_FACTORS = {
  ratings: {
    weight: 0.4, // 40% of PowerScore
    description: 'Average rating across all attributes and sources',
  },
  badges: {
    weight: 0.25, // 25% of PowerScore
    description: 'Number and quality of earned badges',
  },
  performance: {
    weight: 0.2, // 20% of PowerScore
    description: 'Speed, efficiency, and service metrics',
  },
  consistency: {
    weight: 0.1, // 10% of PowerScore
    description: 'Consistency in service quality over time',
  },
  growth: {
    weight: 0.05, // 5% of PowerScore
    description: 'Improvement in ratings and performance',
  },
};

export const RATING_LIMITS = {
  GUEST_PER_VALET_PER_MONTH: 1,
  CLIENT_PER_VALET_PER_MONTH: 4, // Weekly ratings allowed
  KOT_PER_VALET_PER_MONTH: 8, // More frequent evaluations
  SUPERVISOR_PER_VALET_PER_MONTH: 4,
  PEER_PER_VALET_PER_MONTH: 2,
  SELF_PER_MONTH: 1,
};

export const RATING_THRESHOLDS = {
  EXCELLENT: 4.5, // 90+ PowerScore
  GOOD: 3.5, // 70+ PowerScore
  AVERAGE: 2.5, // 50+ PowerScore
  NEEDS_IMPROVEMENT: 1.5, // 30+ PowerScore
  POOR: 1.0, // Below 30 PowerScore
};

export const RATING_CATEGORIES = {
  OVERALL: 'overall',
  SERVICE_QUALITY: 'service_quality',
  CUSTOMER_EXPERIENCE: 'customer_experience',
  TEAM_PERFORMANCE: 'team_performance',
  INDIVIDUAL_PERFORMANCE: 'individual_performance',
};

// Convert 1-5 star rating to 1-100 scale
export const convertStarsToScore = stars => {
  if (stars < 1 || stars > 5) {
    return 0;
  }
  return Math.round(stars * 20);
};

// Convert 1-100 score to 1-5 star rating
export const convertScoreToStars = score => {
  if (score < 1 || score > 100) {
    return 0;
  }
  return Math.round(score / 20);
};

// Rating validation rules
export const RATING_VALIDATION = {
  MIN_RATING: 1,
  MAX_RATING: 5,
  REQUIRED_ATTRIBUTES: ['speed', 'hospitality', 'professionalism'],
  OPTIONAL_ATTRIBUTES: ['communication', 'attention_to_detail'],
  MIN_COMMENT_LENGTH: 10,
  MAX_COMMENT_LENGTH: 500,
  COOLDOWN_PERIOD: 30 * 24 * 60 * 60 * 1000, // 30 days in milliseconds
};

// PowerScore calculation helpers
export const calculateWeightedRating = ratings => {
  let totalWeight = 0;
  let weightedSum = 0;

  for (const [source, rating] of Object.entries(ratings)) {
    const weight = RATING_WEIGHTS[source] || 0;
    totalWeight += weight;
    weightedSum += rating * weight;
  }

  return totalWeight > 0 ? weightedSum / totalWeight : 0;
};

export const calculateAttributeScore = attributeRatings => {
  let totalScore = 0;
  let totalWeight = 0;

  for (const [attribute, rating] of Object.entries(attributeRatings)) {
    const weight = VALET_ATTRIBUTES[attribute]?.weight || 0;
    totalWeight += weight;
    totalScore += convertStarsToScore(rating) * weight;
  }

  return totalWeight > 0 ? totalScore / totalWeight : 0;
};

export const calculatePowerScore = valetData => {
  const {
    ratings = {},
    badges = [],
    performance = {},
    consistency = 0,
    growth = 0,
  } = valetData;

  // Calculate rating component
  const ratingScore = calculateWeightedRating(ratings);

  // Calculate badge component
  const badgeScore = Math.min(badges.length * 5, 100); // Cap at 100

  // Calculate performance component
  const performanceScore = performance.averageSpeed || 0;

  // Calculate final PowerScore
  const powerScore =
    ratingScore * POWERSCORE_FACTORS.ratings.weight +
    badgeScore * POWERSCORE_FACTORS.badges.weight +
    performanceScore * POWERSCORE_FACTORS.performance.weight +
    consistency * POWERSCORE_FACTORS.consistency.weight +
    growth * POWERSCORE_FACTORS.growth.weight;

  return Math.round(Math.min(powerScore, 100));
};

// Rating display helpers
export const getRatingColor = rating => {
  if (rating >= RATING_THRESHOLDS.EXCELLENT) {
    return '#27AE60';
  } // Green
  if (rating >= RATING_THRESHOLDS.GOOD) {
    return '#AEA36D';
  } // Vegas Gold
  if (rating >= RATING_THRESHOLDS.AVERAGE) {
    return '#F39C12';
  } // Orange
  if (rating >= RATING_THRESHOLDS.NEEDS_IMPROVEMENT) {
    return '#E67E22';
  } // Dark Orange
  return '#E74C3C'; // Red
};

export const getRatingLabel = rating => {
  if (rating >= RATING_THRESHOLDS.EXCELLENT) {
    return 'Excellent';
  }
  if (rating >= RATING_THRESHOLDS.GOOD) {
    return 'Good';
  }
  if (rating >= RATING_THRESHOLDS.AVERAGE) {
    return 'Average';
  }
  if (rating >= RATING_THRESHOLDS.NEEDS_IMPROVEMENT) {
    return 'Needs Improvement';
  }
  return 'Poor';
};

// Sample rating data structure
export const SAMPLE_RATING = {
  id: 'rating_123',
  ticketId: 'ticket_456',
  valetId: 'valet_789',
  raterId: 'guest_or_client_id',
  raterType: RATING_SOURCES.GUEST,
  raterName: 'John Doe',
  overallRating: 4.5,
  attributes: {
    speed: 4,
    hospitality: 5,
    professionalism: 4,
    communication: 5,
    attention_to_detail: 4,
  },
  comment: 'Excellent service! Very professional and friendly.',
  compliments: ['Great attitude', 'Quick service', 'Careful with my car'],
  improvements: ['Could be even faster'],
  timestamp: new Date(),
  month: '2025-01',
  clientId: 'client_123',
  locationId: 'location_456',
  assignmentId: 'assignment_789',
  isVerified: true,
  isAnonymous: false,
  metadata: {
    serviceType: 'valet',
    duration: 300, // seconds
    weather: 'sunny',
    timeOfDay: 'evening',
    eventType: 'regular',
  },
};

export default {
  VALET_ATTRIBUTES,
  RATING_SOURCES,
  RATING_WEIGHTS,
  POWERSCORE_FACTORS,
  RATING_LIMITS,
  RATING_THRESHOLDS,
  RATING_CATEGORIES,
  RATING_VALIDATION,
  convertStarsToScore,
  convertScoreToStars,
  calculateWeightedRating,
  calculateAttributeScore,
  calculatePowerScore,
  getRatingColor,
  getRatingLabel,
  SAMPLE_RATING,
};
