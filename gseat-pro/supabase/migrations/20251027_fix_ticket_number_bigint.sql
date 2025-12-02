-- ========================================
-- FIX TICKET_NUMBER COLUMN TYPE
-- ========================================
--
-- Problem: ticket_number is INTEGER (max 2,147,483,647)
-- But we generate 17-digit numbers (e.g., 17615711816232596)
--
-- Solution: Change to BIGINT (max 9,223,372,036,854,775,807)
-- ========================================

-- Change ticket_number from INTEGER to BIGINT
ALTER TABLE tickets 
  ALTER COLUMN ticket_number TYPE BIGINT;

-- Verify the change
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'tickets' 
      AND column_name = 'ticket_number'
      AND data_type = 'bigint'
  ) THEN
    RAISE NOTICE '✅ ticket_number successfully changed to BIGINT';
  ELSE
    RAISE EXCEPTION '❌ ticket_number column type change failed';
  END IF;
END $$;

-- ========================================
-- SUMMARY
-- ========================================
--
-- Before: ticket_number INTEGER (max 10 digits)
-- After:  ticket_number BIGINT (max 19 digits)
--
-- Our numbers: 17 digits (timestamp + random)
-- Example: 17615711816232596
--
-- BIGINT range: -9,223,372,036,854,775,807 to 9,223,372,036,854,775,807
-- Our range:    ~1,700,000,000,000,000 to ~9,999,999,999,999,999
--
-- ✅ Plenty of room! No overflow possible.
-- ========================================

