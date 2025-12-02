# GSeat-Pro Ticket System Migration - Regression Testing Checklist

## Migration Overview
- **Migration Date**: 2025-09-29
- **Scope**: Replace Firebase mock operations with real Supabase CRUD operations for ticket management
- **Files Changed**:
  - `FirebaseService.js` → `TicketService.js` (renamed and migrated)
  - `TicketCreationScreen.jsx` (updated imports and service calls)
  - New: `SupabaseTicketService.js` (real CRUD operations)
  - New: `2025-09-29-gseat-pro-ticket-system.sql` (database schema)

## Pre-Testing Setup

### Database Migration
- [ ] Apply migration: `2025-09-29-gseat-pro-ticket-system.sql`
- [ ] Verify all tables created: `customers`, `tickets`, `services`, `ticket_image_results`, `ticket_roles`
- [ ] Verify RLS policies are active but permissive for development
- [ ] Verify fallback service is inserted with default rates

### Environment Setup
- [ ] Supabase URL and anon key configured in environment
- [ ] Test database connection from app
- [ ] Verify all imports updated from `FirebaseService` to `TicketService`

## Core Ticket Operations Testing

### 1. Customer Lookup by License Plate
- [ ] **Test Case**: Valid license plate with existing customer
  - Input: Known license plate
  - Expected: Customer data returned with vehicle info
- [ ] **Test Case**: Valid license plate with no existing customer
  - Input: New license plate
  - Expected: null returned gracefully
- [ ] **Test Case**: Invalid license plate format
  - Input: Empty or very short string
  - Expected: null returned without errors
- [ ] **Test Case**: Normalized lookup (spaces, case)
  - Input: "AB C 123" or "abc123"
  - Expected: Finds "ABC123" if it exists

### 2. Rate Retrieval
- [ ] **Test Case**: Get service rates for valid service
  - Input: Valid service ID
  - Expected: Array of rate objects with id, name, price
- [ ] **Test Case**: Get assignment rates for valid assignment
  - Input: Valid assignment ID
  - Expected: Array of rates from associated client
- [ ] **Test Case**: Fallback to default rates
  - Input: Non-existent service/assignment ID
  - Expected: Default rates from fallback service

### 3. Ticket Creation
- [ ] **Test Case**: Create ticket with minimal required data
  - Input: customerPhone, licensePlate
  - Expected: Ticket created with UUID, timestamps set
- [ ] **Test Case**: Create ticket with full data
  - Input: All fields populated including vehicle info, location, rate
  - Expected: All data stored correctly
- [ ] **Test Case**: Service ID linking
  - Input: Valid serviceId (not fallback)
  - Expected: Ticket ID added to service.ticket_ids array
- [ ] **Test Case**: Fallback service handling
  - Input: 'fallback-service' or missing serviceId
  - Expected: Ticket created but service not updated

### 4. Ticket Status Updates
- [ ] **Test Case**: Update to 'parked' status
  - Input: Ticket ID, status 'parked'
  - Expected: Status updated, parked_at timestamp set
- [ ] **Test Case**: Update to 'requested' status
  - Input: Ticket ID, status 'requested'
  - Expected: Status updated, requested_at timestamp set
- [ ] **Test Case**: Update with additional data
  - Input: Status + parking location data
  - Expected: Both status and additional fields updated

### 5. Tip Management
- [ ] **Test Case**: Add tip to ticket
  - Input: Ticket ID, tip amount, tip type
  - Expected: Tip fields updated with timestamp
- [ ] **Test Case**: Update existing tip
  - Input: Different tip amount for same ticket
  - Expected: Tip overwritten with new timestamp

### 6. Real-time Ticket Listening
- [ ] **Test Case**: Subscribe to ticket updates
  - Input: Assignment ID
  - Expected: Initial tickets loaded, real-time updates received
- [ ] **Test Case**: Unsubscribe functionality
  - Input: Call unsubscribe function
  - Expected: No more updates received
- [ ] **Test Case**: Ticket creation triggers update
  - Input: Create new ticket for assignment
  - Expected: Listener receives new ticket immediately

### 7. Returning Guests
- [ ] **Test Case**: Filter returning guests
  - Input: Assignment ID with returning guest tickets
  - Expected: Only tickets with is_returning=true and status='requested'
- [ ] **Test Case**: No returning guests
  - Input: Assignment with no returning guests
  - Expected: Empty array returned

## UI Integration Testing

