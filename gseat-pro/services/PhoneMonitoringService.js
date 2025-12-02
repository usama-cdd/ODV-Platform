/**
 * Phone (GSeat Line) Monitoring Service (Supabase-backed)
 * Provides lightweight telemetry by observing Supabase changes and polling metrics.
 */

import {supabase} from '../utils/supabase.js';
import logger from '../utils/logger/LoggerService.js';

class PhoneMonitoringService {
  constructor() {
    this.isMonitoring = false;
    this.listeners = new Map();
    this.healthCheckInterval = 30000; // 30 seconds
    this.monitoringInterval = null;
  }

  async startMonitoring() {
    if (this.isMonitoring) {
      logger.debug('📞 Phone monitoring already active');
      return;
    }

    this.isMonitoring = true;
    logger.debug('📞 Starting phone monitoring service (Supabase)');

    this.setupRealtimeListeners();

    await this.refreshMetrics();
    this.monitoringInterval = setInterval(
      () => this.refreshMetrics(),
      this.healthCheckInterval,
    );
  }

  stopMonitoring() {
    if (!this.isMonitoring) {
      return;
    }

    logger.debug('🛑 Stopping phone monitoring service');

    this.isMonitoring = false;

    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }

    this.listeners.forEach(channel => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    });
    this.listeners.clear();
  }

  setupRealtimeListeners() {
    const tables = [
      {name: 'phone_lines', description: 'Phone lines'},
      {name: 'sms_messages', description: 'SMS messages'},
      {name: 'calls', description: 'Call records'},
    ];

    tables.forEach(({name, description}) => {
      const channel = supabase
        .channel(`gseat_line_${name}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: name,
          },
          payload => {
            logger.debug(`📡 Phone table change detected (${description})`, {
              event: payload.eventType,
            });
            this.refreshMetrics();
          },
        )
        .subscribe(status => {
          if (status === 'SUBSCRIBED') {
            logger.debug(`✅ Subscribed to ${description} updates`);
          }
        });

      this.listeners.set(name, channel);
    });
  }

  async refreshMetrics() {
    if (!this.isMonitoring) {
      return;
    }

    try {
      const oneHourAgoIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();

      const [
        {count: activeLineCount, error: linesError},
        {count: recentMessageCount, error: messagesError},
        {count: recentCallCount, error: callsError},
      ] = await Promise.all([
        supabase
          .from('phone_lines')
          .select('id', {count: 'exact', head: true})
          .eq('is_active', true),
        supabase
          .from('sms_messages')
          .select('id', {count: 'exact', head: true})
          .gte('created_at', oneHourAgoIso),
        supabase
          .from('calls')
          .select('id', {count: 'exact', head: true})
          .gte('started_at', oneHourAgoIso),
      ]);

      if (linesError) {
        throw linesError;
      }
      if (messagesError) {
        throw messagesError;
      }
      if (callsError) {
        throw callsError;
      }

      logger.debug('📈 Phone health snapshot', {
        activeLines: activeLineCount ?? 0,
        messagesLastHour: recentMessageCount ?? 0,
        callsLastHour: recentCallCount ?? 0,
      });
    } catch (error) {
      logger.error('❌ Phone monitoring refresh failed', error);
    }
  }

  getMonitoringStatus() {
    return {
      isMonitoring: this.isMonitoring,
      activeListeners: this.listeners.size,
      healthCheckInterval: this.healthCheckInterval,
    };
  }
}

export default new PhoneMonitoringService();
