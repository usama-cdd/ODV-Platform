-- Hotel In/Out System Test Data
-- Test data for Renaissance, Moxy, and Heldrich hotels
-- Created: December 15, 2024

-- ============================================
-- RENAISSANCE HOTEL TEST DATA
-- ============================================

-- Renaissance Guest 1: Active, currently checked in
INSERT INTO hotel_in_out_reservations (
  id, guest_name, room_number, hotel_confirmation,
  license_plate, vehicle_make, vehicle_model, vehicle_color,
  check_in_date, check_out_date, number_of_nights,
  hotel_id, hotel_name, nightly_rate, rate_type,
  billing_method, current_status, vehicle_location,
  movements, payment_status, amount_due, amount_paid,
  special_instructions, created_at
) VALUES (
  'res_ren_001',
  'John Anderson',
  '503',
  'REN-2024-1234',
  'NJ5432A',
  'Mercedes',
  'E-Class',
  'Silver',
  CURRENT_DATE,
  CURRENT_DATE + INTERVAL '3 days',
  3,
  'renaissance_nj',
  'Renaissance Hotel',
  30.00,
  'in_out',
  'room_bill',
  'checked_in',
  'Lot A - Space 15',
  '[
    {
      "type": "initial_checkin",
      "status": "in",
      "timestamp": "2024-12-15T14:30:00Z",
      "handled_by": "valet_001",
      "location": "Lot A - Space 15"
    }
  ]'::jsonb,
  'pending',
  0,
  0,
  'VIP guest - Handle with care',
  NOW()
);

-- Renaissance Guest 2: Active, currently out (has been out once, returned once, and is now out again)
INSERT INTO hotel_in_out_reservations (
  id, guest_name, room_number, hotel_confirmation,
  license_plate, vehicle_make, vehicle_model, vehicle_color,
  check_in_date, check_out_date, number_of_nights,
  hotel_id, hotel_name, nightly_rate, rate_type,
  billing_method, current_status, vehicle_location,
  movements, payment_status, amount_due, amount_paid,
  created_at
) VALUES (
  'res_ren_002',
  'Sarah Mitchell',
  '612',
  'REN-2024-1235',
  'NY8765B',
  'BMW',
  'X5',
  'Black',
  CURRENT_DATE - INTERVAL '1 day',
  CURRENT_DATE + INTERVAL '2 days',
  3,
  'renaissance_nj',
  'Renaissance Hotel',
  30.00,
  'in_out',
  'room_bill',
  'out',
  NULL,
  '[
    {
      "type": "initial_checkin",
      "status": "in",
      "timestamp": "2024-12-14T15:00:00Z",
      "handled_by": "valet_001",
      "location": "Lot A - Space 22"
    },
    {
      "type": "guest_departure",
      "status": "out",
      "timestamp": "2024-12-14T18:30:00Z",
      "handled_by": "valet_002",
      "retrieved_from": "Lot A - Space 22"
    },
    {
      "type": "guest_return",
      "status": "in",
      "timestamp": "2024-12-14T22:15:00Z",
      "handled_by": "valet_001",
      "location": "Lot B - Space 8"
    },
    {
      "type": "guest_departure",
      "status": "out",
      "timestamp": "2024-12-15T09:00:00Z",
      "handled_by": "valet_003",
      "retrieved_from": "Lot B - Space 8"
    }
  ]'::jsonb,
  'pending',
  0,
  0,
  NOW()
);

-- Renaissance Guest 3: Checked out (completed stay)
INSERT INTO hotel_in_out_reservations (
  id, guest_name, room_number, hotel_confirmation,
  license_plate, vehicle_make, vehicle_model, vehicle_color,
  check_in_date, check_out_date, number_of_nights,
  hotel_id, hotel_name, nightly_rate, rate_type,
  billing_method, current_status, vehicle_location,
  movements, payment_status, amount_due, amount_paid,
  special_instructions, created_at, checked_out_at
) VALUES (
  'res_ren_003',
  'Michael Chen',
  '405',
  'REN-2024-1200',
  'PA3456C',
  'Tesla',
  'Model S',
  'White',
  CURRENT_DATE - INTERVAL '4 days',
  CURRENT_DATE - INTERVAL '1 day',
  3,
  'renaissance_nj',
  'Renaissance Hotel',
  30.00,
  'in_out',
  'room_bill',
  'checked_out',
  NULL,
  '[
    {
      "type": "initial_checkin",
      "status": "in",
      "timestamp": "2024-12-11T16:00:00Z",
      "handled_by": "valet_001",
      "location": "Lot A - Space 5"
    },
    {
      "type": "guest_departure",
      "status": "out",
      "timestamp": "2024-12-11T19:00:00Z",
      "handled_by": "valet_002",
      "retrieved_from": "Lot A - Space 5"
    },
    {
      "type": "guest_return",
      "status": "in",
      "timestamp": "2024-12-11T23:30:00Z",
      "handled_by": "valet_001",
      "location": "Lot B - Space 12"
    },
    {
      "type": "guest_departure",
      "status": "out",
      "timestamp": "2024-12-12T10:00:00Z",
      "handled_by": "valet_003",
      "retrieved_from": "Lot B - Space 12"
    },
    {
      "type": "guest_return",
      "status": "in",
      "timestamp": "2024-12-12T18:00:00Z",
      "handled_by": "valet_002",
      "location": "Lot A - Space 20"
    },
    {
      "type": "final_checkout",
      "status": "checked_out",
      "timestamp": "2024-12-14T11:00:00Z",
      "handled_by": "valet_001",
      "retrieved_from": "Lot A - Space 20"
    }
  ]'::jsonb,
  'paid',
  98.10,
  98.10,
  'Business traveler - frequent guest',
  NOW() - INTERVAL '4 days',
  NOW() - INTERVAL '1 day'
);

