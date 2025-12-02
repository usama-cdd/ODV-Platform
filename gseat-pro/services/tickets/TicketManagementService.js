/**
 * TICKET MANAGEMENT SERVICE - GSeat Pro Native
 * Core service for digital valet ticket operations
 * Handles QR generation, scanning, vehicle tracking, and payments
 * 
 * Critical for operations - replaces paper tickets
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import QRCode from 'react-native-qrcode-svg';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

const TICKET_STATUS = {
  CREATED: 'created',
  SCANNED_IN: 'scanned_in',
  PARKED: 'parked',
  RETRIEVED: 'retrieved',
  SCANNED_OUT: 'scanned_out',
  COMPLETED: 'completed',
  LOST: 'lost',
  DAMAGED: 'damaged'
};

const DAMAGE_TYPES = {
  SCRATCH: 'scratch',
  DENT: 'dent',
  CRACK: 'crack',
  MISSING_PART: 'missing_part',
  INTERIOR: 'interior',
  OTHER: 'other'
};

class TicketManagementService {
  constructor() {
    this.activeTickets = new Map();
    this.offlineQueue = [];
    this.vehicleCache = new Map();
    
    // Load cached data on init
    this.loadCachedTickets();
    this.loadVehicleHistory();
  }

  /**
   * Create a new valet ticket
   */
  async createTicket(data) {
    try {
      const {
        valetId,
        locationId,
        vehicleInfo,
        customerInfo,
        specialInstructions,
        photos = [],
        assignmentId
      } = data;

      // Generate unique ticket ID
      const ticketId = this.generateTicketId();
      
      // Create ticket object
      const ticket = {
        id: ticketId,
        ticketNumber: this.generateTicketNumber(),
        status: TICKET_STATUS.CREATED,
        valetId,
        locationId,
        assignmentId,
        vehicleInfo: {
          make: vehicleInfo.make,
          model: vehicleInfo.model,
          color: vehicleInfo.color,
          licensePlate: vehicleInfo.licensePlate?.toUpperCase(),
          vin: vehicleInfo.vin,
          year: vehicleInfo.year
        },
        customerInfo: {
          name: customerInfo.name,
          phone: customerInfo.phone,
          email: customerInfo.email,
          isVip: customerInfo.isVip || false,
          preferences: customerInfo.preferences || {}
        },
        specialInstructions,
        checkInTime: new Date().toISOString(),
        checkInPhotos: photos,
        qrCode: await this.generateQRCode(ticketId),
        estimatedDuration: this.estimateWaitTime(locationId),
        parkingLocation: null,
        damages: [],
        timeline: [
          {
            event: 'ticket_created',
            timestamp: new Date().toISOString(),
            valetId,
            notes: 'Ticket created'
          }
        ]
      };

      // Save to database
      const { data: savedTicket, error } = await supabase
        .from('tickets')
        .insert(ticket)
        .select()
        .single();

      if (error) throw error;

      // Cache locally
      this.activeTickets.set(ticketId, savedTicket);
      await this.cacheTicket(savedTicket);

      // Add to vehicle history
      await this.updateVehicleHistory(vehicleInfo.licensePlate, savedTicket);

      // Send SMS to customer
      await this.sendTicketSMS(customerInfo.phone, ticketId, ticketNumber);

      return savedTicket;
    } catch (error) {
      logger.error('Failed to create ticket:', error);
      
      // Queue for offline processing
      if (!navigator.onLine) {
        const offlineTicket = { ...data, id: this.generateTicketId(), offline: true };
        this.queueOfflineTicket(offlineTicket);
        return offlineTicket;
      }
      
      throw error;
    }
  }

  /**
   * Scan ticket for retrieval
   */
  async scanTicket(ticketId, valetId) {
    try {
      // Get ticket from cache or database
      let ticket = this.activeTickets.get(ticketId);
      
      if (!ticket) {
        const { data, error } = await supabase
          .from('tickets')
          .select('*')
          .eq('id', ticketId)
          .single();
        
        if (error) throw error;
        ticket = data;
      }

      if (!ticket) {
        throw new Error('Ticket not found');
      }

      // Update status based on current status
      let newStatus;
      let eventType;
      
      switch (ticket.status) {
        case TICKET_STATUS.CREATED:
        case TICKET_STATUS.SCANNED_IN:
          newStatus = TICKET_STATUS.PARKED;
          eventType = 'vehicle_parked';
          break;
        
        case TICKET_STATUS.PARKED:
          newStatus = TICKET_STATUS.RETRIEVED;
          eventType = 'vehicle_retrieved';
          break;
        
        case TICKET_STATUS.RETRIEVED:
          newStatus = TICKET_STATUS.SCANNED_OUT;
          eventType = 'vehicle_returned';
          break;
        
        default:
          throw new Error(`Invalid ticket status for scanning: ${ticket.status}`);
      }

      // Update ticket
      const updatedTicket = {
        ...ticket,
        status: newStatus,
        lastScannedBy: valetId,
        lastScannedAt: new Date().toISOString()
      };

      // Add timeline event
      updatedTicket.timeline = [
        ...(ticket.timeline || []),
        {
          event: eventType,
          timestamp: new Date().toISOString(),
          valetId,
          notes: `Ticket scanned - ${eventType}`
        }
      ];

      // Save to database
      const { data: saved, error } = await supabase
        .from('tickets')
        .update(updatedTicket)
        .eq('id', ticketId)
        .select()
        .single();

      if (error) throw error;

      // Update cache
      this.activeTickets.set(ticketId, saved);
      await this.cacheTicket(saved);

      // Send customer notification
      if (newStatus === TICKET_STATUS.RETRIEVED) {
        await this.notifyCustomerVehicleReady(ticket.customerInfo.phone);
      }

      return saved;
    } catch (error) {
      logger.error('Failed to scan ticket:', error);
      throw error;
    }
  }

  /**
   * Update parking location
   */
  async updateParkingLocation(ticketId, location, valetId) {
    try {
      const ticket = await this.getTicket(ticketId);
      
      const updatedTicket = {
        ...ticket,
        parkingLocation: {
          zone: location.zone,
          spot: location.spot,
          level: location.level,
          notes: location.notes,
          coordinates: location.coordinates
        },
        status: TICKET_STATUS.PARKED
      };

      // Add timeline event
      updatedTicket.timeline.push({
        event: 'parking_location_set',
        timestamp: new Date().toISOString(),
        valetId,
        notes: `Parked at ${location.zone}-${location.spot}`
      });

      // Save to database
      const { data, error } = await supabase
        .from('tickets')
        .update(updatedTicket)
        .eq('id', ticketId)
        .select()
        .single();

      if (error) throw error;

      // Update cache
      this.activeTickets.set(ticketId, data);
      await this.cacheTicket(data);

      return data;
    } catch (error) {
      logger.error('Failed to update parking location:', error);
      throw error;
    }
  }

  /**
   * Add damage documentation
   */
  async addDamageReport(ticketId, damageData, valetId) {
    try {
      const {
        type,
        location,
        severity,
        description,
        photos = [],
        customerAware
      } = damageData;

      const ticket = await this.getTicket(ticketId);
      
      const damage = {
        id: `damage_${Date.now()}`,
        type,
        location,
        severity, // minor, moderate, severe
        description,
        photos,
        customerAware,
        reportedBy: valetId,
        reportedAt: new Date().toISOString()
      };

      const updatedTicket = {
        ...ticket,
        damages: [...(ticket.damages || []), damage],
        hasDamage: true
      };

      // Add timeline event
      updatedTicket.timeline.push({
        event: 'damage_reported',
        timestamp: new Date().toISOString(),
        valetId,
        notes: `Damage reported: ${type} - ${severity}`,
        metadata: damage
      });

      // Save to database
      const { data, error } = await supabase
        .from('tickets')
        .update(updatedTicket)
        .eq('id', ticketId)
        .select()
        .single();

      if (error) throw error;

      // Update cache
      this.activeTickets.set(ticketId, data);
      await this.cacheTicket(data);

      // Alert management if severe
      if (severity === 'severe') {
        await this.alertManagementOfDamage(ticketId, damage);
      }

      return data;
    } catch (error) {
      logger.error('Failed to add damage report:', error);
      throw error;
    }
  }

  /**
   * Process payment for ticket
   */
  async processPayment(ticketId, paymentData, valetId) {
    try {
      const {
        amount,
        method, // cash, card, app
        tip = 0,
        reference
      } = paymentData;

      const ticket = await this.getTicket(ticketId);
      
      // Calculate duration and fee
      const duration = this.calculateDuration(ticket.checkInTime);
      const parkingFee = this.calculateParkingFee(duration, ticket.locationId);
      
      const payment = {
        id: `payment_${Date.now()}`,
        ticketId,
        amount: amount || parkingFee,
        tip,
        total: (amount || parkingFee) + tip,
        method,
        reference,
        duration,
        processedBy: valetId,
        processedAt: new Date().toISOString()
      };

      // Update ticket
      const updatedTicket = {
        ...ticket,
        payment,
        status: TICKET_STATUS.COMPLETED,
        checkOutTime: new Date().toISOString(),
        totalDuration: duration
      };

      // Add timeline event
      updatedTicket.timeline.push({
        event: 'payment_processed',
        timestamp: new Date().toISOString(),
        valetId,
        notes: `Payment processed: $${payment.total.toFixed(2)} via ${method}`,
        metadata: payment
      });

      // Save to database
      const { data, error } = await supabase
        .from('tickets')
        .update(updatedTicket)
        .eq('id', ticketId)
        .select()
        .single();

      if (error) throw error;

      // Remove from active tickets
      this.activeTickets.delete(ticketId);
      
      // Archive ticket
      await this.archiveTicket(data);

      // Send receipt
      await this.sendReceipt(ticket.customerInfo, payment);

      return data;
    } catch (error) {
      logger.error('Failed to process payment:', error);
      throw error;
    }
  }

  /**
   * Get ticket by ID
   */
  async getTicket(ticketId) {
    // Check cache first
    if (this.activeTickets.has(ticketId)) {
      return this.activeTickets.get(ticketId);
    }

    // Fetch from database
    const { data, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('id', ticketId)
      .single();

    if (error) throw error;

    // Cache it
    this.activeTickets.set(ticketId, data);
    
    return data;
  }

  /**
   * Search tickets
   */
  async searchTickets(query) {
    try {
      // Search by license plate, ticket number, or customer name
      const { data, error } = await supabase
        .from('tickets')
        .select('*')
        .or(`ticketNumber.ilike.%${query}%,vehicleInfo->>licensePlate.ilike.%${query}%,customerInfo->>name.ilike.%${query}%`)
        .order('checkInTime', { ascending: false })
        .limit(20);

      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Failed to search tickets:', error);
      return [];
    }
  }

  /**
   * Get active tickets for valet
   */
  async getActiveTickets(valetId) {
    try {
      const { data, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('valetId', valetId)
        .in('status', [
          TICKET_STATUS.CREATED,
          TICKET_STATUS.SCANNED_IN,
          TICKET_STATUS.PARKED,
          TICKET_STATUS.RETRIEVED
        ])
        .order('checkInTime', { ascending: false });

      if (error) throw error;

      // Update cache
      data.forEach(ticket => {
        this.activeTickets.set(ticket.id, ticket);
      });

      return data;
    } catch (error) {
      logger.error('Failed to get active tickets:', error);
      return [];
    }
  }

  /**
   * Get vehicle history by license plate
   */
  async getVehicleHistory(licensePlate) {
    try {
      const normalizedPlate = licensePlate.toUpperCase().replace(/\s/g, '');
      
      // Check cache first
      if (this.vehicleCache.has(normalizedPlate)) {
        return this.vehicleCache.get(normalizedPlate);
      }

      // Fetch from database
      const { data, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('vehicleInfo->>licensePlate', normalizedPlate)
        .order('checkInTime', { ascending: false })
        .limit(10);

      if (error) throw error;

      // Extract customer preferences and patterns
      const history = {
        licensePlate: normalizedPlate,
        visits: data.length,
        lastVisit: data[0]?.checkInTime,
        vehicleInfo: data[0]?.vehicleInfo,
        customerInfo: data[0]?.customerInfo,
        preferences: this.extractPreferences(data),
        averageDuration: this.calculateAverageDuration(data),
        favoriteLocations: this.extractFavoriteLocations(data),
        totalSpent: this.calculateTotalSpent(data),
        isVip: data[0]?.customerInfo?.isVip || data.length > 10
      };

      // Cache it
      this.vehicleCache.set(normalizedPlate, history);

      return history;
    } catch (error) {
      logger.error('Failed to get vehicle history:', error);
      return null;
    }
  }

  /**
   * Generate QR code for ticket
   */
  async generateQRCode(ticketId) {
    // Generate QR code data
    const qrData = {
      id: ticketId,
      type: 'valet_ticket',
      timestamp: Date.now(),
      url: `https://gseat.pro/ticket/${ticketId}`
    };

    return JSON.stringify(qrData);
  }

  /**
   * Generate unique ticket ID
   */
  generateTicketId() {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 5);
    return `TKT_${timestamp}_${random}`.toUpperCase();
  }

  /**
   * Generate human-readable ticket number
   */
  generateTicketNumber() {
    const date = new Date();
    const dateStr = `${date.getMonth() + 1}${date.getDate()}`;
    const random = Math.floor(Math.random() * 9999).toString().padStart(4, '0');
    return `${dateStr}-${random}`;
  }

  /**
   * Calculate parking duration
   */
  calculateDuration(checkInTime) {
    const checkIn = new Date(checkInTime);
    const now = new Date();
    const durationMs = now - checkIn;
    
    return {
      minutes: Math.floor(durationMs / 60000),
      hours: Math.floor(durationMs / 3600000),
      formatted: this.formatDuration(durationMs)
    };
  }

  /**
   * Format duration for display
   */
  formatDuration(ms) {
    const hours = Math.floor(ms / 3600000);
    const minutes = Math.floor((ms % 3600000) / 60000);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  }

  /**
   * Calculate parking fee
   */
  calculateParkingFee(duration, locationId) {
    // This would fetch rates from location settings
    const hourlyRate = 15; // Default rate
    const minimumCharge = 10;
    
    const hours = Math.ceil(duration.minutes / 60);
    const fee = Math.max(hours * hourlyRate, minimumCharge);
    
    return fee;
  }

  /**
   * Estimate wait time
   */
  estimateWaitTime(locationId) {
    // This would calculate based on current queue
    return {
      minutes: 5,
      formatted: '5 minutes'
    };
  }

  /**
   * Send ticket SMS to customer
   */
  async sendTicketSMS(phone, ticketId, ticketNumber) {
    try {
      // This would integrate with SMS service (Twilio, etc.)
      const message = `Your valet ticket: ${ticketNumber}\nTrack your vehicle: https://gseat.pro/track/${ticketId}`;
      
      logger.info(`SMS sent to ${phone}: ${message}`);
      
      // In production, actually send SMS
      // await smsService.send(phone, message);
    } catch (error) {
      logger.error('Failed to send SMS:', error);
    }
  }

  /**
   * Notify customer vehicle is ready
   */
  async notifyCustomerVehicleReady(phone) {
    try {
      const message = 'Your vehicle is ready for pickup at valet. Thank you!';
      
      logger.info(`Vehicle ready SMS sent to ${phone}`);
      
      // In production, actually send SMS
      // await smsService.send(phone, message);
    } catch (error) {
      logger.error('Failed to send ready notification:', error);
    }
  }

  /**
   * Send payment receipt
   */
  async sendReceipt(customerInfo, payment) {
    try {
      if (customerInfo.email) {
        // Send email receipt
        logger.info(`Receipt sent to ${customerInfo.email}`);
      }
      
      if (customerInfo.phone) {
        // Send SMS receipt
        const message = `Valet receipt: $${payment.total.toFixed(2)}. Thank you for your business!`;
        logger.info(`Receipt SMS sent to ${customerInfo.phone}`);
      }
    } catch (error) {
      logger.error('Failed to send receipt:', error);
    }
  }

  /**
   * Alert management of damage
   */
  async alertManagementOfDamage(ticketId, damage) {
    try {
      // This would send push notification to managers
      logger.warn(`DAMAGE ALERT: Ticket ${ticketId} - ${damage.type} (${damage.severity})`);
      
      // In production, send actual alert
      // await pushService.sendToManagers({
      //   title: 'Vehicle Damage Reported',
      //   body: `Severe ${damage.type} damage on ticket ${ticketId}`,
      //   data: { ticketId, damage }
      // });
    } catch (error) {
      logger.error('Failed to alert management:', error);
    }
  }

  /**
   * Extract customer preferences from history
   */
  extractPreferences(tickets) {
    const preferences = {};
    
    tickets.forEach(ticket => {
      if (ticket.customerInfo?.preferences) {
        Object.assign(preferences, ticket.customerInfo.preferences);
      }
    });
    
    return preferences;
  }

  /**
   * Calculate average parking duration
   */
  calculateAverageDuration(tickets) {
    const completedTickets = tickets.filter(t => t.totalDuration);
    
    if (completedTickets.length === 0) return null;
    
    const totalMinutes = completedTickets.reduce((sum, t) => 
      sum + (t.totalDuration?.minutes || 0), 0
    );
    
    return Math.round(totalMinutes / completedTickets.length);
  }

  /**
   * Extract favorite locations
   */
  extractFavoriteLocations(tickets) {
    const locationCounts = {};
    
    tickets.forEach(ticket => {
      const location = ticket.locationId;
      locationCounts[location] = (locationCounts[location] || 0) + 1;
    });
    
    return Object.entries(locationCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([location]) => location);
  }

  /**
   * Calculate total spent
   */
  calculateTotalSpent(tickets) {
    return tickets.reduce((sum, ticket) => 
      sum + (ticket.payment?.total || 0), 0
    );
  }

  /**
   * Cache ticket locally
   */
  async cacheTicket(ticket) {
    try {
      const key = `@ticket_${ticket.id}`;
      await AsyncStorage.setItem(key, JSON.stringify(ticket));
    } catch (error) {
      logger.error('Failed to cache ticket:', error);
    }
  }

  /**
   * Archive completed ticket
   */
  async archiveTicket(ticket) {
    try {
      const key = `@archived_${ticket.id}`;
      await AsyncStorage.setItem(key, JSON.stringify({
        ...ticket,
        archivedAt: new Date().toISOString()
      }));
      
      // Remove from active cache
      const activeKey = `@ticket_${ticket.id}`;
      await AsyncStorage.removeItem(activeKey);
    } catch (error) {
      logger.error('Failed to archive ticket:', error);
    }
  }

  /**
   * Load cached tickets
   */
  async loadCachedTickets() {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const ticketKeys = keys.filter(k => k.startsWith('@ticket_'));
      
      const tickets = await AsyncStorage.multiGet(ticketKeys);
      
      tickets.forEach(([key, value]) => {
        if (value) {
          const ticket = JSON.parse(value);
          this.activeTickets.set(ticket.id, ticket);
        }
      });
      
      logger.info(`Loaded ${this.activeTickets.size} cached tickets`);
    } catch (error) {
      logger.error('Failed to load cached tickets:', error);
    }
  }

  /**
   * Load vehicle history cache
   */
  async loadVehicleHistory() {
    try {
      const history = await AsyncStorage.getItem('@vehicle_history');
      
      if (history) {
        const data = JSON.parse(history);
        Object.entries(data).forEach(([plate, info]) => {
          this.vehicleCache.set(plate, info);
        });
      }
      
      logger.info(`Loaded ${this.vehicleCache.size} vehicle histories`);
    } catch (error) {
      logger.error('Failed to load vehicle history:', error);
    }
  }

  /**
   * Update vehicle history
   */
  async updateVehicleHistory(licensePlate, ticket) {
    try {
      const normalizedPlate = licensePlate.toUpperCase().replace(/\s/g, '');
      
      // Get existing history
      let history = this.vehicleCache.get(normalizedPlate) || {
        licensePlate: normalizedPlate,
        visits: 0,
        vehicleInfo: ticket.vehicleInfo,
        customerInfo: ticket.customerInfo
      };
      
      // Update history
      history.visits++;
      history.lastVisit = ticket.checkInTime;
      
      // Cache it
      this.vehicleCache.set(normalizedPlate, history);
      
      // Persist all history
      const allHistory = {};
      this.vehicleCache.forEach((value, key) => {
        allHistory[key] = value;
      });
      
      await AsyncStorage.setItem('@vehicle_history', JSON.stringify(allHistory));
    } catch (error) {
      logger.error('Failed to update vehicle history:', error);
    }
  }

  /**
   * Queue offline ticket
   */
  async queueOfflineTicket(ticket) {
    this.offlineQueue.push(ticket);
    await AsyncStorage.setItem('@offline_tickets', JSON.stringify(this.offlineQueue));
    logger.info(`Queued offline ticket: ${ticket.id}`);
  }

  /**
   * Process offline queue
   */
  async processOfflineQueue() {
    if (this.offlineQueue.length === 0) return;
    
    logger.info(`Processing ${this.offlineQueue.length} offline tickets`);
    
    const processed = [];
    const failed = [];
    
    for (const ticket of this.offlineQueue) {
      try {
        delete ticket.offline;
        const { data, error } = await supabase
          .from('tickets')
          .insert(ticket)
          .select()
          .single();
        
        if (error) throw error;
        processed.push(ticket);
      } catch (error) {
        logger.error('Failed to sync offline ticket:', error);
        failed.push(ticket);
      }
    }
    
    this.offlineQueue = failed;
    await AsyncStorage.setItem('@offline_tickets', JSON.stringify(this.offlineQueue));
    
    logger.info(`Processed ${processed.length} tickets, ${failed.length} failed`);
  }

  /**
   * Get statistics for valet
   */
  async getValetStats(valetId, dateRange = 'today') {
    try {
      let startDate, endDate;
      const now = new Date();
      
      switch (dateRange) {
        case 'today':
          startDate = new Date(now.setHours(0, 0, 0, 0)).toISOString();
          endDate = new Date(now.setHours(23, 59, 59, 999)).toISOString();
          break;
        case 'week':
          startDate = new Date(now.setDate(now.getDate() - 7)).toISOString();
          endDate = new Date().toISOString();
          break;
      }

      const { data, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('valetId', valetId)
        .gte('checkInTime', startDate)
        .lte('checkInTime', endDate);

      if (error) throw error;

      const stats = {
        totalTickets: data.length,
        completedTickets: data.filter(t => t.status === TICKET_STATUS.COMPLETED).length,
        activeTickets: data.filter(t => t.status !== TICKET_STATUS.COMPLETED).length,
        totalRevenue: data.reduce((sum, t) => sum + (t.payment?.total || 0), 0),
        totalTips: data.reduce((sum, t) => sum + (t.payment?.tip || 0), 0),
        averageTicketTime: this.calculateAverageDuration(data),
        damageReports: data.filter(t => t.hasDamage).length
      };

      return stats;
    } catch (error) {
      logger.error('Failed to get valet stats:', error);
      return null;
    }
  }
}

// Export singleton instance
export default new TicketManagementService();