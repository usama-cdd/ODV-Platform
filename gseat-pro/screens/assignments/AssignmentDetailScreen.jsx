// screens/assignments/AssignmentDetailScreen.jsx
// Enhanced assignment detail with revenue share, shift coverage, and premium typography

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Image,
  ImageBackground,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {useLocationContext} from '../../hooks/useLocationContext';
import {supabase} from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';
import NavigationService from '../../services/NavigationService.js';
import AssignmentActionTrackingService from '../../services/assignments/AssignmentActionTrackingService.js';
import LocationAccessService from '../../services/LocationAccessService.js';

/**
 * Normalize logo URL to ensure it has a protocol
 * Handles protocol-relative URLs (starting with //)
 */
const normalizeLogoUrl = (url) => {
  if (!url) return null;
  if (typeof url !== 'string') return null;

  // If URL starts with //, prepend https:
  if (url.startsWith('//')) {
    return `https:${url}`;
  }

  // If URL already has protocol, return as-is
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }

  // For relative URLs, prepend https://
  return `https://${url}`;
};

const AssignmentDetailScreen = ({route, navigation}) => {
  const {assignment: routeAssignment} = route.params;
  const {setActiveAssignment, assignmentId: currentAssignmentId} = useLocationContext();

  const [assignment, setAssignment] = useState(routeAssignment);
  const [teamMembers, setTeamMembers] = useState([]);
  const [shiftCoverage, setShiftCoverage] = useState({before: [], during: [], after: []});
  const [loadingTeam, setLoadingTeam] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [currentValetId, setCurrentValetId] = useState(null);
  const [weeklyStats, setWeeklyStats] = useState({totalSales: 0, totalHours: 0});
  const [showLiveScoreboard, setShowLiveScoreboard] = useState(false);
  const [showDeclineModal, setShowDeclineModal] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [declineCategory, setDeclineCategory] = useState('');
  const [hasElevatedAccess, setHasElevatedAccess] = useState(false);
  const [historyData, setHistoryData] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const isActive = assignment?.id === currentAssignmentId;
  const assignmentDate = new Date(assignment?.displayDate || assignment?.raw?.date || assignment?.date);

  // Check if user can delete (either created it or has elevated badges)
  const canDelete = hasElevatedAccess || (assignment?.created_by === currentValetId);

  useEffect(() => {
    const getCurrentUser = async () => {
      const {data: {user}} = await supabase.auth.getUser();
      setCurrentUser(user);

      // Get current user's valet record
      if (user) {
        const {data: valet} = await supabase
          .from('valets')
          .select('id')
          .eq('auth_user_id', user.id)
          .single();

        if (valet) {
          setCurrentValetId(valet.id);

          // Check for elevated access (KOT, Council, Admin, etc.)
          const hasElevated = await LocationAccessService.hasElevatedAccess(valet.id);
          setHasElevatedAccess(hasElevated);
        }
      }
    };
    getCurrentUser();
  }, []);

  // Fetch product details to get rate type if assignment has a product_id
  useEffect(() => {
    const fetchProductDetails = async () => {
      if (assignment?.product_id) {
        try {
          const {data: product, error} = await supabase
            .from('products')
            .select('id, name, valet_payout, payout_type, client_charge, rate_type')
            .eq('id', assignment.product_id)
            .single();

          if (!error && product) {
            logger.debug(`📦 Loaded product details for assignment:`, {
              productName: product.name,
              payoutType: product.payout_type,
              rateType: product.rate_type,
            });

            // Update assignment with product rate type info
            setAssignment(prev => ({
              ...prev,
              rate_type: product.rate_type || product.payout_type,
              product_name: product.name,
            }));
          }
        } catch (error) {
          logger.warn('Failed to fetch product details:', error);
        }
      }
    };

    if (assignment?.product_id) {
      fetchProductDetails();
    }
  }, [assignment?.product_id]);

  // Fetch client logo to display on assignment detail
  useEffect(() => {
    const fetchClientLogo = async () => {
      // Check if logo already exists in metadata (quick assignments)
      if (assignment?.metadata?.client_logo) {
        logger.debug(`🏢 Using client logo from metadata:`, {
          hasLogo: !!assignment.metadata.client_logo,
        });
        setAssignment(prev => ({
          ...prev,
          client_logo: assignment.metadata.client_logo,
        }));
        return;
      }

      if (assignment?.client_id) {
        try {
          const {data: client, error} = await supabase
            .from('clients')
            .select('id, name, logo_url')
            .eq('id', assignment.client_id)
            .single();

          if (!error && client) {
            logger.debug(`🏢 Loaded client logo from database:`, {
              clientName: client.name,
              hasLogo: !!client.logo_url,
            });

            // Update assignment with client logo
            setAssignment(prev => ({
              ...prev,
              client_logo: client.logo_url,
              client_name: client.name,
            }));
          }
        } catch (error) {
          logger.warn('Failed to fetch client logo:', error);
        }
      }
    };

    if (assignment?.client_id || assignment?.metadata?.client_logo) {
      fetchClientLogo();
    }
  }, [assignment?.client_id, assignment?.metadata?.client_logo]);

  useEffect(() => {
    if (assignment) {
      fetchShiftCoverage();
      fetchWeeklyStats();
      loadHistory();

      // Track assignment view for analytics
      if (currentValetId && (assignment.status === 'published' || assignment.status === 'pending')) {
        AssignmentActionTrackingService.trackAssignmentView(
          assignment.id,
          currentValetId,
          assignment
        ).catch(error => {
          logger.warn('Failed to track assignment view:', error);
        });
      }
    }
  }, [assignment?.id, currentValetId]);

  /**
   * Parse time string to minutes since midnight for comparison
   */
  const timeToMinutes = (timeStr) => {
    if (!timeStr) return 0;
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 60 + minutes;
  };

  /**
   * Check if two shifts overlap
   */
  const shiftsOverlap = (start1, end1, start2, end2) => {
    const s1 = timeToMinutes(start1);
    const e1 = timeToMinutes(end1);
    const s2 = timeToMinutes(start2);
    const e2 = timeToMinutes(end2);

    return s1 < e2 && s2 < e1;
  };

  const fetchShiftCoverage = async () => {
    try {
      setLoadingTeam(true);
      logger.debug(`🤝 Fetching shift coverage for assignment ${assignment.id}`);

      const assignmentDate = assignment.raw?.date || assignment.date;
      const myStart = assignment.start_time;
      const myEnd = assignment.end_time;

      if (!assignmentDate || !assignment.location_id || !myStart || !myEnd) {
        logger.debug('⚠️ Missing data for shift coverage query');
        setTeamMembers([]);
        return;
      }

      // Query for all shifts on same day at same location
      const {data, error} = await supabase
        .from('assignments')
        .select(`
          id,
          valet_id,
          start_time,
          end_time,
          valets!inner(
            id,
            first_name,
            last_name,
            avatar_url
          )
        `)
        .eq('location_id', assignment.location_id)
        .eq('date', assignmentDate)
        .neq('id', assignment.id)
        .not('valet_id', 'is', null)
        .order('start_time');

      if (error) throw error;

      const myStartMin = timeToMinutes(myStart);
      const myEndMin = timeToMinutes(myEnd);

      const before = [];
      const during = [];
      const after = [];

      (data || []).forEach(a => {
        const theirStart = timeToMinutes(a.start_time);
        const theirEnd = timeToMinutes(a.end_time);

        const teammate = {
          id: a.valet_id,
          name: `${a.valets?.first_name || ''} ${a.valets?.last_name || ''}`.trim() || 'Unknown',
          firstName: a.valets?.first_name || 'Unknown',
          lastName: a.valets?.last_name || '',
          avatar: a.valets?.avatar_url || null,
          startTime: a.start_time,
          endTime: a.end_time,
        };

        // Before: shift ends before mine starts
        if (theirEnd <= myStartMin) {
          before.push(teammate);
        }
        // After: shift starts after mine ends
        else if (theirStart >= myEndMin) {
          after.push(teammate);
        }
        // During: shifts overlap
        else if (shiftsOverlap(myStart, myEnd, a.start_time, a.end_time)) {
          during.push(teammate);
        }
      });

      // Remove duplicates
      const uniqueBefore = before.filter((v, i, arr) =>
        arr.findIndex(t => t.id === v.id) === i
      );
      const uniqueDuring = during.filter((v, i, arr) =>
        arr.findIndex(t => t.id === v.id) === i
      );
      const uniqueAfter = after.filter((v, i, arr) =>
        arr.findIndex(t => t.id === v.id) === i
      );

      logger.debug('✅ Shift coverage:', {
        before: uniqueBefore.length,
        during: uniqueDuring.length,
        after: uniqueAfter.length,
      });

      setShiftCoverage({
        before: uniqueBefore,
        during: uniqueDuring,
        after: uniqueAfter,
      });
      setTeamMembers(uniqueDuring);
    } catch (error) {
      logger.error('❌ Error fetching shift coverage:', error);
      setShiftCoverage({before: [], during: [], after: []});
      setTeamMembers([]);
    } finally {
      setLoadingTeam(false);
    }
  };

  const fetchWeeklyStats = async () => {
    try {
      // TODO: Fetch actual weekly sales and hours from tickets/assignments
      // For now, use mock data to show the concept
      setWeeklyStats({
        totalSales: 2450.00,
        totalHours: 32.5,
      });
    } catch (error) {
      logger.error('Error fetching weekly stats:', error);
    }
  };

  /**
   * Load complete audit history for the assignment
   */
  const loadHistory = async () => {
    if (!assignment?.id) return;
    setLoadingHistory(true);
    try {
      const {data: logs, error: logsError} = await supabase
        .from('assignment_audit_logs')
        .select('*')
        .eq('assignment_id', assignment.id)
        .order('created_at', {ascending: true});

      if (logsError) throw logsError;

      const formattedLogs = logs?.map(log => ({
        id: log.id,
        assignment_id: log.assignment_id,
        action: log.action,
        changed_by_name: log.user_name || 'System',
        changed_by_email: log.user_email,
        changed_at: log.created_at,
        from_status: log.previous_state?.status || 'created',
        to_status: log.new_state?.status || log.action,
        metadata: log.metadata,
        previous_state: log.previous_state,
        new_state: log.new_state
      })) || [];

      setHistoryData(formattedLogs);
    } catch (err) {
      logger.error('Error loading history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleAcceptAssignment = async () => {
    try {
      logger.info('📥 Accepting assignment:', assignment.id);

      // Track acceptance action
      await AssignmentActionTrackingService.trackAssignmentAccept(
        assignment.id,
        currentValetId,
        assignment
      );

      // Update assignment status to accepted
      const {error} = await supabase
        .from('assignments')
        .update({
          status: 'accepted',
          accepted_at: new Date().toISOString(),
        })
        .eq('id', assignment.id);

      if (error) throw error;

      // Update local state
      setAssignment({...assignment, status: 'accepted'});

      // ⚡ NEW: Auto-navigate to GSEater for this location (strict check-in model)
      // Instead of showing alert, automatically route to GSEater where valet must check in
      logger.info('🚀 Assignment accepted - auto-navigating to GSEater for location:', assignment.location_id);

      // Navigate to GSEater with the assignment location
      navigation.navigate('Gseater', {
        locationId: assignment.location_id,
        assignmentId: assignment.id,
        clientName: assignment.client_name,
        autoCheckIn: false // Don't auto-check-in; valet must click Check In button
      });

      logger.info('✅ Assignment accepted successfully - navigated to GSEater');
    } catch (error) {
      logger.error('❌ Error accepting assignment:', error);
      Alert.alert(
        'Error',
        'Failed to accept assignment. Please try again.',
        [{text: 'OK'}]
      );
    }
  };

  const handleDeclineAssignment = () => {
    setShowDeclineModal(true);
  };

  const submitDecline = async () => {
    try {
      if (!declineCategory) {
        Alert.alert('Required', 'Please select a reason category.');
        return;
      }

      logger.info('📤 Declining assignment:', assignment.id, 'Reason:', declineReason);

      // Track decline action
      await AssignmentActionTrackingService.trackAssignmentDecline(
        assignment.id,
        currentValetId,
        assignment,
        declineReason || 'No specific reason provided',
        declineCategory
      );

      // Close modal and reset form
      setShowDeclineModal(false);
      setDeclineReason('');
      setDeclineCategory('');

      // Show confirmation and navigate back
      Alert.alert(
        '📝 Assignment Declined',
        'Thank you for your feedback. This helps us improve assignment matching.',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack()
          }
        ]
      );

      logger.info('✅ Assignment declined successfully');
    } catch (error) {
      logger.error('❌ Error declining assignment:', error);
      Alert.alert('Error', 'Failed to record decline. Please try again.');
    }
  };

  const handleNavigateToAssignment = async () => {
    try {
      const success = await NavigationService.navigateToAssignmentLocation(assignment, {
        showAppSelector: true, // Let user choose navigation app
      });

      if (!success) {
        // If navigation failed, show manual address info
        const locationInfo = getLocationDisplayInfo();
        if (locationInfo) {
          Alert.alert(
            'Location Information',
            locationInfo,
            [{text: 'OK'}]
          );
        }
      }
    } catch (error) {
      logger.error('Error navigating to assignment:', error);
      Alert.alert(
        'Navigation Error',
        'Unable to open navigation. Please check the assignment details for location information.',
        [{text: 'OK'}]
      );
    }
  };

  const getLocationDisplayInfo = () => {
    // Try to extract location information for display
    if (assignment.client_name) {
      return `Assignment Location: ${assignment.client_name}`;
    }
    if (assignment.location_name) {
      return `Assignment Location: ${assignment.location_name}`;
    }
    if (assignment.address) {
      return `Assignment Address: ${assignment.address}`;
    }
    return null;
  };

  const handleDeleteAssignment = async () => {
    Alert.alert(
      'Delete Assignment',
      'Are you sure you want to delete this assignment? This action cannot be undone.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              logger.info('🗑️ Attempting to delete assignment:', assignment.id);

              const {data, error} = await supabase
                .from('assignments')
                .delete()
                .eq('id', assignment.id)
                .select(); // Add select to get confirmation of deletion

              if (error) {
                logger.error('❌ Database error deleting assignment:', {
                  error: error.message,
                  code: error.code,
                  details: error.details,
                  hint: error.hint,
                  assignmentId: assignment.id,
                  userId: currentUser?.id,
                  canDelete: canDelete
                });

                // Provide more specific error messages
                let errorMessage = 'Failed to delete assignment.';
                if (error.code === '42501') {
                  errorMessage = 'You do not have permission to delete this assignment.';
                } else if (error.code === 'PGRST301') {
                  errorMessage = 'Assignment not found or already deleted.';
                }

                Alert.alert('Delete Failed', errorMessage + '\n\nPlease contact support if this issue persists.');
                return;
              }

              // Check if any rows were actually deleted
              if (!data || data.length === 0) {
                logger.warn('⚠️ No rows deleted - assignment may not exist or permission denied');
                Alert.alert('Delete Failed', 'Assignment could not be deleted. It may have already been removed or you may not have permission.');
                return;
              }

              logger.info('✅ Assignment deleted successfully:', {
                assignmentId: assignment.id,
                deletedRows: data.length
              });

              Alert.alert('Deleted', 'Assignment has been deleted successfully.', [
                {
                  text: 'OK',
                  onPress: () => {
                    // Pass a flag to parent to refresh the list
                    // Use navigate with params to trigger refresh
                    navigation.navigate('AssignmentList', {
                      refreshKey: Date.now(),
                      deletedAssignmentId: assignment.id
                    });
                  },
                },
              ]);
            } catch (error) {
              logger.error('❌ Unexpected error deleting assignment:', {
                error: error.message,
                stack: error.stack,
                assignmentId: assignment.id
              });
              Alert.alert('Error', 'An unexpected error occurred. Please try again or contact support.');
            }
          },
        },
      ]
    );
  };

  const handleStartShift = async () => {
    // Validate that the user is activating their own assignment
    console.log('currentValetId', assignment.valet_id);
    console.log('currentValetId', currentValetId);
    if (currentValetId && assignment.valet_id && assignment.valet_id !== currentValetId) {
    // if (assignment.valet_id) {
      Alert.alert(
        'Not Your Assignment',
        'You can only activate your own assignments.',
        [{text: 'OK'}]
      );
      return;
    }

    // Check if already checked in (status = 'active' or 'in_progress')
    const isCheckedIn = (assignment.status === 'active' || assignment.status === 'in_progress') && assignment.check_in_time;

    if (isCheckedIn) {
      // Check out
      const now = new Date();
      const {error} = await supabase
        .from('assignments')
        .update({
          check_out_time: now.toISOString(),
          status: 'completed',
        })
        .eq('id', assignment.id);

      if (error) {
        Alert.alert('Error', 'Failed to check out. Please try again.');
        logger.error('Check out error:', error);
        return;
      }

      setAssignment({...assignment, status: 'completed', check_out_time: now.toISOString()});
      Alert.alert('Checked Out', 'You have successfully checked out of this assignment.');
    } else {
      // Check in
      const now = new Date();
      const {error} = await supabase
        .from('assignments')
        .update({
          check_in_time: now.toISOString(),
          status: 'active',
        })
        .eq('id', assignment.id);

      if (error) {
        Alert.alert('Error', 'Failed to check in. Please try again.');
        logger.error('Check in error:', error);
        return;
      }

      setAssignment({...assignment, status: 'active', check_in_time: now.toISOString()});
      setActiveAssignment(assignment);

      Alert.alert(
        'Checked In',
        `You are now working at ${assignment.location} - ${assignment.client_name}`,
        [
          {
            text: 'Go to GSEATer',
            onPress: () => navigation.navigate('TicketList', {
              locationId: assignment.location_id,
              assignmentId: assignment.id,
            }),
          },
          {text: 'Stay Here', style: 'cancel'},
        ]
      );
    }
  };

  // Parse rate information
  const valetRate = assignment?.valet_rate || assignment?.raw?.valet_rate || 0.65;
  const rateType = assignment?.rate_type || assignment?.raw?.rate_type || 'Weekly Percentage';
  const productName = assignment?.product_name || assignment?.raw?.product_name || null;

  // Determine rate display type
  const normalizedRateType = rateType?.toLowerCase() || '';
  const isPercentageRate = normalizedRateType === 'weekly percentage' || (valetRate < 1 && normalizedRateType !== 'flat');
  const isFlatRate = normalizedRateType === 'flat';
  const isHourlyRate = normalizedRateType === 'hourly' || (!isPercentageRate && !isFlatRate);

  // Calculate revenue share percentage (0.68 → 68%) OR flat/hourly rate
  const revenueSharePercent = isPercentageRate ? Math.round(valetRate * 100) : null;
  const flatRate = isFlatRate ? valetRate : null;
  const hourlyRate = isHourlyRate ? valetRate : null;

  // Calculate live hourly rate if we have stats
  const calculatedHourlyRate = weeklyStats.totalHours > 0
    ? (weeklyStats.totalSales * valetRate) / weeklyStats.totalHours
    : 0;

  // Calculate expected earnings and XP
  const calculateExpectedEarnings = () => {
    if (isFlatRate) {
      return flatRate || 0;
    }

    // Calculate hours for hourly/percentage rates
    const startTime = assignment?.start_time || assignment?.raw?.start_time;
    const endTime = assignment?.end_time || assignment?.raw?.end_time;

    if (startTime && endTime && isHourlyRate) {
      const start = new Date(`2000-01-01T${startTime}`);
      const end = new Date(`2000-01-01T${endTime}`);
      const hours = (end - start) / (1000 * 60 * 60);
      return hourlyRate * hours;
    }

    return 0;
  };

  const expectedEarnings = calculateExpectedEarnings();

  // Calculate XP: Try stored values first, then calculate from earnings
  const storedXP = assignment?.xp_earned || assignment?.raw?.xp_earned ||
                   assignment?.xp_reward || assignment?.raw?.xp_reward;

  const calculatedXP = storedXP || Math.max(Math.floor(expectedEarnings), 50);

  return (
    <View style={styles.container}>
      {/* Header with background */}
      <View style={styles.header}>
        {(() => {
          const logoUrl = assignment?.client_logo || assignment?.raw?.client_logo;
          const normalizedUrl = normalizeLogoUrl(logoUrl);
          return normalizedUrl ? (
            <>
              <ImageBackground
                source={{uri: normalizedUrl}}
                style={styles.headerBackground}
                imageStyle={styles.headerBackgroundImage}
              >
                <View style={styles.headerOverlay} />
              </ImageBackground>
            </>
          ) : null;
        })()}

        <View style={styles.headerContent}>
          <View style={styles.headerButtons}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>

            {canDelete && (
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={handleDeleteAssignment}>
                <Ionicons name="trash-outline" size={20} color="#ff4444" />
              </TouchableOpacity>
            )}
          </View>

          {isActive && (
            <View style={styles.activeBadgeHeader}>
              <Text style={styles.activeBadgeTextHeader}>ACTIVE NOW</Text>
            </View>
          )}
        </View>

        {/* Calendar Date Display */}
        <View style={styles.headerDateSection}>
          <View style={styles.calendarTileLarge}>
            <Text style={styles.calendarDayOfWeek}>
              {assignmentDate.toLocaleDateString('en-US', {weekday: 'short'}).toUpperCase()}
            </Text>
            <Text style={styles.calendarDate}>
              {assignmentDate.getDate()}
            </Text>
            <Text style={styles.calendarMonth}>
              {assignmentDate.toLocaleDateString('en-US', {month: 'short'}).toUpperCase()}
            </Text>
          </View>

          {/* Client Logo */}
          {(() => {
            const logoUrl = assignment?.client_logo || assignment?.raw?.client_logo;
            const normalizedUrl = normalizeLogoUrl(logoUrl);
            return normalizedUrl ? (
              <Image
                source={{uri: normalizedUrl}}
                style={styles.headerClientLogo}
                resizeMode="contain"
              />
            ) : null;
          })()}

          <View style={styles.headerInfo}>
            <Text style={styles.headerTime}>
              {assignment.start_time || 'TBD'} - {assignment.end_time || 'TBD'}
            </Text>
            <Text style={styles.headerClient}>
              {assignment.client_name || 'Unknown Client'}
            </Text>
            <Text style={styles.headerLocation}>
              {assignment.location || assignment.location_name || assignment.raw?.location_name || 'Location TBD'}
            </Text>
            {productName && (
              <View style={styles.productBadge}>
                <Text style={styles.productBadgeText}>{productName}</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Revenue Share & XP Section */}
        <View style={styles.section}>
          <TouchableOpacity
            onPress={isPercentageRate ? () => setShowLiveScoreboard(!showLiveScoreboard) : undefined}
            activeOpacity={isPercentageRate ? 0.8 : 1}
            disabled={!isPercentageRate}
          >
            <View style={styles.rewardsRow}>
              <View style={styles.payCard}>
                <Text style={styles.rewardLabel}>
                  {isPercentageRate ? 'Revenue Share' : 'Pay Rate'}
                </Text>

                {!showLiveScoreboard ? (
                  <>
                    {isPercentageRate ? (
                      <>
                        <Text style={styles.payAmount}>{revenueSharePercent}%</Text>
                        <Text style={styles.paySubtext}>of curbside sales</Text>
                      </>
                    ) : isFlatRate ? (
                      <>
                        <Text style={styles.payAmount}>${flatRate}</Text>
                        <Text style={styles.paySubtext}>flat rate</Text>
                      </>
                    ) : (
                      <>
                        <Text style={styles.payAmount}>${hourlyRate}/hr</Text>
                        <Text style={styles.paySubtext}>hourly rate</Text>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <Text style={styles.payAmount}>
                      ${calculatedHourlyRate.toFixed(2)}/hr
                    </Text>
                    <Text style={styles.paySubtext}>
                      ${weeklyStats.totalSales.toFixed(0)} ÷ {weeklyStats.totalHours}h
                    </Text>
                  </>
                )}

                {isPercentageRate && (
                  <View style={styles.toggleHint}>
                    <Ionicons
                      name={showLiveScoreboard ? "pie-chart" : "trending-up"}
                      size={14}
                      color={COLORS.textSecondary}
                    />
                    <Text style={styles.toggleHintText}>
                      {showLiveScoreboard ? 'Tap for %' : 'Tap for live rate'}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.xpCard}>
                <Text style={styles.rewardLabel}>XP Reward</Text>
                <View style={styles.xpRow}>
                  <Ionicons name="flash" size={20} color={COLORS.vegasGold} />
                  <Text style={styles.xpAmount}>+{calculatedXP}</Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        {/* Shift Coverage Section */}
        {!loadingTeam && (shiftCoverage.before.length > 0 || shiftCoverage.during.length > 0 || shiftCoverage.after.length > 0) && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="time" size={20} color={COLORS.vegasGold} />
              <Text style={styles.sectionTitle}>Shift Coverage</Text>
            </View>

            {/* Before My Shift */}
            {shiftCoverage.before.length > 0 && (
              <View style={styles.shiftGroup}>
                <Text style={styles.shiftGroupLabel}>
                  <Ionicons name="arrow-back" size={14} color={COLORS.textSecondary} /> Before Your Shift
                </Text>
                <View style={styles.teamGrid}>
                  {shiftCoverage.before.map((teammate) => (
                    <View key={teammate.id} style={styles.teammateCard}>
                      {teammate.avatar ? (
                        <Image
                          source={{uri: teammate.avatar}}
                          style={styles.teammateAvatar}
                        />
                      ) : (
                        <View style={styles.teammateAvatarPlaceholder}>
                          <Text style={styles.teammateInitials}>
                            {teammate.firstName?.charAt(0)?.toUpperCase() || '?'}
                          </Text>
                        </View>
                      )}
                      <Text style={styles.teammateName} numberOfLines={1}>
                        {teammate.firstName}
                      </Text>
                      <Text style={styles.teammateTime} numberOfLines={1}>
                        {teammate.startTime}-{teammate.endTime}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* During My Shift */}
            {shiftCoverage.during.length > 0 && (
              <View style={styles.shiftGroup}>
                <Text style={styles.shiftGroupLabel}>
                  <Ionicons name="people" size={14} color={COLORS.vegasGold} /> Working With You
                </Text>
                <View style={styles.teamGrid}>
                  {shiftCoverage.during.map((teammate) => (
                    <View key={teammate.id} style={styles.teammateCard}>
                      {teammate.avatar ? (
                        <Image
                          source={{uri: teammate.avatar}}
                          style={[styles.teammateAvatar, styles.teammateAvatarActive]}
                        />
                      ) : (
                        <View style={[styles.teammateAvatarPlaceholder, styles.teammateAvatarActive]}>
                          <Text style={styles.teammateInitials}>
                            {teammate.firstName?.charAt(0)?.toUpperCase() || '?'}
                          </Text>
                        </View>
                      )}
                      <Text style={styles.teammateName} numberOfLines={1}>
                        {teammate.firstName}
                      </Text>
                      <Text style={styles.teammateTime} numberOfLines={1}>
                        {teammate.startTime}-{teammate.endTime}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* After My Shift */}
            {shiftCoverage.after.length > 0 && (
              <View style={styles.shiftGroup}>
                <Text style={styles.shiftGroupLabel}>
                  <Ionicons name="arrow-forward" size={14} color={COLORS.textSecondary} /> After Your Shift
                </Text>
                <View style={styles.teamGrid}>
                  {shiftCoverage.after.map((teammate) => (
                    <View key={teammate.id} style={styles.teammateCard}>
                      {teammate.avatar ? (
                        <Image
                          source={{uri: teammate.avatar}}
                          style={styles.teammateAvatar}
                        />
                      ) : (
                        <View style={styles.teammateAvatarPlaceholder}>
                          <Text style={styles.teammateInitials}>
                            {teammate.firstName?.charAt(0)?.toUpperCase() || '?'}
                          </Text>
                        </View>
                      )}
                      <Text style={styles.teammateName} numberOfLines={1}>
                        {teammate.firstName}
                      </Text>
                      <Text style={styles.teammateTime} numberOfLines={1}>
                        {teammate.startTime}-{teammate.endTime}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {shiftCoverage.during.length === 0 && (
              <View style={styles.soloCard}>
                <Ionicons name="star" size={24} color={COLORS.vegasGold} />
                <Text style={styles.soloText}>Solo Shift</Text>
                <Text style={styles.soloSubtext}>You've got this!</Text>
              </View>
            )}
          </View>
        )}

        {loadingTeam && (
          <View style={styles.section}>
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={COLORS.vegasGold} />
              <Text style={styles.loadingText}>Loading shift coverage...</Text>
            </View>
          </View>
        )}

        {/* Notes Section */}
        {assignment.notes && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="document-text" size={20} color={COLORS.vegasGold} />
              <Text style={styles.sectionTitle}>Notes</Text>
            </View>
            <Text style={styles.notesText}>{assignment.notes}</Text>
          </View>
        )}

        {/* History Section - Audit Trail */}
        {historyData.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons name="time" size={20} color={COLORS.vegasGold} />
              <Text style={styles.sectionTitle}>History</Text>
            </View>

            {loadingHistory ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={COLORS.vegasGold} />
                <Text style={styles.loadingText}>Loading history...</Text>
              </View>
            ) : (
              <View style={styles.historyTimeline}>
                {historyData.map((log, index) => {
                  const actionLabels = {
                    created: '✨ Created',
                    published: '📢 Published',
                    accepted: '✅ Accepted',
                    declined: '❌ Declined',
                    traded: '🔄 Traded',
                    dropped: '📋 Dropped',
                    edited: '✏️ Edited',
                    confirmed: '🔐 Confirmed',
                    checked_in: '🎯 Checked In',
                    checked_out: '👋 Checked Out',
                    completed: '✓ Completed',
                    approved: '👍 Approved',
                    paid: '💰 Paid',
                    cancelled: '⛔ Cancelled',
                    status_change: '🔄 Status Changed'
                  };

                  const actionLabel = actionLabels[log.action] || `${log.action}`;
                  const logDate = new Date(log.changed_at);
                  const timeStr = logDate.toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true
                  });

                  return (
                    <View key={log.id} style={styles.historyItem}>
                      {/* Timeline dot and line */}
                      <View style={styles.historyDot} />
                      {index < historyData.length - 1 && (
                        <View style={styles.historyLine} />
                      )}

                      {/* History card */}
                      <View style={styles.historyCard}>
                        <View style={styles.historyCardHeader}>
                          <Text style={styles.historyAction}>{actionLabel}</Text>
                          <Text style={styles.historyTime}>{timeStr}</Text>
                        </View>

                        {log.changed_by_name && (
                          <Text style={styles.historyUser}>
                            by {log.changed_by_name}
                            {log.changed_by_email && ` (${log.changed_by_email})`}
                          </Text>
                        )}

                        {/* Status transition */}
                        {log.from_status && log.to_status && log.from_status !== log.to_status && (
                          <View style={styles.historyStatusRow}>
                            <Text style={styles.historyStatus}>
                              {log.from_status} → {log.to_status}
                            </Text>
                          </View>
                        )}

                        {/* Metadata details */}
                        {log.metadata && (
                          <View style={styles.historyMetadata}>
                            {log.metadata.reason && (
                              <Text style={styles.historyMetadataText}>
                                Reason: {log.metadata.reason}
                              </Text>
                            )}
                            {log.metadata.notes && (
                              <Text style={styles.historyMetadataText}>
                                Notes: {log.metadata.notes}
                              </Text>
                            )}
                            {log.metadata.traded_to_valet_id && (
                              <Text style={styles.historyMetadataText}>
                                Traded to valet: {log.metadata.traded_to_valet_id}
                              </Text>
                            )}
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}

        {/* Assignment Details */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="information-circle" size={20} color={COLORS.vegasGold} />
            <Text style={styles.sectionTitle}>Details</Text>
          </View>
          <View style={styles.detailsGrid}>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Full Date</Text>
              <Text style={styles.detailValue}>
                {assignmentDate.toLocaleDateString('en-US', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Status</Text>
              <Text style={[styles.detailValue, styles.statusText]}>
                {assignment.status?.toUpperCase() || 'SCHEDULED'}
              </Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Rate Type</Text>
              <Text style={styles.detailValue}>
                {rateType?.toUpperCase() || 'N/A'}
              </Text>
            </View>
          </View>
        </View>

        {/* Bottom spacing */}
        <View style={{height: 100}} />
      </ScrollView>

      {/* Action Buttons */}
      <View style={styles.actionBar}>
        {/* Navigation Button - Show for accepted assignments */}
        {(assignment.status === 'accepted' || assignment.status === 'active') && (
          <TouchableOpacity
            style={styles.navigationButton}
            onPress={handleNavigateToAssignment}>
            <Ionicons
              name="navigate"
              size={20}
              color={COLORS.darkBg}
            />
            <Text style={styles.navigationButtonText}>Navigation</Text>
          </TouchableOpacity>
        )}

        {/* Accept/Decline Buttons for available assignments */}
        {(assignment.status === 'published' || assignment.status === 'pending') && !isActive ? (
          <View style={styles.actionButtonsRow}>
            <TouchableOpacity
              style={[styles.actionButton, styles.acceptButton, styles.actionButtonHalf]}
              onPress={handleAcceptAssignment}>
              <Ionicons
                name="hand-left"
                size={24}
                color={COLORS.darkBg}
              />
              <Text style={styles.actionButtonText}>Accept</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.declineButton, styles.actionButtonHalf]}
              onPress={handleDeclineAssignment}>
              <Ionicons
                name="close-circle"
                size={24}
                color={COLORS.lightText}
              />
              <Text style={[styles.actionButtonText, styles.declineButtonText]}>Decline</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* Main Action Button for other states */
          <TouchableOpacity
            style={[
              styles.actionButton,
              isActive && styles.activeButton,
              // Make button smaller if navigation button is present
              (assignment.status === 'accepted' || assignment.status === 'active') && styles.actionButtonWithNav
            ]}
            onPress={handleStartShift}
            disabled={isActive}>
            <Ionicons
              name={
                isActive
                  ? 'checkmark-circle'
                  : 'arrow-forward-circle'
              }
              size={24}
              color={isActive ? COLORS.vegasGold : COLORS.darkBg}
            />
            <Text style={[styles.actionButtonText, isActive && styles.activeButtonText]}>
              {(assignment.status === 'active' || assignment.status === 'in_progress') && assignment.check_in_time
                ? 'CHECK OUT'
                : 'CHECK IN'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Decline Modal */}
      <Modal
        visible={showDeclineModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowDeclineModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Decline Assignment</Text>
            <Text style={styles.modalSubtitle}>
              Help us improve by letting us know why you're declining this assignment.
            </Text>

            {/* Decline Categories */}
            <Text style={styles.modalLabel}>Reason Category *</Text>
            <View style={styles.categoryButtons}>
              {[
                { key: 'scheduling', label: 'Scheduling Conflict', icon: 'calendar' },
                { key: 'location', label: 'Location/Distance', icon: 'location' },
                { key: 'pay', label: 'Pay Rate', icon: 'cash' },
                { key: 'personal', label: 'Personal Reasons', icon: 'person' },
                { key: 'other', label: 'Other', icon: 'help-circle' }
              ].map(category => (
                <TouchableOpacity
                  key={category.key}
                  style={[
                    styles.categoryButton,
                    declineCategory === category.key && styles.categoryButtonSelected
                  ]}
                  onPress={() => setDeclineCategory(category.key)}>
                  <Ionicons
                    name={category.icon}
                    size={20}
                    color={declineCategory === category.key ? COLORS.darkBg : COLORS.lightText}
                  />
                  <Text style={[
                    styles.categoryButtonText,
                    declineCategory === category.key && styles.categoryButtonTextSelected
                  ]}>
                    {category.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Optional Details */}
            <Text style={styles.modalLabel}>Additional Details (Optional)</Text>
            <TextInput
              style={styles.modalTextInput}
              placeholder="Any specific details..."
              placeholderTextColor={COLORS.mutedText}
              value={declineReason}
              onChangeText={setDeclineReason}
              multiline={true}
              numberOfLines={3}
            />

            {/* Action Buttons */}
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalCancelButton]}
                onPress={() => {
                  setShowDeclineModal(false);
                  setDeclineReason('');
                  setDeclineCategory('');
                }}>
                <Text style={styles.modalCancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.modalSubmitButton]}
                onPress={submitDecline}>
                <Text style={styles.modalSubmitButtonText}>Submit Decline</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  header: {
    backgroundColor: COLORS.cardBackground,
    paddingTop: 50,
    paddingBottom: 24,
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
    position: 'relative',
    overflow: 'hidden',
  },
  headerBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  headerBackgroundImage: {
    opacity: 0.15,
  },
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.darkBg,
    opacity: 0.88,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 20,
    zIndex: 1,
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    padding: 8,
  },
  deleteButton: {
    padding: 8,
    backgroundColor: 'rgba(255, 68, 68, 0.1)',
    borderRadius: 8,
  },
  activeBadgeHeader: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  activeBadgeTextHeader: {
    color: COLORS.darkBg,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Rokkitt-Bold',
  },
  headerDateSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 20,
    zIndex: 1,
  },
  calendarTileLarge: {
    backgroundColor: COLORS.vegasGold,
    borderRadius: 16,
    width: 100,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  calendarDayOfWeek: {
    color: COLORS.darkBg,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
    fontFamily: 'Rokkitt-Bold',
  },
  calendarDate: {
    color: COLORS.darkBg,
    fontSize: 48,
    fontWeight: '900',
    lineHeight: 50,
    fontFamily: 'LibreBaskerville-Bold',
  },
  calendarMonth: {
    color: COLORS.darkBg,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 2,
    fontFamily: 'Rokkitt-Bold',
  },
  headerClientLogo: {
    width: 100,
    height: 100,
    borderRadius: 16,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  headerInfo: {
    flex: 1,
  },
  headerTime: {
    color: COLORS.vegasGold,
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 8,
    fontFamily: 'Rokkitt-Bold',
  },
  headerClient: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
    fontFamily: 'LibreBaskerville-Bold',
  },
  headerLocation: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginBottom: 8,
    fontFamily: 'Rokkitt-Regular',
  },
  productBadge: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  productBadgeText: {
    color: COLORS.vegasGold,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: 'Rokkitt-SemiBold',
  },
  content: {
    flex: 1,
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.1)',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  sectionTitle: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontFamily: 'LibreBaskerville-Bold',
  },
  rewardsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  payCard: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  xpCard: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 2,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  rewardLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    fontFamily: 'Rokkitt-Regular',
  },
  payAmount: {
    color: COLORS.vegasGold,
    fontSize: 32,
    fontWeight: '900',
    fontFamily: 'LibreBaskerville-Bold',
  },
  paySubtext: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 4,
    fontFamily: 'Rokkitt-Regular',
  },
  toggleHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
  },
  toggleHintText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontStyle: 'italic',
    fontFamily: 'Rokkitt-Regular',
  },
  xpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  xpAmount: {
    color: COLORS.vegasGold,
    fontSize: 24,
    fontWeight: '800',
    fontFamily: 'LibreBaskerville-Bold',
  },
  shiftGroup: {
    marginBottom: 20,
  },
  shiftGroupLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontFamily: 'Rokkitt-SemiBold',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 12,
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontFamily: 'Rokkitt-Regular',
  },
  soloCard: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(174, 163, 109, 0.3)',
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  soloText: {
    color: COLORS.vegasGold,
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'LibreBaskerville-Bold',
  },
  soloSubtext: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontStyle: 'italic',
    fontFamily: 'Rokkitt-Italic',
  },
  teamGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  teammateCard: {
    alignItems: 'center',
    width: 80,
  },
  teammateAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    marginBottom: 8,
  },
  teammateAvatarActive: {
    borderColor: COLORS.vegasGold,
    borderWidth: 3,
  },
  teammateAvatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  teammateInitials: {
    color: COLORS.vegasGold,
    fontSize: 24,
    fontWeight: '800',
    fontFamily: 'LibreBaskerville-Bold',
  },
  teammateName: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    fontFamily: 'Rokkitt-SemiBold',
  },
  teammateTime: {
    color: COLORS.textSecondary,
    fontSize: 10,
    textAlign: 'center',
    marginTop: 2,
    fontFamily: 'Rokkitt-Regular',
  },
  notesText: {
    color: COLORS.textPrimary,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'Rokkitt-Regular',
  },
  detailsGrid: {
    gap: 16,
  },
  detailItem: {
    gap: 6,
  },
  detailLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontFamily: 'Rokkitt-SemiBold',
  },
  detailValue: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Rokkitt-Regular',
  },
  statusText: {
    color: COLORS.vegasGold,
  },
  actionBar: {
    padding: 16,
    backgroundColor: COLORS.cardBackground,
    borderTopWidth: 2,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 12,
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
    flex: 1,
  },
  actionButtonWithNav: {
    flex: 2, // Take more space when navigation button is present
  },
  acceptButton: {
    backgroundColor: '#4CAF50', // Green for accept action
    shadowColor: '#4CAF50',
  },
  activeButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
  },
  actionButtonText: {
    color: COLORS.darkBg,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontFamily: 'LibreBaskerville-Bold',
  },
  activeButtonText: {
    color: COLORS.vegasGold,
  },
  navigationButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.8)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 6,
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  navigationButtonText: {
    color: COLORS.darkBg,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: 'LibreBaskerville-Bold',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 12,
    flex: 1,
  },
  actionButtonHalf: {
    flex: 1,
  },
  declineButton: {
    backgroundColor: '#8B2828', // Deep, sophisticated red
    borderWidth: 2,
    borderColor: '#6B1F1F',
    shadowColor: '#8B2828',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  declineButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 24,
    textAlign: 'center',
    lineHeight: 20,
  },
  modalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  categoryButtons: {
    gap: 8,
    marginBottom: 20,
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.mutedText,
    backgroundColor: 'transparent',
  },
  categoryButtonSelected: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  categoryButtonText: {
    marginLeft: 12,
    fontSize: 14,
    color: COLORS.lightText,
  },
  categoryButtonTextSelected: {
    color: COLORS.darkBg,
    fontWeight: '600',
  },
  modalTextInput: {
    borderWidth: 1,
    borderColor: COLORS.mutedText,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.darkBg,
    marginBottom: 24,
    textAlignVertical: 'top',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCancelButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.mutedText,
  },
  modalSubmitButton: {
    backgroundColor: COLORS.vegasGold,
  },
  modalCancelButtonText: {
    color: COLORS.lightText,
    fontSize: 14,
    fontWeight: '600',
  },
  modalSubmitButtonText: {
    color: COLORS.darkBg,
    fontSize: 14,
    fontWeight: '700',
  },
  // History/Timeline styles
  historyTimeline: {
    marginLeft: 16,
    marginVertical: 8,
  },
  historyItem: {
    flex: 1,
    marginBottom: 24,
    position: 'relative',
  },
  historyDot: {
    position: 'absolute',
    left: -36,
    top: 6,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.vegasGold,
    borderWidth: 2,
    borderColor: COLORS.cardBackground,
    zIndex: 2,
  },
  historyLine: {
    position: 'absolute',
    left: -30,
    top: 30,
    width: 2,
    bottom: -24,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
  },
  historyCard: {
    backgroundColor: 'rgba(174, 163, 109, 0.08)',
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.vegasGold,
    marginLeft: 0,
  },
  historyCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  historyAction: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Rokkitt-SemiBold',
    flex: 1,
  },
  historyTime: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontFamily: 'Rokkitt-Regular',
  },
  historyUser: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 6,
    fontFamily: 'Rokkitt-Regular',
  },
  historyStatusRow: {
    marginVertical: 6,
  },
  historyStatus: {
    color: COLORS.vegasGold,
    fontSize: 11,
    fontWeight: '600',
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    overflow: 'hidden',
    fontFamily: 'Rokkitt-SemiBold',
  },
  historyMetadata: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.1)',
  },
  historyMetadataText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginBottom: 4,
    fontFamily: 'Rokkitt-Regular',
  },
});

export default AssignmentDetailScreen;
