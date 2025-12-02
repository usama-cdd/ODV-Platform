// Temporary stub to redirect to TicketService during migration
// This file maintains backward compatibility until all imports are updated

import * as TicketService from './TicketService';

// Re-export everything from TicketService
export * from './TicketService';

// For default exports
export default TicketService.default || TicketService;

// Silently redirect to TicketService - deprecation warning removed