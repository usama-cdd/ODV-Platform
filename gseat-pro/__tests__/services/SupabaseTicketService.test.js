import * as SupabaseTicketService from '../../services/SupabaseTicketService.js';

// Mock Supabase client
const mockSupabase = {
  from: jest.fn(),
  channel: jest.fn(),
  rpc: jest.fn(),
};

const mockQuery = {
  select: jest.fn(),
  eq: jest.fn(),
  single: jest.fn(),
  insert: jest.fn(),
  update: jest.fn(),
  contains: jest.fn(),
  limit: jest.fn(),
  order: jest.fn(),
  upsert: jest.fn(),
};

// Chain all query methods to return the query object
Object.keys(mockQuery).forEach(method => {
  mockQuery[method].mockReturnValue(mockQuery);
});

// Mock the actual query execution methods
mockQuery.select.mockReturnValue(mockQuery);
mockQuery.single.mockReturnValue(Promise.resolve({ data: null, error: null }));

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => mockSupabase),
}));

// Mock environment variables
process.env.REACT_NATIVE_SUPABASE_URL = 'https://test.supabase.co';
process.env.REACT_NATIVE_SUPABASE_ANON_KEY = 'test_key';

// Mock logger
jest.mock('../../utils/logger/LoggerService.js', () => ({
  debug: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

describe('SupabaseTicketService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSupabase.from.mockReturnValue(mockQuery);
    mockSupabase.channel.mockReturnValue({
      on: jest.fn().mockReturnValue({
        subscribe: jest.fn(),
      }),
    });
  });

  describe('isSupabaseAvailable', () => {
    test('should return true when environment variables are set', () => {
      expect(SupabaseTicketService.isSupabaseAvailable()).toBe(true);
    });

    test('should return false when environment variables are missing', () => {
      const originalUrl = process.env.REACT_NATIVE_SUPABASE_URL;
      const originalKey = process.env.REACT_NATIVE_SUPABASE_ANON_KEY;

      delete process.env.REACT_NATIVE_SUPABASE_URL;
      delete process.env.REACT_NATIVE_SUPABASE_ANON_KEY;

      expect(SupabaseTicketService.isSupabaseAvailable()).toBe(false);

      // Restore environment variables
      process.env.REACT_NATIVE_SUPABASE_URL = originalUrl;
      process.env.REACT_NATIVE_SUPABASE_ANON_KEY = originalKey;
    });
  });

  describe('findCustomerByLicensePlate', () => {
    test('should find customer by license plate', async () => {
      const mockCustomer = {
        id: 'customer-123',
        phone_number: '555-0123',
        email: 'test@example.com',
        first_name: 'John',
        last_name: 'Doe',
        vehicle_make: 'Toyota',
        vehicle_model: 'Camry',
        vehicle_color: 'Silver',
        license_plates: ['ABC123'],
      };

      mockQuery.single.mockResolvedValueOnce({
        data: mockCustomer,
        error: null,
      });

      const result = await SupabaseTicketService.findCustomerByLicensePlate('ABC123');

      expect(result).toEqual({
        id: mockCustomer.id,
        phoneNumber: mockCustomer.phone_number,
        email: mockCustomer.email,
        firstName: mockCustomer.first_name,
        lastName: mockCustomer.last_name,
        vehicleMake: mockCustomer.vehicle_make,
        vehicleModel: mockCustomer.vehicle_model,
        vehicleColor: mockCustomer.vehicle_color,
        licensePlates: mockCustomer.license_plates,
        preferences: undefined,
      });

      expect(mockSupabase.from).toHaveBeenCalledWith('customers');
      expect(mockQuery.contains).toHaveBeenCalledWith('license_plates', ['ABC123']);
    });

    test('should return null when customer not found', async () => {
      mockQuery.single.mockResolvedValueOnce({
        data: null,
        error: { code: 'PGRST116' }, // No rows returned
      });

      const result = await SupabaseTicketService.findCustomerByLicensePlate('NOTFOUND');
      expect(result).toBeNull();
    });

    test('should handle errors gracefully', async () => {
      mockQuery.single.mockRejectedValueOnce(new Error('Database error'));

      const result = await SupabaseTicketService.findCustomerByLicensePlate('ERROR123');
      expect(result).toBeNull();
    });
  });

  describe('createTicket', () => {
    test('should create ticket successfully', async () => {
      const ticketData = {
        serviceId: 'service-123',
        assignmentId: 'assignment-123',
        customerPhone: '555-0123',
        licensePlate: 'ABC123',
        vehicleMake: 'Toyota',
        vehicleModel: 'Camry',
        vehicleColor: 'Silver',
        parkingLocation: 'Lot A',
        rateId: 'rate-123',
        rateLabel: 'Standard',
        status: 'created',
      };

      const mockCreatedTicket = {
        id: 'ticket-123',
        ...ticketData,
        created_at: new Date().toISOString(),
      };

      mockQuery.single.mockResolvedValueOnce({
        data: mockCreatedTicket,
        error: null,
      });

      // Mock the RPC call for updating service
      mockSupabase.rpc.mockResolvedValueOnce({
        error: null,
      });

      const result = await SupabaseTicketService.createTicket(ticketData);

      expect(result).toEqual(mockCreatedTicket);
      expect(mockSupabase.from).toHaveBeenCalledWith('tickets');
      expect(mockQuery.insert).toHaveBeenCalled();
    });

    test('should handle ticket creation errors', async () => {
      const ticketData = {
        customerPhone: '555-0123',
        licensePlate: 'ABC123',
      };

      mockQuery.single.mockRejectedValueOnce(new Error('Insert failed'));

      await expect(
        SupabaseTicketService.createTicket(ticketData)
      ).rejects.toThrow('Insert failed');
    });
  });

  describe('updateTicketStatus', () => {
    test('should update ticket status successfully', async () => {
      const ticketId = 'ticket-123';
      const status = 'parked';
      const mockUpdatedTicket = {
        id: ticketId,
        status,
        parked_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      mockQuery.single.mockResolvedValueOnce({
        data: mockUpdatedTicket,
        error: null,
      });

      const result = await SupabaseTicketService.updateTicketStatus(ticketId, status);

      expect(result).toEqual(mockUpdatedTicket);
      expect(mockSupabase.from).toHaveBeenCalledWith('tickets');
      expect(mockQuery.update).toHaveBeenCalled();
      expect(mockQuery.eq).toHaveBeenCalledWith('id', ticketId);
    });

    test('should add appropriate timestamps based on status', async () => {
      const ticketId = 'ticket-123';
      const status = 'ready';

      mockQuery.single.mockResolvedValueOnce({
        data: { id: ticketId, status },
        error: null,
      });

      await SupabaseTicketService.updateTicketStatus(ticketId, status);

      // Verify that the update call included ready_at timestamp
      const updateCall = mockQuery.update.mock.calls[0][0];
      expect(updateCall).toHaveProperty('ready_at');
      expect(updateCall).toHaveProperty('updated_at');
    });
  });

  describe('getAssignmentRates', () => {
    test('should get assignment rates successfully', async () => {
      const assignmentId = 'assignment-123';
      const mockRates = [
        { id: 'rate1', name: 'Standard', price: '$20.00' },
        { id: 'rate2', name: 'Premium', price: '$35.00' },
      ];

      // Mock assignment lookup
      mockQuery.single
        .mockResolvedValueOnce({
          data: { client_id: 'client-123' },
          error: null,
        })
        .mockResolvedValueOnce({
          data: { rates: mockRates },
          error: null,
        });

      const result = await SupabaseTicketService.getAssignmentRates(assignmentId);

      expect(result).toEqual(mockRates);
      expect(mockSupabase.from).toHaveBeenCalledWith('assignments');
      expect(mockSupabase.from).toHaveBeenCalledWith('clients');
    });

    test('should return fallback rates when assignment not found', async () => {
      const assignmentId = 'not-found';

      mockQuery.single.mockResolvedValueOnce({
        data: null,
        error: { code: 'PGRST116' },
      });

      // Mock fallback service rates
      mockQuery.single.mockResolvedValueOnce({
        data: {
          rates: [
            { id: 'std-valet', name: 'Standard Valet', price: '$15.00' },
            { id: 'prem-valet', name: 'Premium Valet', price: '$25.00' },
          ],
        },
        error: null,
      });

      const result = await SupabaseTicketService.getAssignmentRates(assignmentId);

      expect(result).toHaveLength(2);
      expect(result[0]).toHaveProperty('id', 'std-valet');
    });
  });

  describe('listenForTickets', () => {
    test('should set up real-time listener', () => {
      const assignmentId = 'assignment-123';
      const onSuccess = jest.fn();
      const onError = jest.fn();

      const mockSubscription = {
        unsubscribe: jest.fn(),
      };

      const mockChannel = {
        on: jest.fn().mockReturnValue({
          subscribe: jest.fn().mockReturnValue(mockSubscription),
        }),
      };

      mockSupabase.channel.mockReturnValue(mockChannel);

      const unsubscribe = SupabaseTicketService.listenForTickets(
        assignmentId,
        onSuccess,
        onError
      );

      expect(mockSupabase.channel).toHaveBeenCalledWith(`tickets_${assignmentId}`);
      expect(mockChannel.on).toHaveBeenCalledWith(
        'postgres_changes',
        expect.objectContaining({
          event: '*',
          schema: 'public',
          table: 'tickets',
          filter: `assignment_id=eq.${assignmentId}`,
        }),
        expect.any(Function)
      );

      expect(typeof unsubscribe).toBe('function');

      // Test unsubscribe
      unsubscribe();
      expect(mockSubscription.unsubscribe).toHaveBeenCalled();
    });
  });

  describe('storeImageProcessingResults', () => {
    test('should store AI processing results', async () => {
      const ticketId = 'ticket-123';
      const imageUrl = 'https://example.com/image.jpg';
      const results = {
        make: 'Toyota',
        model: 'Camry',
        color: 'Silver',
        licensePlate: 'ABC123',
        confidence: 0.95,
      };

      const mockStoredResult = {
        id: ticketId,
        ticket_id: ticketId,
        image_url: imageUrl,
        ...results,
        processed_at: new Date().toISOString(),
      };

      mockQuery.single.mockResolvedValueOnce({
        data: mockStoredResult,
        error: null,
      });

      const result = await SupabaseTicketService.storeImageProcessingResults(
        ticketId,
        imageUrl,
        results
      );

      expect(result).toEqual(mockStoredResult);
      expect(mockSupabase.from).toHaveBeenCalledWith('ticket_image_results');
      expect(mockQuery.upsert).toHaveBeenCalled();
    });
  });

  describe('recordTicketRole', () => {
    test('should record ticket role assignment', async () => {
      const ticketId = 'ticket-123';
      const userId = 'user-123';
      const role = 'greeter';
      const metadata = {
        customerInfo: { phone: '555-0123' },
        vehicleInfo: 'Toyota Camry Silver',
      };

      const mockRoleRecord = {
        id: 'role-123',
        ticket_id: ticketId,
        user_id: userId,
        role,
        customer_info: metadata.customerInfo,
        vehicle_info: metadata.vehicleInfo,
      };

      mockQuery.single.mockResolvedValueOnce({
        data: mockRoleRecord,
        error: null,
      });

      // Mock the ticket update
      mockSupabase.from.mockReturnValueOnce({
        update: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      const result = await SupabaseTicketService.recordTicketRole(
        ticketId,
        userId,
        role,
        metadata
      );

      expect(result).toEqual(mockRoleRecord);
      expect(mockSupabase.from).toHaveBeenCalledWith('ticket_roles');
      expect(mockQuery.insert).toHaveBeenCalled();
    });
  });

  describe('offline mode', () => {
    test('should return empty data when Supabase unavailable', async () => {
      // Temporarily remove environment variables
      const originalUrl = process.env.REACT_NATIVE_SUPABASE_URL;
      const originalKey = process.env.REACT_NATIVE_SUPABASE_ANON_KEY;

      delete process.env.REACT_NATIVE_SUPABASE_URL;
      delete process.env.REACT_NATIVE_SUPABASE_ANON_KEY;

      const result = await SupabaseTicketService.findCustomerByLicensePlate('ABC123');
      expect(result).toBeNull();

      // Restore environment variables
      process.env.REACT_NATIVE_SUPABASE_URL = originalUrl;
      process.env.REACT_NATIVE_SUPABASE_ANON_KEY = originalKey;
    });

    test('should return mock data for createTicket when offline', async () => {
      // Temporarily remove environment variables
      const originalUrl = process.env.REACT_NATIVE_SUPABASE_URL;
      delete process.env.REACT_NATIVE_SUPABASE_URL;

      const ticketData = {
        customerPhone: '555-0123',
        licensePlate: 'ABC123',
      };

      const result = await SupabaseTicketService.createTicket(ticketData);

      expect(result).toHaveProperty('id');
      expect(result.id).toContain('mock-ticket-');
      expect(result).toMatchObject(ticketData);

      // Restore environment variable
      process.env.REACT_NATIVE_SUPABASE_URL = originalUrl;
    });
  });
});
