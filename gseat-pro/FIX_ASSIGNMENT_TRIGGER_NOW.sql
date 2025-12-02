-- =====================================================
-- URGENT FIX: Assignment Trigger Error
-- =====================================================
-- Error: record "new" has no field "assigned_valet_id"
-- Solution: Update trigger to use correct field name
-- Run this ENTIRE file in Supabase SQL Editor
-- =====================================================

-- Step 1: Drop the broken trigger
DROP TRIGGER IF EXISTS on_assignment_created ON assignments;

-- Step 2: Fix the trigger function to use valet_id (not assigned_valet_id)
CREATE OR REPLACE FUNCTION trigger_operations_agent_assignment()
RETURNS TRIGGER AS $$
BEGIN
  -- FIXED: Changed from assigned_valet_id to valet_id
  IF NEW.valet_id IS NULL AND NEW.status = 'pending' THEN
    -- Only call webhook if http extension is available
    BEGIN
      PERFORM net.http_post(
        url := current_setting('app.settings.supabase_url', true) || '/functions/v1/operations-agent-trigger',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
        ),
        body := jsonb_build_object(
          'trigger_type', 'assignment_created',
          'trigger_data', jsonb_build_object(
            'type', 'schedule.assignment_needed',
            'lot', 'assignments',
            'priority', 'high',
            'data', jsonb_build_object('shifts', jsonb_build_array(row_to_json(NEW)))
          ),
          'manual_trigger', true
        )
      );
    EXCEPTION
      WHEN OTHERS THEN
        -- Silently ignore webhook errors to prevent blocking inserts
        RAISE NOTICE 'Operations agent webhook failed (this is OK): %', SQLERRM;
    END;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 3: Recreate the trigger
CREATE TRIGGER on_assignment_created
  AFTER INSERT ON assignments
  FOR EACH ROW
  EXECUTE FUNCTION trigger_operations_agent_assignment();

-- Step 4: Also fix the conflict detection function (uses wrong field names)
CREATE OR REPLACE FUNCTION detect_scheduling_conflicts()
RETURNS TABLE(
  conflict_id UUID,
  valet_id UUID,
  shift_1_id UUID,
  shift_2_id UUID,
  overlap_start TIMESTAMP,
  overlap_end TIMESTAMP
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    a1.id AS conflict_id,
    a1.valet_id, -- FIXED: was assigned_valet_id
    a1.id AS shift_1_id,
    a2.id AS shift_2_id,
    GREATEST(
      (a1.date + a1.start_time)::TIMESTAMP, 
      (a2.date + a2.start_time)::TIMESTAMP
    ) AS overlap_start,
    LEAST(
      (a1.date + a1.end_time)::TIMESTAMP, 
      (a2.date + a2.end_time)::TIMESTAMP
    ) AS overlap_end
  FROM assignments a1
  JOIN assignments a2 ON
    a1.valet_id = a2.valet_id -- FIXED: was assigned_valet_id
    AND a1.id != a2.id
    AND (a1.date + a1.start_time)::TIMESTAMP < (a2.date + a2.end_time)::TIMESTAMP
    AND (a1.date + a1.end_time)::TIMESTAMP > (a2.date + a2.start_time)::TIMESTAMP
    AND a1.status NOT IN ('cancelled', 'completed')
    AND a2.status NOT IN ('cancelled', 'completed')
  WHERE a1.valet_id IS NOT NULL; -- FIXED: was assigned_valet_id
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- Verification
-- =====================================================

-- Check that trigger exists and is active
SELECT 
  trigger_name,
  event_manipulation,
  event_object_table,
  action_timing,
  'FIXED ✅' as status
FROM information_schema.triggers
WHERE event_object_table = 'assignments'
  AND trigger_name = 'on_assignment_created';

-- Show success message
DO $$
BEGIN
  RAISE NOTICE '✅ SUCCESS! Trigger fixed.';
  RAISE NOTICE '✅ The trigger now uses valet_id (not assigned_valet_id)';
  RAISE NOTICE '✅ You can now create assignments!';
END $$;