-- ============================================
-- MOXY HOTEL TEST DATA
-- ============================================

-- Moxy Guest 1: Active, currently checked in (just arrived)
INSERT INTO hotel_in_out_reservations (
  id, guest_name, room_number, hotel_confirmation,
  license_plate, vehicle_make, vehicle_model, vehicle_color,
  check_in_date, check_out_date, number_of_nights,
  hotel_id, hotel_name, nightly_rate, rate_type,
  billing_method, current_status, vehicle_location,
  movements, payment_status, amount_due, amount_paid,
  created_at
) VALUES (
  'res_mox_001',
  'Emily Rodriguez',
  '308',
  'MOX-2024-5678',
  'NY9876D',
  'Honda',
  'Accord',
  'Blue',
  CURRENT_DATE,
  CURRENT_DATE + INTERVAL '2 days',
  2,
  'moxy_nj',
  'Moxy Hotel',
  30.00,
  'in_out',
  'hotel_invoice',
  'checked_in',
  'Garage Level 2 - B15',
  '[
    {
      "type": "initial_checkin",
      "status": "in",
      "timestamp": "2024-12-15T13:00:00Z",
      "handled_by": "valet_002",
      "location": "Garage Level 2 - B15"
    }
  ]'::jsonb,
  'pending',
  0,
  0,
  NOW()
);

-- Moxy Guest 2: Active, currently out (first time out)
INSERT INTO hotel_in_out_reservations (
  id, guest_name, room_number, hotel_confirmation,
  license_plate, vehicle_make, vehicle_model, vehicle_color,
  check_in_date, check_out_date, number_of_nights,
  hotel_id, hotel_name, nightly_rate, rate_type,
  billing_method, current_status, vehicle_location,
  movements, payment_status, amount_due, amount_paid,
  special_instructions, created_at
) VALUES (
  'res_mox_002',
  'David Park',
  '415',
  'MOX-2024-5679',
  'CT5555E',
  'Audi',
  'A4',
  'Gray',
  CURRENT_DATE - INTERVAL '1 day',
  CURRENT_DATE + INTERVAL '1 day',
  2,
  'moxy_nj',
  'Moxy Hotel',
  30.00,
  'in_out',
  'direct_bill',
  'out',
  NULL,
  '[
    {
      "type": "initial_checkin",
      "status": "in",
      "timestamp": "2024-12-14T17:30:00Z",
      "handled_by": "valet_002",
      "location": "Garage Level 1 - A22"
    },
    {
      "type": "guest_departure",
      "status": "out",
      "timestamp": "2024-12-15T08:45:00Z",
      "handled_by": "valet_001",
      "retrieved_from": "Garage Level 1 - A22"
    }
  ]'::jsonb,
  'pending',
  0,
  0,
  'Guest has card on file',
  NOW()
);

