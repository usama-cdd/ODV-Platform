-- Create radio-audio storage bucket
-- Run this in Supabase SQL Editor

-- Create storage bucket for audio files
INSERT INTO storage.buckets (id, name, public) 
VALUES ('radio-audio', 'radio-audio', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for audio files
CREATE POLICY "Users can upload audio files" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'radio-audio' AND auth.role() = 'authenticated');

CREATE POLICY "Users can view audio files" ON storage.objects
  FOR SELECT USING (bucket_id = 'radio-audio');

-- Success message
SELECT 'Radio audio storage bucket created successfully! 🎵' as result;
