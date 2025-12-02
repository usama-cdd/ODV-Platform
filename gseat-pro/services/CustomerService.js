/**
 * CustomerService - Comprehensive customer profile and vehicle management
 *
 * Implements the customer database schema for the digital valet system
 * Supporting B2C customer profiles, vehicle management, preferences, and loyalty
 */

import firestore from './firebase/firestoreAdapter';
import { auth } from './auth/authAdapter';
import storage from './firebase/storageAdapter';
import {FirebaseService} from './FirebaseService';
import logger from '../utils/logger/LoggerService.js';

class CustomerService {
  constructor() {
    // Supabase API doesn't use collection references
    // All operations go through supabaseService methods
    this.customersRef = firestore.collection('customers');
    this.vehiclesRef = firestore.collection('vehicles');
    this.visitsRef = firestore.collection('customer-visits');
    this.communicationsRef = firestore.collection('customer-communications');
  }

  /**
   * Find or create customer by phone number
   */
  async findOrCreateCustomerByPhone(phoneNumber, additionalData = {}) {
    try {
      // Normalize phone number
      const normalizedPhone = this.normalizePhone(phoneNumber);

      // Try to find existing customer
      const snapshot = await this.customersRef
        .where('phone', '==', normalizedPhone)
        .limit(1)
        .get();

      if (!snapshot.empty) {
        const customer = snapshot.docs[0];
        return {
          id: customer.id,
          ...customer.data,
          isNew: false,
        };
      }

      // Create new customer
      const newCustomer = {
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        phone: normalizedPhone,
        phoneVerified: false,
        preferences: {
          notifications: {
            sms: true,
            email: true,
            pushNotifications: true,
          },
          valetPreferences: {
            keyHandling: 'keep_fob',
            parkingLocation: 'any',
          },
          tipPreference: 'percentage',
          defaultTipPercent: 18,
        },
        loyalty: {
          tier: 'bronze',
          points: 0,
          lifetimePoints: 0,
          memberSince: new Date().toISOString(),
        },
        stats: {
          totalVisits: 0,
          totalSpent: 0,
          averageTicketValue: 0,
        },
        tags: ['new_customer'],
        ...additionalData,
      };

      const docRef = await this.customersRef.add(newCustomer);

      return {
        id: docRef.id,
        ...newCustomer,
        isNew: true,
      };
    } catch (error) {
      logger.error('Error finding/creating customer:', error);
      throw error;
    }
  }

  /**
   * Get customer by ID
   */
  async getCustomerById(customerId) {
    try {
      const doc = await this.customersRef.doc(customerId).get();

      if (!doc.exists) {
        return null;
      }

      return {
        id: doc.id,
        ...doc.data,
      };
    } catch (error) {
      logger.error('Error getting customer:', error);
      throw error;
    }
  }

  /**
   * Update customer profile
   */
  async updateCustomer(customerId, updates) {
    try {
      await this.customersRef.doc(customerId).update({
        ...updates,
        updatedAt: new Date().toISOString(),
      });

      return await this.getCustomerById(customerId);
    } catch (error) {
      logger.error('Error updating customer:', error);
      throw error;
    }
  }

  /**
   * Find or create vehicle by license plate
   */
  async findOrCreateVehicle(licensePlate, customerId, vehicleData = {}) {
    try {
      const normalizedPlate = this.normalizeLicensePlate(
        licensePlate,
        vehicleData.state,
      );

      // Try to find existing vehicle
      const snapshot = await this.vehiclesRef
        .where('licensePlate.normalized', '==', normalizedPlate)
        .limit(1)
        .get();

      if (!snapshot.empty) {
        const vehicle = snapshot.docs[0];
        const data = vehicle.data;

        // Update customer association if different
        if (data.customerId !== customerId) {
          await this.vehiclesRef.doc(vehicle.id).update({
            customerId,
            updatedAt: new Date().toISOString(),
          });
        }

        return {
          id: vehicle.id,
          ...data,
          customerId,
          isNew: false,
        };
      }

      // Create new vehicle
      const newVehicle = {
        customerId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        licensePlate: {
          number: licensePlate.toUpperCase(),
          state: vehicleData.state || 'NV',
          normalized: normalizedPlate,
        },
        status: 'active',
        recentVisits: [],
        ...vehicleData,
      };

      const docRef = await this.vehiclesRef.add(newVehicle);

      // Update customer's vehicle count
      await this.incrementCustomerVehicleCount(customerId);

      // Set as default if first vehicle
      const customer = await this.getCustomerById(customerId);
      if (!customer.defaultVehicleId) {
        await this.customersRef.doc(customerId).update({
          defaultVehicleId: docRef.id,
        });
      }

      return {
        id: docRef.id,
        ...newVehicle,
        isNew: true,
      };
    } catch (error) {
      logger.error('Error finding/creating vehicle:', error);
      throw error;
    }
  }

