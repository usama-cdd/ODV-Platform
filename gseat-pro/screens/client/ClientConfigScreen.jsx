/**
 * Client Configuration Screen - GSEAT Pro
 * Badge-gated config screen for KOT+, Council, GOD, Architect
 * Configure location settings: logo, paid/complimentary, rates, tips
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  Switch,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import { supabase } from '../../lib/supabase';
import UnifiedAuthService from '../../services/UnifiedAuthService';
import logger from '../../utils/logger/LoggerService';
import RateConfigSection from '../../components/client/RateConfigSection';
import SquareLocationSection from '../../components/client/SquareLocationSection';

const ClientConfigScreen = ({ route, navigation }) => {
  const { clientId, clientName } = route.params;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasAccess, setHasAccess] = useState(false);
  const [client, setClient] = useState(null);
  const [attributes, setAttributes] = useState({});
  const [hasChanges, setHasChanges] = useState(false);

  // Check badge access first
  useEffect(() => {
    checkAccess();
  }, []);

  // Load client data after access check
  useEffect(() => {
    if (hasAccess) {
      loadClientConfig();
    }
  }, [hasAccess, clientId]);

  const checkAccess = async () => {
    try {
      // KOT, Council, GOD, or Architect badges required
      const isKOT = await UnifiedAuthService.hasBadge('kot-manager');
      const isCouncil = await UnifiedAuthService.hasBadge('council-member');
      const isGOD = await UnifiedAuthService.hasBadge('god');
      const isArchitect = await UnifiedAuthService.hasBadge('architect');

      if (isKOT || isCouncil || isGOD || isArchitect) {
        setHasAccess(true);
      } else {
        Alert.alert(
          'Access Denied',
          'You need KOT, Council, GOD, or Architect badge to configure clients',
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      }
    } catch (error) {
      logger.error('Error checking badge access:', error);
      Alert.alert('Error', 'Failed to verify access', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    }
  };

  const loadClientConfig = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .eq('id', clientId)
        .single();

      if (error) throw error;

      setClient(data);
      setAttributes(data.attributes || {});
    } catch (error) {
      logger.error('Error loading client config:', error);
      Alert.alert('Error', 'Failed to load client configuration');
    } finally {
      setLoading(false);
    }
  };

  const updateAttribute = (key, value) => {
    setAttributes(prev => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  const saveConfig = async () => {
    try {
      setSaving(true);

      const { error } = await supabase
        .from('clients')
        .update({ attributes })
        .eq('id', clientId);

      if (error) throw error;

      Alert.alert('Success', 'Client configuration saved');
      setHasChanges(false);
      loadClientConfig(); // Reload
    } catch (error) {
      logger.error('Error saving client config:', error);
      Alert.alert('Error', 'Failed to save configuration');
    } finally {
      setSaving(false);
    }
  };

  const renderLogo = () => {
    const logoUrl = client?.logo_url || attributes.logoUrl;

    if (logoUrl) {
      return (
        <Image
          source={{ uri: logoUrl.startsWith('//') ? `https:${logoUrl}` : logoUrl }}
          style={styles.logo}
          resizeMode="contain"
        />
      );
    }

    return (
      <View style={styles.logoPlaceholder}>
        <Text style={styles.logoPlaceholderText}>
          {clientName?.substring(0, 2) || 'CL'}
        </Text>
      </View>
    );
  };

  const renderServiceTypeSection = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Service Type</Text>

      {/* Paid Valet */}
      <View style={styles.settingRow}>
        <View style={styles.settingInfo}>
          <Text style={styles.settingLabel}>Paid Valet (Curbside Sales)</Text>
          <Text style={styles.settingDescription}>
            Charge customers per vehicle with configurable rates
          </Text>
        </View>
        <Switch
          value={attributes.curbsideSales === true}
          onValueChange={(val) => updateAttribute('curbsideSales', val)}
          trackColor={{ false: '#767577', true: COLORS.vegasGold }}
          thumbColor={attributes.curbsideSales ? COLORS.darkBg : '#f4f3f4'}
        />
      </View>

      {/* Complimentary Valet */}
      <View style={styles.settingRow}>
        <View style={styles.settingInfo}>
          <Text style={styles.settingLabel}>Complimentary Valet</Text>
          <Text style={styles.settingDescription}>
            Free valet service - no customer charges
          </Text>
        </View>
        <Switch
          value={attributes.complimentaryValet === true}
          onValueChange={(val) => updateAttribute('complimentaryValet', val)}
          trackColor={{ false: '#767577', true: COLORS.vegasGold }}
          thumbColor={attributes.complimentaryValet ? COLORS.darkBg : '#f4f3f4'}
        />
      </View>
    </View>
  );


  const renderTipConfigSection = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Tip Configuration</Text>

      {/* Allow Tips */}
      <View style={styles.settingRow}>
        <View style={styles.settingInfo}>
          <Text style={styles.settingLabel}>Allow Tips</Text>
          <Text style={styles.settingDescription}>
            Enable customers to add tips
          </Text>
        </View>
        <Switch
          value={attributes.tippedAccount !== false} // Default true
          onValueChange={(val) => updateAttribute('tippedAccount', val)}
          trackColor={{ false: '#767577', true: COLORS.vegasGold }}
          thumbColor={attributes.tippedAccount !== false ? COLORS.darkBg : '#f4f3f4'}
        />
      </View>

      {/* Credit Card Tips */}
      {attributes.tippedAccount !== false && (
        <View style={styles.settingRow}>
          <View style={styles.settingInfo}>
            <Text style={styles.settingLabel}>Credit Card Tips</Text>
            <Text style={styles.settingDescription}>
              Process tips via credit card
            </Text>
          </View>
          <Switch
            value={attributes.ccTipsType !== null}
            onValueChange={(val) => updateAttribute('ccTipsType', val ? 'square' : null)}
            trackColor={{ false: '#767577', true: COLORS.vegasGold }}
            thumbColor={attributes.ccTipsType !== null ? COLORS.darkBg : '#f4f3f4'}
          />
        </View>
      )}

      {/* CC Tip Processing Method */}
      {attributes.ccTipsType !== null && (
        <View style={styles.rateInput}>
          <Text style={styles.inputLabel}>Tip Processing</Text>
          <View style={styles.rateTypeButtons}>
            {['square', 'stripe', 'manual'].map(type => (
              <TouchableOpacity
                key={type}
                style={[
                  styles.rateTypeButton,
                  attributes.ccTipsType === type && styles.rateTypeButtonActive,
                ]}
                onPress={() => updateAttribute('ccTipsType', type)}
              >
                <Text
                  style={[
                    styles.rateTypeButtonText,
                    attributes.ccTipsType === type && styles.rateTypeButtonTextActive,
                  ]}
                >
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading configuration...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          {renderLogo()}
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>{clientName}</Text>
            <Text style={styles.headerSubtitle}>Client Configuration</Text>
          </View>
        </View>
        {hasChanges && (
          <TouchableOpacity onPress={saveConfig} style={styles.saveButton} disabled={saving}>
            {saving ? (
              <ActivityIndicator size="small" color={COLORS.darkBg} />
            ) : (
              <Ionicons name="checkmark" size={24} color={COLORS.darkBg} />
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Scrollable Config */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {renderServiceTypeSection()}
        <RateConfigSection attributes={attributes} updateAttribute={updateAttribute} />
        <SquareLocationSection
          attributes={attributes}
          updateAttribute={updateAttribute}
          clientName={clientName}
        />
        {renderTipConfigSection()}

        {/* Save Button at Bottom */}
        {hasChanges && (
          <TouchableOpacity
            style={[styles.saveButtonBottom, saving && styles.saveButtonDisabled]}
            onPress={saveConfig}
            disabled={saving}
          >
            <Text style={styles.saveButtonText}>
              {saving ? 'Saving...' : 'Save Configuration'}
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.darkBg,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.textSecondary,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.3)',
    backgroundColor: COLORS.darkBg,
  },
  backButton: {
    padding: 8,
    marginRight: 12,
  },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 50,
    height: 50,
    borderRadius: 8,
    backgroundColor: '#FFF',
    marginRight: 12,
  },
  logoPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 8,
    backgroundColor: COLORS.vegasGold,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  logoPlaceholderText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.darkBg,
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  saveButton: {
    backgroundColor: COLORS.vegasGold,
    padding: 12,
    borderRadius: 8,
    marginLeft: 12,
  },
  content: {
    flex: 1,
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingVertical: 8,
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  rateTypeButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  rateTypeButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.textSecondary,
    backgroundColor: 'transparent',
  },
  rateTypeButtonActive: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  rateTypeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  rateTypeButtonTextActive: {
    color: COLORS.darkBg,
  },
  rateInput: {
    marginTop: 12,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    padding: 12,
    color: COLORS.textPrimary,
    fontSize: 16,
  },
  saveButtonBottom: {
    backgroundColor: COLORS.vegasGold,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
    marginHorizontal: 16,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: COLORS.darkBg,
    fontSize: 16,
    fontWeight: 'bold',
  },
  bottomSpacer: {
    height: 40,
  },
});

export default ClientConfigScreen;
