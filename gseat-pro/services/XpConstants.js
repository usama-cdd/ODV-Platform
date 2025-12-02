/**
 * XP Constants - Comprehensive XP value system for ODV Platform
 *
 * Core Principle: ASSIGNMENT = FOUNDATION (300-500 XP bulk)
 * Guest transactions = components within assignment (5-15 XP each)
 * Volume = secondary factor (more guests = more component XP)
 *
 * Structure:
 * - Assignment Foundation: 350 XP (accepted + completed)
 * - Guest Transactions: 5-15 XP each (adds up with volume)
 * - Performance Bonuses: 50-200 XP (quality multipliers)
 *
 * Example 10-guest assignment: 350 + (10×30) + 100 = 750 XP total
 *
 * Last Updated: 2025-10-15
 * Based on: Assignment-centric XP structure with guest transaction components
 */

// ==========================================
// ASSIGNMENT LIFECYCLE (Foundation - Bulk XP)
// ==========================================
export const ASSIGNMENT_XP = {
  // Core assignment foundation (bulk reward)
  assignment_accepted: 100,     // 🎯 FOUNDATION - Accepting assignment (bulk base)
  assignment_started: 50,       // Starting work (check-in)
  assignment_completed: 200,    // 🎯 MAIN BULK - Completing assignment (largest reward)
  assignment_confirmed: 50,     // Client confirmation bonus

  // Quality bonuses (applied to whole assignment)
  perfect_assignment: 100,      // No issues + all 5-star ratings
  early_completion: 50,         // Finished ahead of schedule
  overtime_assignment: 75,      // Working beyond scheduled time
  emergency_assignment: 150,    // Last-minute emergency coverage

  // Volume bonuses (based on assignment size)
  high_volume_assignment: 100,  // 15+ guests in single assignment
  elite_volume_assignment: 200, // 25+ guests in single assignment
};

// ==========================================
// GUEST TRANSACTION COMPONENTS (Within Assignments)
// ==========================================
export const OPERATIONAL_XP = {
  // Core guest transaction cycle (per guest) - ALL 1 XP for equality
  guest_checked_in: 1,          // Guest arrival processing
  vehicle_ready: 1,             // Marking vehicle ready
  vehicle_retrieved: 1,         // Getting vehicle for guest return
  guest_checked_out: 1,         // Guest departure processing (deliver)
  // Total per guest cycle: ~4 XP (simple, equal rewards)

  // Additional guest services (per guest)
  guest_assistance: 15,         // Helping guest with special needs
  vip_guest_service: 20,        // Serving VIP guests
  special_request: 10,          // Fulfilling special requests
  guest_complaint_resolved: 25, // Resolving guest issues

  // Vehicle handling (per vehicle) - ALL 1 XP for equality
  vehicle_parked: 1,            // Basic parking action
  vehicle_moved: 1,             // Moving vehicle to different spot
  vehicle_damage_check: 5,      // Pre/post damage inspection
  luxury_vehicle_handling: 8,   // Handling luxury/exotic vehicles

  // Documentation (per incident) - ALL 1 XP for equality
  ticket_created: 1,            // Creating new ticket (greeting)
  ticket_updated: 1,            // Updating ticket info
  photo_uploaded: 1,            // Adding documentation photos
  damage_reported: 15,          // Reporting vehicle damage
  incident_documented: 20,      // Documenting incidents

  // Equipment & maintenance (per task)
  equipment_documented: 5,      // Equipment condition check
  equipment_photo: 5,           // Equipment photo documentation
  equipment_request: 5,         // Requesting equipment
  equipment_request_approved: 5, // Equipment request approved
  condition_assessment: 5,      // Vehicle condition assessment
  maintenance_alert: 10,        // Reporting maintenance needs
};

// ==========================================
// CUSTOMER EXPERIENCE (Per Guest Performance)
// ==========================================
export const CUSTOMER_XP = {
  // Ratings (per guest rating received)
  rating_received: 5,           // Base for any rating
  rating_per_star: 5,           // 5 XP × star count (1-5)
  perfect_rating_bonus: 10,     // Extra for 5-star
  comment_bonus: 15,            // High rating with written feedback
  // Example: 5-star with comment = 5 + (5×5) + 10 + 15 = 55 XP per guest

  // Tips & recognition (per guest) - Simple 1 XP for tip tracking
  tip_received: 1,              // Any tip amount (tracks valet tip performance)
  cash_tip: 1,                  // Cash tip specifically
  digital_tip: 1,               // Digital tip
  large_tip_bonus: 10,          // Tips over $20
  compliment_received: 20,      // Written compliment from guest
  complaint_resolved: 30,       // Successfully resolving complaint

  // Service excellence (per guest)
  vip_service: 25,              // Serving VIP guests (already in operational)
  special_request_fulfilled: 15, // Fulfilling special requests (already in operational)
  language_assistance: 20,      // Helping non-English speakers
  repeat_guest_recognition: 10, // Recognizing returning guest
  guest_referral: 50,           // Guest refers new customer
};

// ==========================================
// CONSISTENCY & STREAKS (Engagement)
// ==========================================
export const STREAK_XP = {
  // Daily performance
  perfect_day: 25,              // All assignments 4+ stars
  high_volume_day: 20,          // 10+ cars in one day
  elite_volume_day: 50,         // 20+ cars in one day
  punctual_day: 10,             // On time for all shifts
  
  // Weekly streaks
  perfect_week: 100,            // All assignments perfect for week
  attendance_week: 50,          // Perfect attendance for week
  punctuality_week: 30,         // Always on time for week
  high_rating_week: 75,         // Average 4.5+ stars for week
  
  // Monthly achievements
  perfect_month: 500,           // Flawless month performance
  iron_valet_month: 300,        // 30-day work streak
  customer_champion: 200,       // Highest ratings for month
  volume_champion: 150,         // Most assignments for month
  
  // Special streaks
  perfect_week_bonus: 25,       // From XpService.js
  zero_issues_week: 200,        // Week with no claims/issues
};

