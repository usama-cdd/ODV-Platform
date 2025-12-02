import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import AudioService from '../../services/voice/AudioService';
import {useTheme} from '../../contexts/ThemeContext';
import logger from '../../utils/logger/LoggerService.js';

/**
 * TransmissionPlayer - Component for playing voice transmissions in the radio interface
 */
const TransmissionPlayer = ({transmission, onPlayComplete}) => {
  const {colors} = useTheme();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [playbackError, setPlaybackError] = useState(null);

  const handlePlay = async () => {
    if (isPlaying) {
      // Stop playback
      AudioService.stopPlayback();
      setIsPlaying(false);
      return;
    }

    if (!transmission.audioUrl) {
      setPlaybackError('No audio available');
      return;
    }

    try {
      setIsLoading(true);
      setPlaybackError(null);

      // Play the transmission
      await AudioService.playAudio(transmission.audioUrl);
      setIsPlaying(true);

      // Auto-stop after duration (with buffer)
      setTimeout(() => {
        setIsPlaying(false);
        if (onPlayComplete) {
          onPlayComplete(transmission.id);
        }
      }, (transmission.duration + 1) * 1000);
    } catch (error) {
      logger.error('Error playing transmission:', error);
      setPlaybackError('Failed to play audio');
      setIsPlaying(false);
    } finally {
      setIsLoading(false);
    }
  };

  // Format duration for display
  const formatDuration = seconds => {
    if (!seconds) {
      return '0:00';
    }
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Format timestamp
  const formatTime = timestamp => {
    if (!timestamp) {
      return '';
    }
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  return (
    <View style={[styles.container, {backgroundColor: colors.card}]}>
      <TouchableOpacity
        style={styles.playButton}
        onPress={handlePlay}
        disabled={isLoading}>
        {isLoading ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Icon
            name={isPlaying ? 'stop' : 'play'}
            size={24}
            color={colors.primary}
          />
        )}
      </TouchableOpacity>

      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.userName, {color: colors.text}]}>
            {transmission.userName}
          </Text>
          <Text style={[styles.timestamp, {color: colors.textSecondary}]}>
            {formatTime(transmission.timestamp)}
          </Text>
        </View>

        {transmission.transcription && (
          <Text style={[styles.transcription, {color: colors.textSecondary}]}>
            "{transmission.transcription}"
          </Text>
        )}

        <View style={styles.footer}>
          <Text style={[styles.duration, {color: colors.textSecondary}]}>
            {formatDuration(transmission.duration)}
          </Text>
          {playbackError && (
            <Text style={[styles.error, {color: colors.error}]}>
              {playbackError}
            </Text>
          )}
        </View>
      </View>

      {isPlaying && (
        <View
          style={[styles.playingIndicator, {backgroundColor: colors.primary}]}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: 12,
    marginVertical: 4,
    marginHorizontal: 8,
    borderRadius: 8,
    position: 'relative',
    overflow: 'hidden',
  },
  playButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  content: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  userName: {
    fontSize: 14,
    fontWeight: '600',
  },
  timestamp: {
    fontSize: 12,
  },
  transcription: {
    fontSize: 13,
    fontStyle: 'italic',
    marginBottom: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  duration: {
    fontSize: 12,
  },
  error: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  playingIndicator: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
  },
});

export default TransmissionPlayer;
