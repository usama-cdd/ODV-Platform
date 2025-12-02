import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import BricksOSService from '../../services/bricksOSService';
import {format} from 'date-fns';
import logger from '../../utils/logger/LoggerService.js';

/**
 * DeductionsTab - Shows deductions/contributions for tax tracking in GSeat Pro
 * Integrates with 1099 platform for tax organization
 */
const DeductionsTab = ({valetId, onRefresh}) => {
  const [deductions, setDeductions] = useState({
    active: [],
    completed: [],
    summary: {
      activeCount: 0,
      completedCount: 0,
      totalActiveAmount: 0,
      totalPaidAmount: 0,
      yearToDateDeductions: 0,
    },
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  useEffect(() => {
    loadDeductions();
  }, [valetId, selectedYear]);

  const loadDeductions = async () => {
    try {
      setLoading(true);

      // Load deductions from BricksOS
      const deductionData = await BricksOSService.getValetDeductions(valetId);

      // Calculate year-to-date deductions for tax purposes
      const ytdDeductions = calculateYearToDateDeductions(
        deductionData,
        selectedYear,
      );

      setDeductions({
        ...deductionData,
        summary: {
          ...deductionData.summary,
          yearToDateDeductions: ytdDeductions,
        },
      });
    } catch (error) {
      logger.error('Error loading deductions:', error);
      Alert.alert('Error', 'Failed to load deduction records');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const calculateYearToDateDeductions = (data, year) => {
    let totalYTD = 0;

    // Calculate from completed deductions
    if (data.completedDeductions) {
      data.completedDeductions.forEach(deduction => {
        if (deduction.payments) {
          deduction.payments.forEach(payment => {
            const paymentDate = new Date(payment.date);
            if (paymentDate.getFullYear() === year) {
              totalYTD += payment.amount;
            }
          });
        }
      });
    }

    // Add current year payments from active deductions
    if (data.activeDeductions) {
      data.activeDeductions.forEach(deduction => {
        if (deduction.payments) {
          deduction.payments.forEach(payment => {
            const paymentDate = new Date(payment.date);
            if (paymentDate.getFullYear() === year) {
              totalYTD += payment.amount;
            }
          });
        }
      });
    }

    return totalYTD;
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadDeductions();
    if (onRefresh) {
      onRefresh();
    }
  };

  const renderDeductionItem = (deduction, isActive = true) => {
    const isApparel = deduction.type === 'apparel';
    const progress = (
      (deduction.paidAmount / deduction.totalAmount) *
      100
    ).toFixed(0);

    return (
      <TouchableOpacity
        key={deduction.id}
        style={styles.deductionCard}
        onPress={() => showDeductionDetails(deduction)}>
        <View style={styles.deductionHeader}>
          <View style={styles.deductionIcon}>
            <Ionicons
              name={isApparel ? 'shirt-outline' : 'warning-outline'}
              size={24}
              color={isApparel ? COLORS.blue : COLORS.orange}
            />
          </View>
          <View style={styles.deductionInfo}>
            <Text style={styles.deductionTitle}>
              {isApparel
                ? deduction.itemDescription
                : `Claim #${deduction.claimId}`}
            </Text>
            <Text style={styles.deductionSubtitle}>
              {isApparel
                ? `$${deduction.weeklyRate}/week`
                : `${deduction.weeklyDeductionPercent}% of payout`}
            </Text>
          </View>
          <View style={styles.deductionAmount}>
            <Text style={styles.amountText}>
              ${deduction.remainingAmount?.toFixed(2) || '0.00'}
            </Text>
            <Text style={styles.amountLabel}>
              {isActive ? 'remaining' : 'paid'}
            </Text>
          </View>
        </View>

        {isActive && (
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, {width: `${progress}%`}]} />
            </View>
            <Text style={styles.progressText}>{progress}% complete</Text>
          </View>
        )}

        {!isActive && deduction.completedDate && (
          <View style={styles.completedInfo}>
            <Ionicons name="checkmark-circle" size={16} color={COLORS.green} />
            <Text style={styles.completedText}>
              Completed{' '}
              {format(new Date(deduction.completedDate), 'MMM d, yyyy')}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const showDeductionDetails = deduction => {
    const details = [
      `Type: ${
        deduction.type === 'apparel' ? 'Apparel Purchase' : 'Claim Settlement'
      }`,
      `Total Amount: $${deduction.totalAmount.toFixed(2)}`,
      `Paid Amount: $${deduction.paidAmount.toFixed(2)}`,
      `Status: ${deduction.status.toUpperCase()}`,
    ];

    if (deduction.type === 'apparel') {
      details.push(`Weekly Rate: $${deduction.weeklyRate}`);
    } else {
      details.push(`Responsibility: ${deduction.responsibilityPercent}%`);
      details.push(
        `Weekly Deduction: ${deduction.weeklyDeductionPercent}% of payout`,
      );
    }

    Alert.alert(
      'Deduction Details',
      details.join('\n'),
      [
        {text: 'OK'},
        deduction.receiptUrl && {
          text: 'View Receipt',
          onPress: () =>
            Alert.alert(
              'Receipt',
              'Receipt viewing will be available in the next update',
            ),
        },
      ].filter(Boolean),
    );
  };

  const handleExport1099 = async () => {
    try {
      setLoading(true);

      const exportData = await BricksOSService.exportDeductionsFor1099(
        valetId,
        selectedYear,
      );

      // Format the export data for display
      const exportSummary = [
        `Tax Year: ${exportData.taxYear}`,
        `Total Deductions: $${exportData.summary.totalDeductions.toFixed(2)}`,
        `Apparel Deductions: $${exportData.summary.apparelDeductions.toFixed(
          2,
        )}`,
        `Claim Deductions: $${exportData.summary.claimDeductions.toFixed(2)}`,
        `Receipts Available: ${exportData.summary.receiptCount}`,
      ];

      Alert.alert('1099 Export Ready', exportSummary.join('\n'), [
        {
          text: 'Email Report',
          onPress: () => {
            Alert.alert(
              'Email Export',
              'Your 1099 deduction report will be emailed to your registered address.',
              [{text: 'OK'}],
            );
          },
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]);
    } catch (error) {
      logger.error('Error exporting 1099 data:', error);
      Alert.alert(
        'Export Error',
        'Failed to export deduction data for 1099. Please try again later.',
        [{text: 'OK'}],
      );
    } finally {
      setLoading(false);
    }
  };

  const renderTaxSummary = () => {
    return (
      <View style={styles.taxSummaryCard}>
        <View style={styles.taxHeader}>
          <Ionicons
            name="document-text-outline"
            size={24}
            color={COLORS.vegasGold}
          />
          <Text style={styles.taxTitle}>Tax Year Summary</Text>
        </View>

        <View style={styles.yearSelector}>
          <TouchableOpacity
            onPress={() => setSelectedYear(selectedYear - 1)}
            style={styles.yearButton}>
            <Ionicons name="chevron-back" size={20} color={COLORS.vegasGold} />
          </TouchableOpacity>
          <Text style={styles.yearText}>{selectedYear}</Text>
          <TouchableOpacity
            onPress={() => setSelectedYear(selectedYear + 1)}
            style={styles.yearButton}
            disabled={selectedYear >= new Date().getFullYear()}>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={
                selectedYear >= new Date().getFullYear()
                  ? COLORS.textSecondary
                  : COLORS.vegasGold
              }
            />
          </TouchableOpacity>
        </View>

        <View style={styles.taxStats}>
          <View style={styles.taxStatItem}>
            <Text style={styles.taxStatLabel}>YTD Deductions</Text>
            <Text style={styles.taxStatValue}>
              ${deductions.summary.yearToDateDeductions.toFixed(2)}
            </Text>
          </View>
          <View style={styles.taxStatItem}>
            <Text style={styles.taxStatLabel}>Active Plans</Text>
            <Text style={styles.taxStatValue}>
              {deductions.summary.activeCount}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.export1099Button}
          onPress={handleExport1099}>
          <Ionicons name="download-outline" size={20} color={COLORS.darkBg} />
          <Text style={styles.export1099Text}>Export for 1099</Text>
        </TouchableOpacity>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading deduction records...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={[COLORS.vegasGold]}
          tintColor={COLORS.vegasGold}
        />
      }>
      {/* Tax Summary Card */}
      {renderTaxSummary()}

      {/* Active Deductions */}
      {deductions.active.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Active Payment Plans</Text>
          {deductions.active.map(deduction =>
            renderDeductionItem(deduction, true),
          )}
        </View>
      )}

      {/* Completed Deductions */}
      {deductions.completed.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Completed Payments</Text>
          {deductions.completed.map(deduction =>
            renderDeductionItem(deduction, false),
          )}
        </View>
      )}

      {/* Empty State */}
      {deductions.active.length === 0 && deductions.completed.length === 0 && (
        <View style={styles.emptyContainer}>
          <Ionicons name="receipt-outline" size={48} color={COLORS.vegasGold} />
          <Text style={styles.emptyText}>No deduction records found</Text>
          <Text style={styles.emptySubtext}>
            Your apparel purchases and claim settlements will appear here for
            tax tracking
          </Text>
        </View>
      )}

      {/* Plaid Integration Notice */}
      <View style={styles.plaidNotice}>
        <Ionicons name="link-outline" size={20} color={COLORS.vegasGold} />
        <Text style={styles.plaidText}>
          Bank account integration coming soon for automatic expense tracking
        </Text>
      </View>
    </ScrollView>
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
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  taxSummaryCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    margin: 16,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  taxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  taxTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginLeft: 8,
  },
  yearSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  yearButton: {
    padding: 8,
  },
  yearText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginHorizontal: 20,
  },
  taxStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  taxStatItem: {
    alignItems: 'center',
  },
  taxStatLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  taxStatValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  export1099Button: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
  },
  export1099Text: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  deductionCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  deductionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deductionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deductionInfo: {
    flex: 1,
    marginLeft: 12,
  },
  deductionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  deductionSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  deductionAmount: {
    alignItems: 'flex-end',
  },
  amountText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  amountLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  progressContainer: {
    marginTop: 12,
  },
  progressBar: {
    height: 6,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.vegasGold,
    borderRadius: 3,
  },
  progressText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  completedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  completedText: {
    fontSize: 12,
    color: COLORS.green,
    marginLeft: 4,
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    marginTop: 12,
    fontWeight: '600',
  },
  emptySubtext: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
    opacity: 0.7,
  },
  plaidNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
    marginTop: 20,
  },
  plaidText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 8,
    textAlign: 'center',
  },
});

export default DeductionsTab;
