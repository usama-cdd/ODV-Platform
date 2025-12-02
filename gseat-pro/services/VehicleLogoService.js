import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

/**
 * VehicleLogoService - Manages vehicle make logos for GSeat Pro
 *
 * Features:
 * - Fetch and cache vehicle logos from database
 * - Normalize vehicle make names for matching
 * - Provide fallback icons when logos unavailable
 * - Support for SVG logos stored in database
 */
class VehicleLogoService {
  constructor() {
    this.logoCache = new Map(); // In-memory cache for performance
    this.initialized = false;
  }

  /**
   * Initialize the service by loading all logos into cache
   */
  async initialize() {
    if (this.initialized) return;

    try {
      logger.debug('🚗 Initializing VehicleLogoService...');

      const { data: makes, error } = await supabase
        .from('vehicle_makes')
        .select('*')
        .eq('is_active', true);

      if (error) throw error;

      // Populate cache
      makes?.forEach(make => {
        this.logoCache.set(make.normalized_name, make);
      });

      this.initialized = true;
      logger.debug(`✅ VehicleLogoService initialized with ${this.logoCache.size} vehicle makes`);
    } catch (error) {
      logger.error('❌ Error initializing VehicleLogoService:', error);
      // Continue with empty cache - will use fallbacks
    }
  }

  /**
   * Normalize vehicle make name for consistent matching
   * @param {string} makeName - Raw vehicle make name
   * @returns {string} Normalized name (lowercase, no spaces/special chars)
   */
  normalizeMakeName(makeName) {
    if (!makeName) return '';

    return makeName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]/g, '') // Remove all non-alphanumeric
      .replace(/\s+/g, ''); // Remove spaces
  }

  /**
   * Get logo for a vehicle make
   * @param {string} makeName - Vehicle make name (e.g., "Toyota", "Honda")
   * @returns {Object} Logo data with URL
   */
  async getLogo(makeName) {
    if (!this.initialized) {
      await this.initialize();
    }

    const normalized = this.normalizeMakeName(makeName);

    // Check cache first
    if (this.logoCache.has(normalized)) {
      const makeData = this.logoCache.get(normalized);
      return {
        found: true,
        makeName: makeData.make_name,
        url: makeData.logo_url || this.getClearbitLogoUrl(makeData.make_name),
      };
    }

    // Not in cache, return Clearbit fallback
    return {
      found: false,
      makeName: makeName || 'Vehicle',
      url: this.getClearbitLogoUrl(makeName || 'car'),
    };
  }

  /**
   * Get Clearbit Logo URL for a vehicle make
   * @param {string} makeName - Vehicle make name
   * @returns {string} Clearbit logo URL
   */
  getClearbitLogoUrl(makeName) {
    // Map make names to their official domains
    const domainMap = {
      'toyota': 'toyota.com',
      'honda': 'honda.com',
      'ford': 'ford.com',
      'chevrolet': 'chevrolet.com',
      'nissan': 'nissan.com',
      'bmw': 'bmw.com',
      'mercedes-benz': 'mercedes-benz.com',
      'mercedesbenz': 'mercedes-benz.com',
      'audi': 'audi.com',
      'volkswagen': 'vw.com',
      'tesla': 'tesla.com',
      'lexus': 'lexus.com',
      'porsche': 'porsche.com',
      'mazda': 'mazda.com',
      'hyundai': 'hyundai.com',
      'kia': 'kia.com',
      'subaru': 'subaru.com',
      'jeep': 'jeep.com',
      'ram': 'ramtrucks.com',
      'dodge': 'dodge.com',
      'gmc': 'gmc.com',
      'cadillac': 'cadillac.com',
      'buick': 'buick.com',
      'lincoln': 'lincoln.com',
      'acura': 'acura.com',
      'infiniti': 'infinitiusa.com',
      'volvo': 'volvo.com',
      'jaguar': 'jaguar.com',
      'landrover': 'landrover.com',
      'land rover': 'landrover.com',
      'genesis': 'genesis.com',
      'mitsubishi': 'mitsubishi.com',
      'chrysler': 'chrysler.com',
    };

    const normalized = this.normalizeMakeName(makeName);
    const domain = domainMap[normalized] || `${normalized}.com`;

    return `https://logo.clearbit.com/${domain}`;
  }

  /**
   * Get fallback SVG icon for vehicles without logos
   * Returns a simple, elegant car icon
   */
  getFallbackSVG(makeName) {
    const initial = (makeName || 'V').charAt(0).toUpperCase();

    // Simple car icon with make initial
    return `<svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="48" height="48" rx="8" fill="#aea36d" opacity="0.15"/>
      <path d="M12 28h2v4h-2zm22 0h2v4h-2zM10 20l2-6h24l2 6v12H10V20zm4-4l-1 3h22l-1-3H14z" fill="#aea36d"/>
      <text x="24" y="30" font-family="Arial, sans-serif" font-size="12" font-weight="bold" text-anchor="middle" fill="#aea36d">${initial}</text>
    </svg>`;
  }

  /**
   * Add a new vehicle make logo to the database
   * @param {string} makeName - Display name (e.g., "Toyota")
   * @param {string} logoSvg - SVG markup
   * @param {string} logoUrl - Optional external URL
   */
  async addLogo(makeName, logoSvg, logoUrl = null) {
    try {
      const normalized = this.normalizeMakeName(makeName);

      const { data, error } = await supabase
        .from('vehicle_makes')
        .upsert({
          make_name: makeName,
          normalized_name: normalized,
          logo_svg: logoSvg,
          logo_url: logoUrl,
          is_active: true,
        }, {
          onConflict: 'normalized_name',
        })
        .select()
        .single();

      if (error) throw error;

      // Update cache
      this.logoCache.set(normalized, data);

      logger.debug(`✅ Added logo for ${makeName}`);
      return { success: true, data };
    } catch (error) {
      logger.error(`❌ Error adding logo for ${makeName}:`, error);
      return { success: false, error };
    }
  }

  /**
   * Batch add multiple vehicle logos
   * @param {Array} logos - Array of {makeName, logoSvg, logoUrl?}
   */
  async addLogos(logos) {
    const results = {
      success: [],
      failed: [],
    };

    for (const logo of logos) {
      const result = await this.addLogo(logo.makeName, logo.logoSvg, logo.logoUrl);
      if (result.success) {
        results.success.push(logo.makeName);
      } else {
        results.failed.push({ makeName: logo.makeName, error: result.error });
      }
    }

    logger.info(`📊 Batch add complete: ${results.success.length} succeeded, ${results.failed.length} failed`);
    return results;
  }

  /**
   * Get logo component for React Native
   * Returns SVG as a base64 data URI for Image component
   */
  getLogoDataUri(makeName) {
    const logo = this.getLogo(makeName);
    const svg = logo.svg || this.getFallbackSVG(makeName);
    const base64 = Buffer.from(svg).toString('base64');
    return `data:image/svg+xml;base64,${base64}`;
  }

  /**
   * Clear the cache and reinitialize
   */
  async refresh() {
    this.logoCache.clear();
    this.initialized = false;
    await this.initialize();
  }
}

// Export singleton instance
export default new VehicleLogoService();