### TicketCreationScreen
- [ ] **Test Case**: License plate lookup and auto-fill
  - Action: Enter license plate, tap Lookup
  - Expected: Customer data populates form fields
- [ ] **Test Case**: Rate selection dropdown
  - Action: Open rate picker
  - Expected: Service/assignment rates displayed correctly
- [ ] **Test Case**: Vehicle photo processing
  - Action: Take photo, process with AI
  - Expected: Vehicle details extracted (mock for now)
- [ ] **Test Case**: Ticket creation flow
  - Action: Fill form, create ticket
  - Expected: Success message, XP awarded, form reset

## Error Handling Testing

### Network/Database Errors
- [ ] **Test Case**: Database connection failure
  - Setup: Disconnect from Supabase
  - Expected: Graceful fallback to mock data
- [ ] **Test Case**: Invalid ticket ID operations
  - Input: Non-existent ticket ID
  - Expected: null returned or appropriate error

### Validation Errors
- [ ] **Test Case**: Missing required fields
  - Input: Ticket creation without phone/license plate
  - Expected: Validation error before database call
- [ ] **Test Case**: Invalid data types
  - Input: Non-UUID for ticket operations
  - Expected: Database error handled gracefully

## Performance Testing

### Query Performance
- [ ] **Test Case**: Ticket listing with large dataset
  - Setup: 1000+ tickets in database
  - Expected: Queries complete in <2 seconds
- [ ] **Test Case**: Real-time subscription efficiency
  - Setup: Multiple concurrent subscriptions
  - Expected: No memory leaks or excessive network calls

### Mobile Performance
- [ ] **Test Case**: App startup with Supabase connection
  - Expected: No blocking of UI thread
- [ ] **Test Case**: Offline mode handling
  - Setup: No internet connection
  - Expected: Mock data used, graceful degradation

## Data Integrity Testing

### Referential Integrity
- [ ] **Test Case**: Ticket with customer reference
  - Input: Create ticket with customer_id
  - Expected: Foreign key relationship maintained
- [ ] **Test Case**: Ticket role assignments
  - Input: Assign greeter/parker/retriever roles
  - Expected: ticket_roles table updated correctly

### Data Consistency
- [ ] **Test Case**: Concurrent ticket updates
  - Setup: Multiple clients updating same ticket
  - Expected: Last write wins, no data corruption
- [ ] **Test Case**: Timestamp consistency
  - Expected: All timestamps in UTC, properly formatted

## Migration Validation

### Backward Compatibility
- [ ] **Test Case**: Existing mock data still works
  - Setup: Supabase unavailable
  - Expected: All operations fall back to mock data
- [ ] **Test Case**: No breaking changes to API
  - Expected: All function signatures remain the same

### Feature Parity
- [ ] **Test Case**: All Firebase mock features replicated
  - Expected: No functionality lost in migration
- [ ] **Test Case**: New Supabase features accessible
  - Expected: Real-time subscriptions, better query performance

## Deployment Testing

### Environment Configuration
- [ ] **Test Case**: Development environment
  - Setup: Local Supabase instance
  - Expected: All operations work correctly
- [ ] **Test Case**: Production environment
  - Setup: Production Supabase project
  - Expected: All operations work with production data

### Rollback Testing
- [ ] **Test Case**: Revert to Firebase service
  - Setup: Rename TicketService back to FirebaseService
  - Expected: App functions with mock data only

## Sign-off Checklist

### Code Quality
- [ ] All TypeScript/ESLint errors resolved
- [ ] Code review completed
- [ ] Documentation updated

### Testing Coverage
- [ ] All test cases above completed successfully
- [ ] No critical bugs identified
- [ ] Performance meets requirements

### Deployment Readiness
- [ ] Database migration tested in staging
- [ ] Environment variables configured
- [ ] Monitoring/logging in place

## Known Issues and Limitations

1. **AI Image Processing**: Currently using mock data, real AI integration pending
2. **Offline Queue**: Advanced offline functionality not yet implemented
3. **Complex Queries**: Some advanced filtering may need optimization

## Success Criteria

✅ **Migration Complete When**:
1. All ticket operations work with real Supabase data
2. No critical functionality lost from Firebase version
3. Performance is equal or better than mock implementation
4. Real-time features working correctly
5. Error handling robust and user-friendly

## Rollback Plan

If critical issues found:
1. Revert file renames: `TicketService.js` → `FirebaseService.js`
2. Update imports in `TicketCreationScreen.jsx`
3. Comment out Supabase migration in database
4. Deploy hotfix with Firebase mock operations restored