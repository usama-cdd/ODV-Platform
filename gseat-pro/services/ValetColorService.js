/**
 * ValetColorService - Assigns and retrieves colors for valets
 * Each valet gets a unique color that highlights tickets they're retrieving
 */

// Cool colors for valet identification - NO RED!
const VALET_COLORS = [
  '#4ECDC4', // Teal
  '#45B7D1', // Sky Blue
  '#3B82F6', // Electric Blue
  '#14B8A6', // Cyan
  '#06B6D4', // Light Cyan
  '#8B5CF6', // Purple
  '#6366F1', // Indigo
  '#7C3AED', // Violet
  '#D946EF', // Fuchsia
  '#EC4899', // Pink
  '#10B981', // Emerald
  '#22C55E', // Green
  '#84CC16', // Lime
  '#0EA5E9', // Sky
  '#F59E0B', // Amber/Gold
];

// In-memory storage for valet colors
// TODO: Move to AsyncStorage for persistence across app restarts
const valetColorMap = new Map();
let colorIndex = 0;

class ValetColorService {
  /**
   * Get or assign a color to a valet
   * @param {string} valetId - Valet ID or name
   * @returns {string} - Hex color code
   */
  static getValetColor(valetId) {
    if (!valetId) return null;

    // Normalize ID (remove [MERGED...] suffixes, trim whitespace)
    const normalizedId = valetId.split('[')[0].trim().toLowerCase();

    // Return existing color if already assigned
    if (valetColorMap.has(normalizedId)) {
      return valetColorMap.get(normalizedId);
    }

    // Assign new color
    const color = VALET_COLORS[colorIndex % VALET_COLORS.length];
    valetColorMap.set(normalizedId, color);
    colorIndex++;

    return color;
  }

  /**
   * Clear all valet color assignments
   * Useful for shift changes or testing
   */
  static clearColors() {
    valetColorMap.clear();
    colorIndex = 0;
  }

  /**
   * Get all current valet-color assignments
   * @returns {Object} - Map of valet IDs to colors
   */
  static getAllAssignments() {
    return Object.fromEntries(valetColorMap);
  }

  /**
   * Manually assign a specific color to a valet
   * @param {string} valetId - Valet ID or name
   * @param {string} color - Hex color code
   */
  static assignColor(valetId, color) {
    if (!valetId) return;
    const normalizedId = valetId.split('[')[0].trim().toLowerCase();
    valetColorMap.set(normalizedId, color);
  }
}

export default ValetColorService;