-- Moxy Guest 3: Checked out (weekend stay with multiple trips)
INSERT INTO hotel_in_out_reservations (
  id, guest_name, room_number, hotel_confirmation,
  license_plate, vehicle_make, vehicle_model, vehicle_color,
  check_in_date, check_out_date, number_of_nights,
  hotel_id, hotel_name, nightly_rate, rate_type,
  billing_method, current_status, vehicle_location,
  movements, payment_status, amount_due, amount_paid,
  special_instructions, created_at, checked_out_at
) VALUES (
  'res_mox_003',
  'Jessica Thompson',
  '220',
  'MOX-2024-5670',
  'NJ7777F',
  'Jeep',
  'Wrangler',
  'Red',
  CURRENT_DATE - INTERVAL '3 days',
  CURRENT_DATE,
  3,
  'moxy_nj',
  'Moxy Hotel',
  30.00,
  'in_out',
  'hotel_invoice',
  'checked_out',
  NULL,
  '[
    {
      "type": "initial_checkin",
      "status": "in",
      "timestamp": "2024-12-12T14:00:00Z",
      "handled_by": "valet_002",
      "location": "Garage Level 3 - C10"
    },
    {
      "type": "guest_departure",
      "status": "out",
      "timestamp": "2024-12-12T18:00:00Z",
      "handled_by": "valet_001",
      "retrieved_from": "Garage Level 3 - C10"
    },
    {
      "type": "guest_return",
      "status": "in",
      "timestamp": "2024-12-12T22:30:00Z",
      "handled_by": "valet_002",
      "location": "Garage Level 2 - B8"
    },
    {
      "type": "guest_departure",
      "status": "out",
      "timestamp": "2024-12-13T11:00:00Z",
      "handled_by": "valet_003",
      "retrieved_from": "Garage Level 2 - B8"
    },
    {
      "type": "guest_return",
      "status": "in",
      "timestamp": "2024-12-13T20:00:00Z",
      "handled_by": "valet_001",
      "location": "Garage Level 1 - A5"
    },
    {
      "type": "guest_departure",
      "status": "out",
      "timestamp": "2024-12-14T09:00:00Z",
      "handled_by": "valet_002",
      "retrieved_from": "Garage Level 1 - A5"
    },
    {
      "type": "guest_return",
      "status": "in",
      "timestamp": "2024-12-14T17:00:00Z",
      "handled_by": "valet_003",
      "location": "Garage Level 3 - C15"
    },
    {
      "type": "final_checkout",
      "status": "checked_out",
      "timestamp": "2024-12-15T10:00:00Z",
      "handled_by": "valet_001",
      "retrieved_from": "Garage Level 3 - C15"
    }
  ]'::jsonb,
  'paid',
  98.10,
  98.10,
  'Weekend getaway - very active guest',
  NOW() - INTERVAL '3 days',
  NOW()
);

-- ============================================
-- THE HELDRICH HOTEL TEST DATA
-- ============================================

-- Heldrich Guest 1: Active, checked in (conference attendee)
INSERT INTO hotel_in_out_reservations (
  id, guest_name, room_number, hotel_confirmation,
  license_plate, vehicle_make, vehicle_model, vehicle_color,
  check_in_date, check_out_date, number_of_nights,
  hotel_id, hotel_name, nightly_rate, rate_type,
  billing_method, current_status, vehicle_location,
  movements, payment_status, amount_due, amount_paid,
  special_instructions, created_at
) VALUES (
  'res_hel_001',
  'Robert Williams',
  '1205',
  'HEL-2024-9000',
  'NJ1234G',
  'Lexus',
  'RX 350',
  'Black',
  CURRENT_DATE,
  CURRENT_DATE + INTERVAL '4 days',
  4,
  'heldrich_nj',
  'The Heldrich',
  30.00,
  'in_out',
  'room_bill',
  'checked_in',
  'Valet Lot - Space 42',
  '[
    {
      "type": "initial_checkin",
      "status": "in",
      "timestamp": "2024-12-15T15:30:00Z",
      "handled_by": "valet_003",
      "location": "Valet Lot - Space 42"
    }
  ]'::jsonb,
  'pending',
  0,
  0,
  'Conference attendee - Pharma industry event',
  NOW()
);

-- Heldrich Guest 2: Active, currently out (wedding guest - multiple trips expected)
INSERT INTO hotel_in_out_reservations (
  id, guest_name, room_number, hotel_confirmation,
  license_plate, vehicle_make, vehicle_model, vehicle_color,
  check_in_date, check_out_date, number_of_nights,
  hotel_id, hotel_name, nightly_rate, rate_type,
  billing_method, current_status, vehicle_location,
  movements, payment_status, amount_due, amount_paid,
  special_instructions, created_at
) VALUES (
  'res_hel_002',
  'Amanda Foster',
  '808',
  'HEL-2024-9001',
  'PA6789H',
  'Cadillac',
  'Escalade',
  'White',
  CURRENT_DATE - INTERVAL '1 day',
  CURRENT_DATE + INTERVAL '1 day',
  2,
  'heldrich_nj',
  'The Heldrich',
  30.00,
  'in_out',
  'room_bill',
  'out',
  NULL,
  '[
    {
      "type": "initial_checkin",
      "status": "in",
      "timestamp": "2024-12-14T16:00:00Z",
      "handled_by": "valet_003",
      "location": "Valet Lot - Space 28"
    },
    {
      "type": "guest_departure",
      "status": "out",
      "timestamp": "2024-12-14T19:30:00Z",
      "handled_by": "valet_001",
      "retrieved_from": "Valet Lot - Space 28"
    },
    {
      "type": "guest_return",
      "status": "in",
      "timestamp": "2024-12-15T01:00:00Z",
      "handled_by": "valet_002",
      "location": "Valet Lot - Space 55"
    },
    {
      "type": "guest_departure",
      "status": "out",
      "timestamp": "2024-12-15T11:00:00Z",
      "handled_by": "valet_003",
      "retrieved_from": "Valet Lot - Space 55"
    }
  ]'::jsonb,
  'pending',
  0,
  0,
  'Wedding party - Expect late returns',
  NOW()
);

