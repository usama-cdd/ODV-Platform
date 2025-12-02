-- =====================================================
-- Fix Locations Without Client IDs
-- =====================================================
-- Run this in your Supabase SQL Editor
-- This script helps you link locations to clients

-- Step 1: See which locations don't have clients
SELECT 
  id,
  location_name,
  city,
  state,
  client_id,
  status
FROM locations
WHERE status = 'active'
ORDER BY location_name;

-- Step 2: See available clients
SELECT 
  id,
  name,
  display_name,
  slug,
  status
FROM clients
WHERE status = 'active'
ORDER BY name;

-- =====================================================
-- OPTION A: Link ALL locations to a single default client
-- =====================================================
-- Uncomment and run this if you want one client for all locations

/*
-- First, make sure you have at least one client
-- If not, create a default one:
INSERT INTO clients (name, slug, display_name, status, type)
VALUES ('Default Client', 'default-client', 'Default Client', 'active', 'standard')
ON CONFLICT (slug) DO NOTHING
RETURNING id, name;

-- Then link all locations without a client to this default client
UPDATE locations
SET client_id = (SELECT id FROM clients WHERE slug = 'default-client' LIMIT 1)
WHERE client_id IS NULL;
*/

-- =====================================================
-- OPTION B: Link specific locations to specific clients
-- =====================================================
-- Use this to manually link each location to the right client

/*
-- Example: Link specific location to specific client
UPDATE locations
SET client_id = 'CLIENT_UUID_HERE'
WHERE location_name = 'LOCATION_NAME_HERE';

-- Replace CLIENT_UUID_HERE with actual client ID from Step 2
-- Replace LOCATION_NAME_HERE with actual location name from Step 1
*/

-- =====================================================
-- OPTION C: Create clients based on location names
-- =====================================================
-- Useful if each location should have its own client

/*
-- This creates a client for each location and links them
DO $$
DECLARE
  loc RECORD;
  new_client_id UUID;
BEGIN
  FOR loc IN 
    SELECT id, location_name, city, state 
    FROM locations 
    WHERE client_id IS NULL AND status = 'active'
  LOOP
    -- Create client with location name
    INSERT INTO clients (
      name,
      slug,
      display_name,
      status,
      type,
      city,
      state
    )
    VALUES (
      loc.location_name,
      lower(replace(loc.location_name, ' ', '-')),
      loc.location_name,
      'active',
      'standard',
      loc.city,
      loc.state
    )
    ON CONFLICT (slug) DO UPDATE 
    SET name = EXCLUDED.name
    RETURNING id INTO new_client_id;
    
    -- Link location to new client
    UPDATE locations
    SET client_id = new_client_id
    WHERE id = loc.id;
    
    RAISE NOTICE 'Created client and linked location: %', loc.location_name;
  END LOOP;
END $$;
*/

-- =====================================================
-- Verify the fix
-- =====================================================
-- Run this to confirm all active locations now have clients
SELECT 
  l.location_name,
  c.name as client_name,
  l.status,
  l.client_id
FROM locations l
LEFT JOIN clients c ON c.id = l.client_id
WHERE l.status = 'active'
ORDER BY l.location_name;

-- Count locations without clients
SELECT 
  COUNT(*) as locations_without_clients
FROM locations
WHERE status = 'active' 
AND client_id IS NULL;

