import {Platform} from 'react-native';
import {supabase} from '../../lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PushNotification, {Importance} from 'react-native-push-notification';

class RadioService {
  constructor() {
    this.activeChannels = new Map();
    this.presenceSubscriptions = new Map();
    this.messageSubscriptions = new Map();
    this.voiceQueue = [];
    this.currentUser = null;
    this.notificationsConfigured = false;
    this.notificationChannelId = 'gseat-radio-alerts';
    this.init();
  }

  async init() {
    await this.loadUser();
    await this.setupNotifications();
  }

  async loadUser() {
    try {
      const userData = await AsyncStorage.getItem('user');
      if (userData) {
        this.currentUser = JSON.parse(userData);
      }
    } catch (error) {
      console.error('Error loading user:', error);
    }
  }

  async setupNotifications() {
    if (this.notificationsConfigured) {
      return;
    }

    PushNotification.configure({
      onNotification: notification => {
        if (typeof notification.finish === 'function') {
          try {
            notification.finish();
          } catch (error) {
            console.debug('Notification finish error', error);
          }
        }
      },
      popInitialNotification: true,
      requestPermissions: Platform.OS === 'ios',
    });

    PushNotification.createChannel(
      {
        channelId: this.notificationChannelId,
        channelName: 'Radio Alerts',
        channelDescription: 'Critical updates for radio communications',
        importance: Importance.HIGH,
        soundName: 'default',
        vibrate: true,
      },
      created => {
        console.debug('Radio notification channel ready:', created);
      },
    );

    this.notificationsConfigured = true;
  }

  async createChannel(channelData) {
    try {
      const { data, error } = await supabase
        .from('radio_channels')
        .insert([{
          ...channelData,
          created_by: this.currentUser?.id,
          created_at: new Date().toISOString(),
          member_count: 1
        }])
        .select()
        .single();

      if (error) throw error;

      await this.joinChannelPresence(data.id);
      return { success: true, channel: data };
    } catch (error) {
      console.error('Error creating channel:', error);
      return { success: false, error: error.message };
    }
  }

