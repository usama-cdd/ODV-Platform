-- =====================================================
-- Fix ALL Assignment Triggers - Use Correct Field Name
-- =====================================================
-- Run this in your Supabase SQL Editor
-- This fixes ALL triggers and functions using wrong field names
-- Changes: assigned_valet_id → valet_id
-- Changes: shift_start/shift_end → start_time/end_time
-- =====================================================

-- ============================================================================
-- FIX 1: Assignment Creation Trigger
-- ============================================================================

DROP TRIGGER IF EXISTS on_assignment_created ON assignments;

CREATE OR REPLACE FUNCTION trigger_operations_agent_assignment()
RETURNS TRIGGER AS $$
BEGIN
  -- Only trigger if assignment is unassigned
  -- FIXED: Changed from assigned_valet_id to valet_id
  IF NEW.valet_id IS NULL AND NEW.status = 'pending' THEN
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
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_assignment_created
  AFTER INSERT ON assignments
  FOR EACH ROW
  EXECUTE FUNCTION trigger_operations_agent_assignment();

COMMENT ON FUNCTION trigger_operations_agent_assignment IS 'Fires OperationsAgent when new assignment created without valet (uses valet_id field)';

-- ============================================================================
-- FIX 2: Detect Scheduling Conflicts Function
-- ============================================================================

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
    a1.valet_id, -- FIXED: Changed from assigned_valet_id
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
    a1.valet_id = a2.valet_id -- FIXED: Changed from assigned_valet_id
    AND a1.id != a2.id
    -- Check if date + time ranges overlap
    AND (a1.date + a1.start_time)::TIMESTAMP < (a2.date + a2.end_time)::TIMESTAMP
    AND (a1.date + a1.end_time)::TIMESTAMP > (a2.date + a2.start_time)::TIMESTAMP
    AND a1.status NOT IN ('cancelled', 'completed')
    AND a2.status NOT IN ('cancelled', 'completed')
  WHERE a1.valet_id IS NOT NULL; -- FIXED: Changed from assigned_valet_id
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION detect_scheduling_conflicts IS 'Detects scheduling conflicts for valets (uses valet_id and date+time fields)';

-- ============================================================================
-- Verification Queries
-- ============================================================================

-- Check the trigger exists
SELECT 
  trigger_name,
  event_manipulation,
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE event_object_table = 'assignments'
AND trigger_name = 'on_assignment_created';

-- Check the function exists
SELECT 
  routine_name,
  routine_type,
  data_type
FROM information_schema.routines
WHERE routine_schema = 'public'
AND routine_name IN ('trigger_operations_agent_assignment', 'detect_scheduling_conflicts');

-- Test conflict detection (should return empty if no conflicts)
SELECT * FROM detect_scheduling_conflicts() LIMIT 5;