// ==========================================
// TRAINING & DEVELOPMENT (Growth)
// ==========================================
export const TRAINING_XP = {
  // Learning
  lesson_completed: 25,         // Completing training lesson
  certification_earned: 100,   // Earning new certification
  quiz_passed: 15,              // Passing knowledge quiz
  skill_assessment: 50,         // Completing skill evaluation
  safety_training: 75,          // Safety certification
  
  // Teaching others
  mentoring_session: 40,        // Training another valet
  knowledge_shared: 20,         // Sharing tips/knowledge
  training_feedback: 10,        // Providing training feedback
  onboarding_complete: 100,     // Completing full onboarding
  
  // Specializations
  ev_specialist: 150,           // Electric vehicle certification
  luxury_specialist: 200,      // Luxury vehicle certification
  equipment_expert: 125,        // Equipment expertise certification
};

// ==========================================
// BUSINESS DEVELOPMENT (Value Creation)
// ==========================================
export const BUSINESS_XP = {
  // Client relations
  client_referral: 500,         // Referring new client
  client_retention: 200,        // Keeping difficult client happy
  upsell_success: 100,          // Successfully upselling service
  contract_renewal: 300,        // Helping renew client contract
  
  // Innovation
  process_improvement: 300,     // Suggesting process improvement
  cost_saving_idea: 250,        // Idea that saves money
  efficiency_gain: 150,         // Improving operational efficiency
  technology_adoption: 100,     // Successfully using new tech
  
  // Leadership
  shift_leadership: 75,         // Leading a shift
  crisis_management: 200,       // Handling emergency situation
  team_coordination: 50,        // Coordinating team activities
  conflict_resolution: 100,     // Resolving team conflicts
  
  // Community
  brand_ambassador: 150,        // Representing ODV at events
  social_media_mention: 25,     // Positive social media mention
  referral_program: 75,         // Participating in referrals
};

// ==========================================
// MILESTONE BONUSES (Special Achievements)
// ==========================================
export const MILESTONE_XP = {
  // Assignment milestones
  first_assignment: 50,         // Very first assignment
  assignments_100: 200,         // 100 assignments completed
  assignments_500: 500,         // 500 assignments completed
  assignments_1000: 1000,       // 1000 assignments completed
  
  // Financial milestones
  earnings_1000: 100,           // $1000 earned milestone
  earnings_5000: 500,           // $5000 earned milestone
  earnings_10000: 1000,         // $10000 earned milestone
  
  // Time milestones
  first_month: 100,             // Completing first month
  six_months: 300,              // Six months of service
  one_year: 1000,               // One year anniversary
  
  // Performance milestones
  rating_average_45: 200,       // Maintaining 4.5+ average
  rating_average_48: 500,       // Maintaining 4.8+ average
  zero_complaints_year: 750,    // No complaints for full year
};

// ==========================================
// HELPER FUNCTIONS
// ==========================================

/**
 * Get XP value for any action
 * @param {string} action - Action name (e.g., 'vehicle_ready')
 * @param {Object} context - Additional context for bonuses
 * @returns {number} XP amount
 */
export function getXpForAction(action, context = {}) {
  // Check all XP categories
  const allXpValues = {
    ...ASSIGNMENT_XP,
    ...OPERATIONAL_XP,
    ...CUSTOMER_XP,
    ...STREAK_XP,
    ...TRAINING_XP,
    ...BUSINESS_XP,
    ...MILESTONE_XP
  };
  
  const baseXp = allXpValues[action] || 0;
  
  // Apply any multipliers from context
  let finalXp = baseXp;
  if (context.multiplier) {
    finalXp = Math.round(baseXp * context.multiplier);
  }
  
  return finalXp;
}

/**
 * Calculate rating XP using current system
 * @param {number} rating - Star rating (1-5)
 * @param {boolean} hasComment - Whether rating includes comment
 * @returns {number} Total XP for rating
 */
export function calculateRatingXp(rating, hasComment = false) {
  let xp = CUSTOMER_XP.rating_received;
  
  // Add XP based on rating value
  xp += rating * CUSTOMER_XP.rating_per_star;
  
  // Perfect rating bonus
  if (rating === 5) {
    xp += CUSTOMER_XP.perfect_rating_bonus;
  }
  
  // Comment bonus for high ratings
  if (rating >= 4 && hasComment) {
    xp += CUSTOMER_XP.comment_bonus;
  }
  
  return Math.round(xp);
}

/**
 * Get all available XP actions
 * @returns {Array} List of all XP action names
 */
export function getAllXpActions() {
  return [
    ...Object.keys(ASSIGNMENT_XP),
    ...Object.keys(OPERATIONAL_XP),
    ...Object.keys(CUSTOMER_XP),
    ...Object.keys(STREAK_XP),
    ...Object.keys(TRAINING_XP),
    ...Object.keys(BUSINESS_XP),
    ...Object.keys(MILESTONE_XP)
  ];
}

export default {
  ASSIGNMENT_XP,
  OPERATIONAL_XP,
  CUSTOMER_XP,
  STREAK_XP,
  TRAINING_XP,
  BUSINESS_XP,
  MILESTONE_XP,
  getXpForAction,
  calculateRatingXp,
  getAllXpActions
};
