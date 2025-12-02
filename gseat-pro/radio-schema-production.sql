-- Real Rap Radio Production Schema
-- Copy and paste this entire script into Supabase SQL Editor
-- Project: https://supabase.com/dashboard/project/bmmfmmdpphbndezgugtx

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Radio Channels Table
CREATE TABLE IF NOT EXISTS radio_channels (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  type VARCHAR(20) NOT NULL CHECK (type IN ('general', 'location', 'management', 'emergency', 'team')),
  icon VARCHAR(50) DEFAULT 'radio',
  created_by UUID,
  member_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  priority BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Radio Messages Table
CREATE TABLE IF NOT EXISTS radio_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  channel_id UUID REFERENCES radio_channels(id) ON DELETE CASCADE,
  conversation_id UUID, -- For direct messages
  sender_id UUID NOT NULL,
  type VARCHAR(20) DEFAULT 'voice' CHECK (type IN ('voice', 'text', 'system')),
  content TEXT,
  audio_url TEXT,
  duration INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Radio Conversations Table (for DMs)
CREATE TABLE IF NOT EXISTS radio_conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  participant_ids UUID[] NOT NULL,
  last_activity TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Radio Conversation Participants Table
CREATE TABLE IF NOT EXISTS radio_conversation_participants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID REFERENCES radio_conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(conversation_id, user_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_radio_channels_active ON radio_channels(is_active);
CREATE INDEX IF NOT EXISTS idx_radio_channels_type ON radio_channels(type);
CREATE INDEX IF NOT EXISTS idx_radio_messages_channel ON radio_messages(channel_id);
CREATE INDEX IF NOT EXISTS idx_radio_messages_conversation ON radio_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_radio_messages_sender ON radio_messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_radio_messages_created ON radio_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_radio_conversations_participants ON radio_conversations USING GIN(participant_ids);

-- Enable Row Level Security
ALTER TABLE radio_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE radio_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE radio_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE radio_conversation_participants ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Users can view active channels" ON radio_channels;
DROP POLICY IF EXISTS "Authenticated users can create channels" ON radio_channels;
DROP POLICY IF EXISTS "Channel creators can update their channels" ON radio_channels;
DROP POLICY IF EXISTS "Users can view messages in channels they have access to" ON radio_messages;
DROP POLICY IF EXISTS "Authenticated users can send messages" ON radio_messages;
DROP POLICY IF EXISTS "Users can view their conversations" ON radio_conversations;
DROP POLICY IF EXISTS "Users can create conversations" ON radio_conversations;
DROP POLICY IF EXISTS "Users can view conversation participants" ON radio_conversation_participants;

-- RLS Policies for radio_channels
CREATE POLICY "Users can view active channels" ON radio_channels
  FOR SELECT USING (is_active = true);

CREATE POLICY "Authenticated users can create channels" ON radio_channels
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Channel creators can update their channels" ON radio_channels
  FOR UPDATE USING (auth.uid() = created_by);

-- RLS Policies for radio_messages
CREATE POLICY "Users can view messages in channels they have access to" ON radio_messages
  FOR SELECT USING (
    channel_id IS NOT NULL OR 
    (conversation_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM radio_conversation_participants 
      WHERE conversation_id = radio_messages.conversation_id 
      AND user_id = auth.uid()
    ))
  );

CREATE POLICY "Authenticated users can send messages" ON radio_messages
  FOR INSERT WITH CHECK (auth.uid() = sender_id);

-- RLS Policies for radio_conversations
CREATE POLICY "Users can view their conversations" ON radio_conversations
  FOR SELECT USING (auth.uid() = ANY(participant_ids));

CREATE POLICY "Users can create conversations" ON radio_conversations
  FOR INSERT WITH CHECK (auth.uid() = ANY(participant_ids));

-- RLS Policies for radio_conversation_participants
CREATE POLICY "Users can view conversation participants" ON radio_conversation_participants
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM radio_conversations 
      WHERE id = conversation_id 
      AND auth.uid() = ANY(participant_ids)
    )
  );

-- Insert default channels (only if they don't exist)
INSERT INTO radio_channels (name, description, type, icon, priority) 
SELECT 'General', 'Company-wide announcements', 'general', 'radio', false
WHERE NOT EXISTS (SELECT 1 FROM radio_channels WHERE name = 'General');

INSERT INTO radio_channels (name, description, type, icon, priority) 
SELECT 'Emergency', 'Emergency communications only', 'emergency', 'warning', true
WHERE NOT EXISTS (SELECT 1 FROM radio_channels WHERE name = 'Emergency');

-- Create storage bucket for audio files
INSERT INTO storage.buckets (id, name, public) 
SELECT 'radio-audio', 'radio-audio', true
WHERE NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'radio-audio');

-- Drop existing storage policies if they exist
DROP POLICY IF EXISTS "Users can upload audio files" ON storage.objects;
DROP POLICY IF EXISTS "Users can view audio files" ON storage.objects;

-- Storage policies for audio files
CREATE POLICY "Users can upload audio files" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'radio-audio' AND auth.role() = 'authenticated');

CREATE POLICY "Users can view audio files" ON storage.objects
  FOR SELECT USING (bucket_id = 'radio-audio');

-- Enable realtime for all tables (ignore errors if already added)
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE radio_channels;
  EXCEPTION WHEN duplicate_object THEN
    -- Table already added to publication
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE radio_messages;
  EXCEPTION WHEN duplicate_object THEN
    -- Table already added to publication
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE radio_conversations;
  EXCEPTION WHEN duplicate_object THEN
    -- Table already added to publication
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE radio_conversation_participants;
  EXCEPTION WHEN duplicate_object THEN
    -- Table already added to publication
  END;
END $$;

-- Success message
SELECT 'Real Rap Radio schema deployed successfully! 🎙️' as deployment_status;
