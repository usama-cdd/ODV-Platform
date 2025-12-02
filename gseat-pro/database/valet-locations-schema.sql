-- Valet Location Tracking for Snap Map Feature
-- Run this in your Supabase SQL editor

-- Table for real-time valet locations
CREATE TABLE IF NOT EXISTS valet_locations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  valet_id UUID NOT NULL,
  latitude DECIMAL(10, 8) NOT NULL,
  longitude DECIMAL(11, 8) NOT NULL,
  accuracy DECIMAL(8, 2), -- GPS accuracy in meters
  heading DECIMAL(5, 2), -- Direction valet is facing (0-360 degrees)
  speed DECIMAL(5, 2), -- Speed in km/h
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'on_break', 'off_duty')),
  location_name TEXT, -- e.g., "Downtown Hotel", "Parking Lot A"
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- Foreign key to valets table
  CONSTRAINT fk_valet FOREIGN KEY (valet_id) REFERENCES valets(id) ON DELETE CASCADE
);

-- Index for fast location queries
CREATE INDEX IF NOT EXISTS idx_valet_locations_valet_id ON valet_locations(valet_id);
CREATE INDEX IF NOT EXISTS idx_valet_locations_updated_at ON valet_locations(updated_at);
CREATE INDEX IF NOT EXISTS idx_valet_locations_status ON valet_locations(status);

-- Geospatial index for proximity queries
CREATE INDEX IF NOT EXISTS idx_valet_locations_coordinates ON valet_locations USING GIST (
  ST_Point(longitude::double precision, latitude::double precision)
);

-- RLS (Row Level Security) policies
ALTER TABLE valet_locations ENABLE ROW LEVEL SECURITY;

-- Policy: Valets can only see active team members' locations
CREATE POLICY "Valets can view team locations" ON valet_locations
  FOR SELECT USING (
    status = 'active' AND
    updated_at > NOW() - INTERVAL '30 minutes' -- Only show recent locations
  );

-- Policy: Valets can only update their own location
CREATE POLICY "Valets can update own location" ON valet_locations
  FOR ALL USING (
    auth.uid()::uuid = valet_id OR
    EXISTS (
      SELECT 1 FROM valets
      WHERE valets.user_id = auth.uid()
      AND valets.id = valet_locations.valet_id
    )
  );

-- Function to automatically delete old location records
CREATE OR REPLACE FUNCTION cleanup_old_locations()
RETURNS void AS $$
BEGIN
  DELETE FROM valet_locations
  WHERE updated_at < NOW() - INTERVAL '24 hours';
END;
$$ LANGUAGE plpgsql;

-- Schedule cleanup to run every hour
SELECT cron.schedule('cleanup-old-locations', '0 * * * *', 'SELECT cleanup_old_locations();');

-- Real-time subscription setup
ALTER PUBLICATION supabase_realtime ADD TABLE valet_locations;

COMMENT ON TABLE valet_locations IS 'Real-time valet location tracking for Snap Map feature';