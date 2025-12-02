import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  ScrollView,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import QueueSyncEngine from '../../services/QueueSyncEngine';
import logger from '../../utils/logger/LoggerService.js';

/**
 * SyncStatusIndicator - Shows sync status and queue information
 * Provides visual feedback for offline functionality
 */
const SyncStatusIndicator = ({compact = false}) => {
  const [syncStatus, setSyncStatus] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSyncStatus();

    // Update every 5 seconds
    const interval = setInterval(loadSyncStatus, 5000);

    return () => clearInterval(interval);
  }, []);

  const loadSyncStatus = async () => {
    try {
      const status = await QueueSyncEngine.getSyncStatus();
      setSyncStatus(status);
    } catch (error) {
      logger.error('Failed to load sync status:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSyncNow = async () => {
    try {
      await QueueSyncEngine.syncNow();
      await loadSyncStatus();
    } catch (error) {
      logger.error('Manual sync failed:', error);
    }
  };

  const getStatusIcon = () => {
    if (loading || syncStatus?.syncInProgress) {
      return 'sync';
    }

    if (!syncStatus?.isOnline) {
      return 'cloud-offline';
    }

    const totalQueued = Object.values(syncStatus?.queues || {}).reduce(
      (sum, queue) => sum + (queue.count || 0),
      0,
    );

    if (totalQueued > 0) {
      return 'cloud-upload';
    }

    return 'cloud-done';
  };

  const getStatusColor = () => {
    if (loading || syncStatus?.syncInProgress) {
      return COLORS.warning;
    }

    if (!syncStatus?.isOnline) {
      return COLORS.error;
    }

    const totalQueued = Object.values(syncStatus?.queues || {}).reduce(
      (sum, queue) => sum + (queue.count || 0),
      0,
    );

    if (totalQueued > 0) {
      return COLORS.info;
    }

    return COLORS.success;
  };

  const getStatusText = () => {
    if (loading) {
      return 'Loading...';
    }
    if (syncStatus?.syncInProgress) {
      return 'Syncing...';
    }
    if (!syncStatus?.isOnline) {
      return 'Offline';
    }

    const totalQueued = Object.values(syncStatus?.queues || {}).reduce(
      (sum, queue) => sum + (queue.count || 0),
      0,
    );

    if (totalQueued > 0) {
      return `${totalQueued} queued`;
    }

    return 'Synced';
  };

  const renderQueueDetails = () => {
    if (!syncStatus?.queues) {
      return null;
    }

    return Object.entries(syncStatus.queues).map(([queueName, queue]) => (
      <View key={queueName} style={styles.queueRow}>
        <Text style={styles.queueName}>{queueName.toUpperCase()}</Text>
        <View style={styles.queueInfo}>
          <Text style={styles.queueCount}>{queue.count || 0}</Text>
          {queue.count > 0 && queue.oldestItem && (
            <Text style={styles.queueAge}>
              {Math.round((Date.now() - queue.oldestItem) / 1000 / 60)}m old
            </Text>
          )}
        </View>
      </View>
    ));
  };

  if (compact) {
    return (
      <TouchableOpacity
        style={[styles.compactContainer, {borderColor: getStatusColor()}]}
        onPress={() => setShowDetails(true)}>
        {loading || syncStatus?.syncInProgress ? (
          <ActivityIndicator size="small" color={getStatusColor()} />
        ) : (
          <Ionicons name={getStatusIcon()} size={16} color={getStatusColor()} />
        )}
      </TouchableOpacity>
    );
  }

  return (
    <>
      <TouchableOpacity
        style={styles.container}
        onPress={() => setShowDetails(true)}>
        <View style={styles.statusRow}>
          {loading || syncStatus?.syncInProgress ? (
            <ActivityIndicator size="small" color={getStatusColor()} />
          ) : (
            <Ionicons
              name={getStatusIcon()}
              size={20}
              color={getStatusColor()}
            />
          )}
          <Text style={[styles.statusText, {color: getStatusColor()}]}>
            {getStatusText()}
          </Text>
        </View>

        {syncStatus?.connectionType && (
          <Text style={styles.connectionType}>
            {syncStatus.connectionType.toUpperCase()}
          </Text>
        )}
      </TouchableOpacity>

      {/* Details Modal */}
      <Modal
        visible={showDetails}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDetails(false)}>
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Sync Status</Text>
              <TouchableOpacity onPress={() => setShowDetails(false)}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {/* Overall Status */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Connection</Text>
                <View style={styles.statusRow}>
                  <Ionicons
                    name={syncStatus?.isOnline ? 'wifi' : 'wifi-off'}
                    size={20}
                    color={syncStatus?.isOnline ? COLORS.success : COLORS.error}
                  />
                  <Text style={styles.statusValue}>
                    {syncStatus?.isOnline ? 'Online' : 'Offline'}
                    {syncStatus?.connectionType || 'unknown'})
                  </Text>
                </View>
              </View>

              {/* Last Sync */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Last Sync</Text>
                <Text style={styles.statusValue}>
                  {syncStatus?.lastSyncTime
                    ? new Date(syncStatus.lastSyncTime).toLocaleString()
                    : 'Never'}
                </Text>
              </View>

              {/* Queue Details */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Queues</Text>
                {renderQueueDetails()}
              </View>

              {/* Actions */}
              <View style={styles.section}>
                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    (!syncStatus?.isOnline || syncStatus?.syncInProgress) &&
                      styles.actionButtonDisabled,
                  ]}
                  onPress={handleSyncNow}
                  disabled={
                    !syncStatus?.isOnline || syncStatus?.syncInProgress
                  }>
                  {syncStatus?.syncInProgress ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name="sync" size={20} color="#fff" />
                  )}
                  <Text style={styles.actionButtonText}>
                    {syncStatus?.syncInProgress ? 'Syncing...' : 'Sync Now'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  compactContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
  },
  container: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 8,
    padding: 12,
    marginVertical: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusText: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
  },
  connectionType: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
  },
  modalBody: {
    padding: 20,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    marginBottom: 8,
  },
  statusValue: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
  },
  queueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    marginBottom: 8,
  },
  queueName: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.text,
  },
  queueInfo: {
    alignItems: 'flex-end',
  },
  queueCount: {
    fontSize: 16,
    fontFamily: 'Poppins-Bold',
    color: COLORS.primary,
  },
  queueAge: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    padding: 12,
    gap: 8,
  },
  actionButtonDisabled: {
    backgroundColor: COLORS.textSecondary,
  },
  actionButtonText: {
    fontSize: 14,
    fontFamily: 'Poppins-SemiBold',
    color: '#fff',
  },
});

export default SyncStatusIndicator;