  /**
   * Get all vehicles for a customer
   */
  async getCustomerVehicles(customerId) {
    try {
      const snapshot = await this.vehiclesRef
        .where('customerId', '==', customerId)
        .where('status', '==', 'active')
        .orderBy('updatedAt', 'desc')
        .get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data,
      }));
    } catch (error) {
      logger.error('Error getting customer vehicles:', error);
      throw error;
    }
  }

  /**
   * Record customer visit
   */
  async recordVisit(visitData) {
    try {
      const {
        customerId,
        vehicleId,
        ticketId,
        clientId,
        locationId,
        assignmentId,
        arrivedAt,
        fees,
        services = ['valet_parking'],
      } = visitData;

      // Calculate duration if delivered
      let parkDuration = null;
      let retrievalTime = null;

      if (visitData.deliveredAt && arrivedAt) {
        parkDuration = Math.round((visitData.deliveredAt - arrivedAt) / 60000); // minutes

        if (visitData.requestedAt) {
          retrievalTime = Math.round(
            (visitData.deliveredAt - visitData.requestedAt) / 60000,
          );
        }
      }

      const visit = {
        customerId,
        vehicleId,
        ticketId,
        clientId,
        locationId,
        assignmentId,
        arrivedAt,
        parkedAt: visitData.parkedAt || null,
        requestedAt: visitData.requestedAt || null,
        deliveredAt: visitData.deliveredAt || null,
        parkDuration,
        retrievalTime,
        services,
        products: visitData.products || [],
        fees: fees || {},
        paymentMethod: visitData.paymentMethod || null,
        rating: visitData.rating || null,
        feedback: visitData.feedback || null,
        valetRatings: visitData.valetRatings || {},
        createdAt: new Date().toISOString(),
      };

      const docRef = await this.visitsRef.add(visit);

      // Update customer stats
      if (fees && fees.total) {
        await this.updateCustomerStats(customerId, fees.total);
      }

      // Update vehicle recent visits
      await this.updateVehicleRecentVisits(vehicleId, {
        ticketId,
        location: locationId,
        date: arrivedAt,
        duration: parkDuration,
      });

      // Award loyalty points
      if (fees && fees.total && visitData.deliveredAt) {
        await this.awardLoyaltyPoints(customerId, Math.floor(fees.total));
      }

      return {
        id: docRef.id,
        ...visit,
      };
    } catch (error) {
      logger.error('Error recording visit:', error);
      throw error;
    }
  }

  /**
   * Update customer statistics
   */
  async updateCustomerStats(customerId, visitAmount) {
    try {
      const customer = await this.getCustomerById(customerId);
      const currentStats = customer.stats || {};

      const newTotalVisits = (currentStats.totalVisits || 0) + 1;
      const newTotalSpent = (currentStats.totalSpent || 0) + visitAmount;
      const newAverage = newTotalSpent / newTotalVisits;

      await this.customersRef.doc(customerId).update({
        'stats.totalVisits': firestore.FieldValue.increment(1),
        'stats.totalSpent': firestore.FieldValue.increment(visitAmount),
        'stats.averageTicketValue': newAverage,
        'stats.lastVisit': new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Error updating customer stats:', error);
    }
  }

  /**
   * Award loyalty points
   */
  async awardLoyaltyPoints(customerId, points) {
    try {
      await this.customersRef.doc(customerId).update({
        'loyalty.points': firestore.FieldValue.increment(points),
        'loyalty.lifetimePoints': firestore.FieldValue.increment(points),
      });

      // Check for tier upgrade
      const customer = await this.getCustomerById(customerId);
      const lifetimePoints = customer.loyalty?.lifetimePoints || 0;

      let newTier = 'bronze';
      if (lifetimePoints >= 10000) {
        newTier = 'platinum';
      } else if (lifetimePoints >= 5000) {
        newTier = 'gold';
      } else if (lifetimePoints >= 2000) {
        newTier = 'silver';
      }

      if (newTier !== customer.loyalty?.tier) {
        await this.customersRef.doc(customerId).update({
          'loyalty.tier': newTier,
        });

        // Send tier upgrade notification
        await this.sendTierUpgradeNotification(customerId, newTier);
      }
    } catch (error) {
      logger.error('Error awarding loyalty points:', error);
    }
  }

  /**
   * Update vehicle recent visits
   */
  async updateVehicleRecentVisits(vehicleId, visitInfo) {
    try {
      const vehicle = await this.vehiclesRef.doc(vehicleId).get();
      const recentVisits = vehicle.data?.recentVisits || [];

      // Add new visit to beginning
      recentVisits.unshift(visitInfo);

      // Keep only last 10 visits
      const trimmedVisits = recentVisits.slice(0, 10);

      await this.vehiclesRef.doc(vehicleId).update({
        recentVisits: trimmedVisits,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Error updating vehicle visits:', error);
    }
  }

  /**
   * Get customer visit history
   */
  async getCustomerVisitHistory(customerId, limit = 20) {
    try {
      const snapshot = await this.visitsRef
        .where('customerId', '==', customerId)
        .orderBy('arrivedAt', 'desc')
        .limit(limit)
        .get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data,
      }));
    } catch (error) {
      logger.error('Error getting visit history:', error);
      return [];
    }
  }

  /**
   * Check if customer is VIP
   */
  async isVIP(customerId) {
    try {
      const customer = await this.getCustomerById(customerId);

      return {
        isVIP:
          customer.tags?.includes('vip') ||
          ['gold', 'platinum'].includes(customer.loyalty?.tier),
        tier: customer.loyalty?.tier,
        tags: customer.tags || [],
      };
    } catch (error) {
      logger.error('Error checking VIP status:', error);
      return {isVIP: false};
    }
  }

  /**
   * Get customer preferences
   */
  async getCustomerPreferences(customerId) {
    try {
      const customer = await this.getCustomerById(customerId);
      return customer.preferences || {};
    } catch (error) {
      logger.error('Error getting preferences:', error);
      return {};
    }
  }

  /**
   * Send tier upgrade notification
   */
  async sendTierUpgradeNotification(customerId, newTier) {
    try {
      const customer = await this.getCustomerById(customerId);

      const communication = {
        customerId,
        type: 'sms',
        direction: 'outbound',
        subject: 'Loyalty Tier Upgrade!',
        content: `Congratulations! You've been upgraded to ${newTier.toUpperCase()} tier with exclusive benefits.`,
        template: 'tier_upgrade',
        status: 'pending',
        sentAt: new Date().toISOString(),
      };

      await this.communicationsRef.add(communication);

      // TODO: Trigger actual SMS sending
    } catch (error) {
      logger.error('Error sending tier upgrade notification:', error);
    }
  }

  /**
   * Increment customer vehicle count
   */
  async incrementCustomerVehicleCount(customerId) {
    try {
      await this.customersRef.doc(customerId).update({
        vehicleCount: firestore.FieldValue.increment(1),
      });
    } catch (error) {
      logger.error('Error incrementing vehicle count:', error);
    }
  }

  /**
   * Normalize phone number
   */
  normalizePhone(phone) {
    // Remove all non-numeric characters
    const cleaned = phone.replace(/\D/g, '');

    // Add country code if missing
    if (cleaned.length === 10) {
      return `+1${cleaned}`;
    } else if (cleaned.length === 11 && cleaned.startsWith('1')) {
      return `+${cleaned}`;
    }

    return `+${cleaned}`;
  }

  /**
   * Normalize license plate
   */
  normalizeLicensePlate(plate, state = 'NV') {
    const cleaned = plate.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    return `${cleaned}${state.toUpperCase()}`;
  }
}

// Export singleton instance
export default new CustomerService();
