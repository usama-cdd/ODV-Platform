-- =====================================================
-- Fix Assignment Trigger - Use Correct Field Name
-- =====================================================
-- Run this in your Supabase SQL Editor
-- This fixes the trigger that's using the wrong field name

-- Drop the old trigger first
DROP TRIGGER IF EXISTS on_assignment_created ON assignments;

-- Update the function to use the correct field name (valet_id instead of assigned_valet_id)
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

-- Recreate the trigger
CREATE TRIGGER on_assignment_created
  AFTER INSERT ON assignments
  FOR EACH ROW
  EXECUTE FUNCTION trigger_operations_agent_assignment();

-- Add a comment
COMMENT ON FUNCTION trigger_operations_agent_assignment IS 'Fires OperationsAgent when new assignment created without valet (uses valet_id field)';

-- Verify the fix
SELECT 
  trigger_name,
  event_manipulation,
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE event_object_table = 'assignments'
AND trigger_name = 'on_assignment_created';

