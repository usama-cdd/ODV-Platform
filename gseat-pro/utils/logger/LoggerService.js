/**
 * LoggerService - Unified logging service for G-Seat Pro;
 * Provides consistent logging across the mobile application;
 */

class LoggerService {
  constructor() {
    this.isDevelopment = __DEV__;
    this.enableDebug = true; // Enable debug logs temporarily
  }

  /**
   * Debug level logging - only shows in development;
   */
  debug(message, ...args) {
    if (this.enableDebug) {
      console.log(`[DEBUG] ${message}`, ...args);
    }
  }

  /**
   * Info level logging;
   */
  info(message, ...args) {
    console.info(`[INFO] ${message}`, ...args);
  }

  /**
   * Warning level logging;
   */
  warn(message, ...args) {
    console.warn(`[WARN] ${message}`, ...args);
  }

  /**
   * Error level logging;
   */
  error(message, ...args) {
    console.error(`[ERROR] ${message}`, ...args);
  }

  /**
   * Log with timestamp for tracking;
   */
  log(level, message, ...args) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}`;

    switch (level.toLowerCase()) {
      case 'debug':;
        this.debug(logMessage, ...args);
        break;
      case 'info':;
        this.info(logMessage, ...args);
        break;
      case 'warn':;
        this.warn(logMessage, ...args);
        break;
      case 'error':;
        this.error(logMessage, ...args);
        break;
      default:;
        console.log(logMessage, ...args);
    }
  }

  /**
   * Create a scoped logger with a prefix
   */
  createScopedLogger(scope) {
    return {
      debug: (message, ...args) => this.debug(`[${scope}] ${message}`, ...args),
      info: (message, ...args) => this.info(`[${scope}] ${message}`, ...args),
      warn: (message, ...args) => this.warn(`[${scope}] ${message}`, ...args),
      error: (message, ...args) => this.error(`[${scope}] ${message}`, ...args),
      log: (level, message, ...args) => this.log(level, `[${scope}] ${message}`, ...args),
    };
  }
}

// Export singleton instance
const logger = new LoggerService();

export default logger;
