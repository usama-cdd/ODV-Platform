/**
 * Photo Processing Queue Service
 * Handles vehicle image processing asynchronously in the background
 *
 * ⚡ OPTIMIZATION: Prevents 3-8 second AI photo processing from blocking ticket creation UI
 * Impact: Photo processing happens in background while valet continues form entry
 *
 * Pattern:
 * 1. Photo taken → queued immediately (non-blocking)
 * 2. UI shows "Processing..." but form stays interactive
 * 3. When results ready, auto-populate fields
 * 4. Valet can submit immediately without waiting for photo results
 *
 * Before: Photo processing blocks form for 3-8 seconds
 * After: Photo queued, form ready in <100ms
 */

import logger from '../utils/logger/LoggerService.js';
import TicketService from './TicketService.js';

class PhotoProcessingQueueService {
  constructor() {
    // Queue structure: { photoUri: { ticketId, promise, status, results } }
    this.queue = {};
    this.maxConcurrent = 2; // Process max 2 photos simultaneously
    this.processing = 0;
  }

  /**
   * Queue a photo for processing
   * Returns immediately without blocking
   *
   * @param {string} photoUri - Path to photo file
   * @param {string} tempTicketId - Temporary ticket ID for tracking
   * @param {Function} onResults - Callback when results ready
   * @returns {Promise<void>}
   */
  async queuePhoto(photoUri, tempTicketId, onResults) {
    if (!photoUri) {
      logger.warn('PhotoQueue: No photoUri provided');
      return;
    }

    logger.info(`📸 Photo queued for processing: ${tempTicketId}`);

    // Add to queue
    const queueEntry = {
      photoUri,
      tempTicketId,
      status: 'queued',
      results: null,
      onResults,
    };

    this.queue[photoUri] = queueEntry;

    // Start processing if under max concurrent
    if (this.processing < this.maxConcurrent) {
      this._processNext();
    }
  }

  /**
   * Process next photo in queue
   * @private
   */
  async _processNext() {
    // Find first queued item
    const entry = Object.values(this.queue).find(e => e.status === 'queued');

    if (!entry || this.processing >= this.maxConcurrent) {
      return;
    }

    this.processing++;
    entry.status = 'processing';

    try {
      logger.debug(`🚗 Processing photo: ${entry.tempTicketId} (${this.processing}/${this.maxConcurrent} concurrent)`);

      // Call the expensive AI processing
      const results = await TicketService.processVehicleImage(
        entry.photoUri,
        entry.tempTicketId
      );

      entry.results = results;
      entry.status = 'complete';

      logger.debug(`✅ Photo processing complete: ${entry.tempTicketId}`, results);

      // Notify caller with results
      if (entry.onResults && results) {
        entry.onResults(results);
      }

      // Clean up after 60 seconds
      setTimeout(() => {
        delete this.queue[entry.photoUri];
      }, 60000);
    } catch (error) {
      entry.status = 'error';
      entry.error = error;
      logger.error(`❌ Photo processing failed: ${entry.tempTicketId}`, error);

      // Notify caller of error
      if (entry.onResults) {
        entry.onResults(null, error);
      }
    } finally {
      this.processing--;

      // Process next in queue
      if (Object.values(this.queue).some(e => e.status === 'queued')) {
        this._processNext();
      }
    }
  }

  /**
   * Get processing status
   */
  getStatus(photoUri) {
    return this.queue[photoUri]?.status || null;
  }

  /**
   * Get queue statistics
   */
  getStats() {
    const queued = Object.values(this.queue).filter(e => e.status === 'queued').length;
    const processing = Object.values(this.queue).filter(e => e.status === 'processing').length;
    const complete = Object.values(this.queue).filter(e => e.status === 'complete').length;
    const errors = Object.values(this.queue).filter(e => e.status === 'error').length;

    return {
      total: Object.keys(this.queue).length,
      queued,
      processing,
      complete,
      errors,
      maxConcurrent: this.maxConcurrent,
    };
  }

  /**
   * Clear queue (for testing or manual reset)
   */
  clearQueue() {
    const size = Object.keys(this.queue).length;
    this.queue = {};
    logger.info(`📸 Cleared photo queue (${size} entries)`);
  }
}

// Export singleton instance
const photoQueue = new PhotoProcessingQueueService();

export default photoQueue;