-- Heldrich Guest 3: Checked out (business traveler with minimal trips)
INSERT INTO hotel_in_out_reservations (
  id, guest_name, room_number, hotel_confirmation,
  license_plate, vehicle_make, vehicle_model, vehicle_color,
  check_in_date, check_out_date, number_of_nights,
  hotel_id, hotel_name, nightly_rate, rate_type,
  billing_method, current_status, vehicle_location,
  movements, payment_status, amount_due, amount_paid,
  special_instructions, created_at, checked_out_at
) VALUES (
  'res_hel_003',
  'Patricia Johnson',
  '1010',
  'HEL-2024-8990',
  'NY4321I',
  'Toyota',
  'Camry',
  'Silver',
  CURRENT_DATE - INTERVAL '2 days',
  CURRENT_DATE,
  2,
  'heldrich_nj',
  'The Heldrich',
  30.00,
  'in_out',
  'hotel_invoice',
  'checked_out',
  NULL,
  '[
    {
      "type": "initial_checkin",
      "status": "in",
      "timestamp": "2024-12-13T17:00:00Z",
      "handled_by": "valet_003",
      "location": "Valet Lot - Space 33"
    },
    {
      "type": "guest_departure",
      "status": "out",
      "timestamp": "2024-12-14T08:30:00Z",
      "handled_by": "valet_001",
      "retrieved_from": "Valet Lot - Space 33"
    },
    {
      "type": "guest_return",
      "status": "in",
      "timestamp": "2024-12-14T17:30:00Z",
      "handled_by": "valet_002",
      "location": "Valet Lot - Space 19"
    },
    {
      "type": "final_checkout",
      "status": "checked_out",
      "timestamp": "2024-12-15T09:00:00Z",
      "handled_by": "valet_003",
      "retrieved_from": "Valet Lot - Space 19"
    }
  ]'::jsonb,
  'paid',
  65.40,
  65.40,
  'Business meeting - minimal vehicle use',
  NOW() - INTERVAL '2 days',
  NOW()
);

-- ============================================
-- SAMPLE HOTEL INVOICE (for testing)
-- ============================================

-- Sample invoice for Renaissance Hotel (includes checked-out guest)
INSERT INTO hotel_in_out_invoices (
  id, invoice_number, hotel_id, hotel_name,
  billing_period_start, billing_period_end,
  total_guests, total_nights, total_trips,
  subtotal, tax_rate, tax_amount, total_amount,
  line_items, status, created_at
) VALUES (
  'inv_ren_001',
  'REN-INV-2024-001',
  'renaissance_nj',
  'Renaissance Hotel',
  CURRENT_DATE - INTERVAL '4 days',
  CURRENT_DATE,
  1,
  3,
  6,
  90.00,
  0.09,
  8.10,
  98.10,
  '[
    {
      "guest_name": "Michael Chen",
      "room_number": "405",
      "license_plate": "PA3456C",
      "nights": 3,
      "trips": 6,
      "rate": 30.00,
      "subtotal": 90.00
    }
  ]'::jsonb,
  'paid',
  NOW()
);

-- ============================================
-- VERIFICATION QUERIES
-- ============================================

-- View all active hotel guests
-- SELECT * FROM active_hotel_guests ORDER BY hotel_name, guest_name;

-- View completed checkouts
-- SELECT
--   guest_name, hotel_name, room_number,
--   check_in_date, check_out_date, number_of_nights,
--   amount_due, payment_status
-- FROM hotel_in_out_reservations
-- WHERE current_status = 'checked_out'
-- ORDER BY checked_out_at DESC;

-- View movement history for a specific guest
-- SELECT
--   guest_name, hotel_name, current_status,
--   jsonb_array_length(movements) as total_movements
-- FROM hotel_in_out_reservations
-- WHERE license_plate = 'NY8765B';

-- Calculate billing summary by hotel
-- SELECT
--   hotel_name,
--   COUNT(*) as total_reservations,
--   SUM(CASE WHEN current_status = 'checked_out' THEN 1 ELSE 0 END) as completed,
--   SUM(CASE WHEN current_status != 'checked_out' THEN 1 ELSE 0 END) as active,
--   SUM(CASE WHEN current_status = 'checked_out' THEN amount_due ELSE 0 END) as total_revenue
-- FROM hotel_in_out_reservations
-- GROUP BY hotel_name
-- ORDER BY hotel_name;
