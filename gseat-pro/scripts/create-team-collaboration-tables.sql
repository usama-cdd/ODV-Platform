-- Team Collaboration Tables for GSEAT Pro
-- Creates tables for favorite valets, team notifications, and assignment team members

-- Table: favorite_valets
-- Stores valet's favorite teammates for collaboration preferences
CREATE TABLE IF NOT EXISTS favorite_valets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  valet_id UUID NOT NULL REFERENCES valets(id) ON DELETE CASCADE,
  favorite_valet_id UUID NOT NULL REFERENCES valets(id) ON DELETE CASCADE,
  notes TEXT,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Prevent duplicate favorites
  UNIQUE(valet_id, favorite_valet_id),
  
  -- Prevent self-favoriting
  CHECK (valet_id != favorite_valet_id)
);

-- Table: assignment_team_members
-- Tracks which valets are working together on assignments
CREATE TABLE IF NOT EXISTS assignment_team_members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  valet_id UUID NOT NULL REFERENCES valets(id) ON DELETE CASCADE,
  role VARCHAR(50) DEFAULT 'team_member', -- 'lead', 'team_member', 'support'
  active BOOLEAN DEFAULT true,
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  left_at TIMESTAMP WITH TIME ZONE,
  
  -- Prevent duplicate team memberships
  UNIQUE(assignment_id, valet_id)
);

-- Table: team_notifications
-- Stores notifications about team collaboration events
CREATE TABLE IF NOT EXISTS team_notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  valet_id UUID NOT NULL REFERENCES valets(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL, -- 'favorite_online', 'favorite_assignment_available', 'team_shift_starting'
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  data JSONB, -- Additional notification data
  read BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '7 days')
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_favorite_valets_valet_id ON favorite_valets(valet_id) WHERE active = true;
CREATE INDEX IF NOT EXISTS idx_favorite_valets_favorite_id ON favorite_valets(favorite_valet_id) WHERE active = true;
CREATE INDEX IF NOT EXISTS idx_assignment_team_members_assignment ON assignment_team_members(assignment_id) WHERE active = true;
CREATE INDEX IF NOT EXISTS idx_assignment_team_members_valet ON assignment_team_members(valet_id) WHERE active = true;
CREATE INDEX IF NOT EXISTS idx_team_notifications_valet_unread ON team_notifications(valet_id) WHERE read = false;
CREATE INDEX IF NOT EXISTS idx_team_notifications_created ON team_notifications(created_at);

-- RLS Policies
ALTER TABLE favorite_valets ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignment_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_notifications ENABLE ROW LEVEL SECURITY;

-- Favorite valets policies
CREATE POLICY "Valets can view their own favorites" ON favorite_valets
  FOR SELECT USING (
    valet_id IN (
      SELECT id FROM valets WHERE auth_user_id = auth.uid()
    )
  );

CREATE POLICY "Valets can manage their own favorites" ON favorite_valets
  FOR ALL USING (
    valet_id IN (
      SELECT id FROM valets WHERE auth_user_id = auth.uid()
    )
  );

-- Assignment team members policies
CREATE POLICY "Team members can view assignment teams" ON assignment_team_members
  FOR SELECT USING (
    valet_id IN (
      SELECT id FROM valets WHERE auth_user_id = auth.uid()
    ) OR
    assignment_id IN (
      SELECT id FROM assignments WHERE valet_id IN (
        SELECT id FROM valets WHERE auth_user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Valets can join/leave teams" ON assignment_team_members
  FOR ALL USING (
    valet_id IN (
      SELECT id FROM valets WHERE auth_user_id = auth.uid()
    )
  );

-- Team notifications policies
CREATE POLICY "Valets can view their own notifications" ON team_notifications
  FOR SELECT USING (
    valet_id IN (
      SELECT id FROM valets WHERE auth_user_id = auth.uid()
    )
  );

CREATE POLICY "Valets can update their own notifications" ON team_notifications
  FOR UPDATE USING (
    valet_id IN (
      SELECT id FROM valets WHERE auth_user_id = auth.uid()
    )
  );

-- Functions for automatic updates
CREATE OR REPLACE FUNCTION update_favorite_valets_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_favorite_valets_updated_at
  BEFORE UPDATE ON favorite_valets
  FOR EACH ROW
  EXECUTE FUNCTION update_favorite_valets_updated_at();

-- Function to clean up expired notifications
CREATE OR REPLACE FUNCTION cleanup_expired_notifications()
RETURNS void AS $$
BEGIN
  DELETE FROM team_notifications 
  WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Sample data for testing (optional)
-- INSERT INTO favorite_valets (valet_id, favorite_valet_id, notes) VALUES
-- ('valet-1-uuid', 'valet-2-uuid', 'Great teammate, always reliable'),
-- ('valet-1-uuid', 'valet-3-uuid', 'Fun to work with, good energy');

COMMENT ON TABLE favorite_valets IS 'Stores valet favorite teammate preferences for collaboration';
COMMENT ON TABLE assignment_team_members IS 'Tracks team composition for assignments';
COMMENT ON TABLE team_notifications IS 'Team collaboration notifications and alerts';

-- Grant permissions
GRANT ALL ON favorite_valets TO authenticated;
GRANT ALL ON assignment_team_members TO authenticated;
GRANT ALL ON team_notifications TO authenticated;
