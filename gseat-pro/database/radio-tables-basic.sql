-- Basic Radio Tables for RealRap Radio APK
-- Run this in Supabase SQL Editor for immediate functionality

-- Radio Messages Table
CREATE TABLE IF NOT EXISTS radio_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  channel_id UUID,
  conversation_id UUID,
  type TEXT DEFAULT 'voice' CHECK (type IN ('voice', 'text')),
  content TEXT,
  audio_url TEXT,
  duration INTEGER DEFAULT 0,
  is_real_time BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Radio Channels Table
CREATE TABLE IF NOT EXISTS radio_channels (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  type TEXT DEFAULT 'general' CHECK (type IN ('general', 'location', 'management', 'emergency', 'team')),
  location TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Radio Channel Members Table
CREATE TABLE IF NOT EXISTS radio_channel_members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  channel_id UUID REFERENCES radio_channels(id) ON DELETE CASCADE,
  valet_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(channel_id, valet_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_radio_messages_channel_id ON radio_messages(channel_id);
CREATE INDEX IF NOT EXISTS idx_radio_messages_conversation_id ON radio_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_radio_messages_sender_id ON radio_messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_radio_messages_created_at ON radio_messages(created_at);
CREATE INDEX IF NOT EXISTS idx_radio_channels_type ON radio_channels(type);
CREATE INDEX IF NOT EXISTS idx_radio_channels_location ON radio_channels(location);
CREATE INDEX IF NOT EXISTS idx_radio_channel_members_channel_id ON radio_channel_members(channel_id);
CREATE INDEX IF NOT EXISTS idx_radio_channel_members_valet_id ON radio_channel_members(valet_id);

-- RLS Policies for Security
ALTER TABLE radio_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE radio_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE radio_channel_members ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read all radio messages
CREATE POLICY "Authenticated users can view radio messages" ON radio_messages
  FOR SELECT TO authenticated USING (true);

-- Allow authenticated users to insert their own messages
CREATE POLICY "Users can insert their own radio messages" ON radio_messages
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = sender_id);

-- Allow authenticated users to view all channels
CREATE POLICY "Authenticated users can view radio channels" ON radio_channels
  FOR SELECT TO authenticated USING (true);

-- Allow authenticated users to view channel members
CREATE POLICY "Authenticated users can view channel members" ON radio_channel_members
  FOR SELECT TO authenticated USING (true);

-- Allow authenticated users to join channels
CREATE POLICY "Users can join radio channels" ON radio_channel_members
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = valet_id);

-- Allow users to update their own channel membership
CREATE POLICY "Users can update their own channel membership" ON radio_channel_members
  FOR UPDATE TO authenticated USING (auth.uid() = valet_id);

-- Insert default system channels
INSERT INTO radio_channels (id, name, description, type, is_active) VALUES
  ('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'Council', 'Leadership and management discussions', 'management', true),
  ('b2c3d4e5-f6g7-8901-bcde-f12345678901', 'RoundTable', 'Team discussions and collaboration', 'team', true),
  ('c3d4e5f6-g7h8-9012-cdef-123456789012', 'ODVCentral', 'Company-wide announcements and updates', 'general', true),
  ('d4e5f6g7-h8i9-0123-def1-234567890123', 'Emergencies', 'Emergency communications only', 'emergency', true)
ON CONFLICT (id) DO NOTHING;

-- Enable real-time subscriptions
ALTER PUBLICATION supabase_realtime ADD TABLE radio_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE radio_channels;
ALTER PUBLICATION supabase_realtime ADD TABLE radio_channel_members;

-- Success message
SELECT 'RealRap Radio basic tables created successfully!' as status;