  async joinChannelPresence(channelId) {
    if (!this.currentUser) return;

    try {
      const channel = supabase.channel(`channel_${channelId}`);
      
      channel
        .on('presence', { event: 'sync' }, () => {
          const state = channel.presenceState();
          this.activeChannels.set(channelId, Object.keys(state).length);
        })
        .on('presence', { event: 'join' }, ({ key, newPresences }) => {
          const count = this.activeChannels.get(channelId) || 0;
          this.activeChannels.set(channelId, count + 1);
        })
        .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
          const count = this.activeChannels.get(channelId) || 0;
          this.activeChannels.set(channelId, Math.max(0, count - 1));
        })
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await channel.track({
              user_id: this.currentUser.id,
              user_name: this.currentUser.name || this.currentUser.email,
              joined_at: new Date().toISOString()
            });
          }
        });

      this.presenceSubscriptions.set(channelId, channel);
    } catch (error) {
      console.error('Error joining channel presence:', error);
    }
  }

  async leaveChannelPresence(channelId) {
    const channel = this.presenceSubscriptions.get(channelId);
    if (channel) {
      await channel.unsubscribe();
      this.presenceSubscriptions.delete(channelId);
      this.activeChannels.delete(channelId);
    }
  }

  async subscribeToMessages(channelId, onMessage) {
    const subscription = supabase
      .channel(`messages_${channelId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'radio_messages',
        filter: `channel_id=eq.${channelId}`
      }, (payload) => {
        onMessage(payload.new);
      })
      .subscribe();

    this.messageSubscriptions.set(channelId, subscription);
    return subscription;
  }

  async sendVoiceMessage(channelId, audioBlob, duration = 0) {
    try {
      const fileName = `voice_${Date.now()}_${this.currentUser?.id}.m4a`;
      
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('radio-audio')
        .upload(fileName, audioBlob, {
          contentType: 'audio/m4a',
          cacheControl: '3600'
        });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('radio-audio')
        .getPublicUrl(fileName);

      const { data, error } = await supabase
        .from('radio_messages')
        .insert([{
          channel_id: channelId,
          sender_id: this.currentUser?.id,
          type: 'voice',
          audio_url: publicUrl,
          duration,
          created_at: new Date().toISOString()
        }])
        .select()
        .single();

      if (error) throw error;

      return { success: true, message: data };
    } catch (error) {
      console.error('Error sending voice message:', error);
      return { success: false, error: error.message };
    }
  }

  async sendTextMessage(channelId, content) {
    try {
      const { data, error } = await supabase
        .from('radio_messages')
        .insert([{
          channel_id: channelId,
          sender_id: this.currentUser?.id,
          type: 'text',
          content,
          created_at: new Date().toISOString()
        }])
        .select()
        .single();

      if (error) throw error;

      return { success: true, message: data };
    } catch (error) {
      console.error('Error sending text message:', error);
      return { success: false, error: error.message };
    }
  }

  async createDirectConversation(participantIds) {
    try {
      const sortedIds = [this.currentUser?.id, ...participantIds].sort();
      
      const { data: existing } = await supabase
        .from('radio_conversations')
        .select('*')
        .contains('participant_ids', sortedIds)
        .single();

      if (existing) {
        return { success: true, conversation: existing };
      }

      const { data, error } = await supabase
        .from('radio_conversations')
        .insert([{
          participant_ids: sortedIds,
          created_by: this.currentUser?.id,
          created_at: new Date().toISOString(),
          last_activity: new Date().toISOString()
        }])
        .select()
        .single();

      if (error) throw error;

      for (const participantId of sortedIds) {
        await supabase
          .from('radio_conversation_participants')
          .insert([{
            conversation_id: data.id,
            user_id: participantId,
            joined_at: new Date().toISOString()
          }]);
      }

      return { success: true, conversation: data };
    } catch (error) {
      console.error('Error creating conversation:', error);
      return { success: false, error: error.message };
    }
  }

  async loadChannelHistory(channelId, limit = 100) {
    try {
      const { data, error } = await supabase
        .from('radio_messages')
        .select(`
          *,
          sender:sender_id(id, name, email)
        `)
        .eq('channel_id', channelId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return { success: true, messages: data.reverse() };
    } catch (error) {
      console.error('Error loading channel history:', error);
      return { success: false, error: error.message };
    }
  }

  async markAsRead(channelId) {
    try {
      await AsyncStorage.setItem(
        `lastRead_channel_${channelId}`,
        new Date().toISOString()
      );
      return { success: true };
    } catch (error) {
      console.error('Error marking as read:', error);
      return { success: false, error: error.message };
    }
  }

  async getUnreadCount(channelId) {
    try {
      const lastRead = await AsyncStorage.getItem(`lastRead_channel_${channelId}`);
      
      const { count, error } = await supabase
        .from('radio_messages')
        .select('*', { count: 'exact', head: true })
        .eq('channel_id', channelId)
        .gt('created_at', lastRead || new Date(0).toISOString());

      if (error) throw error;

      return { success: true, count };
    } catch (error) {
      console.error('Error getting unread count:', error);
      return { success: false, count: 0 };
    }
  }

  async searchChannels(query) {
    try {
      const { data, error } = await supabase
        .from('radio_channels')
        .select('*')
        .or(`name.ilike.%${query}%,description.ilike.%${query}%`)
        .limit(20);

      if (error) throw error;

      return { success: true, channels: data };
    } catch (error) {
      console.error('Error searching channels:', error);
      return { success: false, channels: [] };
    }
  }

  async searchUsers(query) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, name, email, avatar_url')
        .or(`name.ilike.%${query}%,email.ilike.%${query}%`)
        .limit(20);

      if (error) throw error;

      return { success: true, users: data };
    } catch (error) {
      console.error('Error searching users:', error);
      return { success: false, users: [] };
    }
  }

  async updateChannelSettings(channelId, settings) {
    try {
      const { data, error } = await supabase
        .from('radio_channels')
        .update(settings)
        .eq('id', channelId)
        .select()
        .single();

      if (error) throw error;

      return { success: true, channel: data };
    } catch (error) {
      console.error('Error updating channel settings:', error);
      return { success: false, error: error.message };
    }
  }

  async deleteChannel(channelId) {
    try {
      if (this.currentUser?.role !== 'admin' && this.currentUser?.role !== 'manager') {
        throw new Error('Insufficient permissions to delete channel');
      }

      const { error } = await supabase
        .from('radio_channels')
        .delete()
        .eq('id', channelId);

      if (error) throw error;

      await this.leaveChannelPresence(channelId);
      
      const messageSubscription = this.messageSubscriptions.get(channelId);
      if (messageSubscription) {
        await messageSubscription.unsubscribe();
        this.messageSubscriptions.delete(channelId);
      }

      return { success: true };
    } catch (error) {
      console.error('Error deleting channel:', error);
      return { success: false, error: error.message };
    }
  }

  async sendEmergencyBroadcast(message, locationId = null) {
    try {
      const broadcastData = {
        channel_id: 'emergency',
        sender_id: this.currentUser?.id,
        type: 'emergency',
        content: message,
        priority: true,
        location_id: locationId,
        created_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('radio_messages')
        .insert([broadcastData])
        .select()
        .single();

      if (error) throw error;

      PushNotification.localNotification({
        channelId: this.notificationChannelId,
        title: '🚨 EMERGENCY BROADCAST',
        message,
        playSound: true,
        soundName: 'default',
        importance: Importance.HIGH,
        priority: 'high',
        allowWhileIdle: true,
      });

      return { success: true, broadcast: data };
    } catch (error) {
      console.error('Error sending emergency broadcast:', error);
      return { success: false, error: error.message };
    }
  }

  async getActiveUsers(channelId = null) {
    try {
      if (channelId) {
        const channel = this.presenceSubscriptions.get(channelId);
        if (channel) {
          const state = channel.presenceState();
          return { success: true, users: Object.values(state).flat() };
        }
      }

      const allUsers = [];
      for (const [id, channel] of this.presenceSubscriptions) {
        const state = channel.presenceState();
        allUsers.push(...Object.values(state).flat());
      }

      const uniqueUsers = Array.from(
        new Map(allUsers.map(user => [user.user_id, user])).values()
      );

      return { success: true, users: uniqueUsers };
    } catch (error) {
      console.error('Error getting active users:', error);
      return { success: false, users: [] };
    }
  }

  async cleanup() {
    for (const [id, channel] of this.presenceSubscriptions) {
      await channel.unsubscribe();
    }
    this.presenceSubscriptions.clear();

    for (const [id, subscription] of this.messageSubscriptions) {
      await subscription.unsubscribe();
    }
    this.messageSubscriptions.clear();

    this.activeChannels.clear();
    this.voiceQueue = [];
  }
}

export default new RadioService();
