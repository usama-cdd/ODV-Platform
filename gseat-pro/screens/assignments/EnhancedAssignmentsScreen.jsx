// screens/assignments/EnhancedAssignmentsScreen.jsx
// Clean focused assignment screen: My Assignments, Open, Schedules

import React, {useState, useEffect, useMemo, useCallback} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Alert,
  ScrollView,
  TextInput,
  Image,
  ImageBackground,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {getUserAssignments, getAvailableAssignments, acceptAssignment} from '../../services/getUserAssignments';
import {useLocationContext} from '../../hooks/useLocationContext';
import HeaderDropdownMenu from '../../components/common/HeaderDropdownMenu';
import EnhancedTabHeader from '../../components/common/EnhancedTabHeader';
import WeekDataService from '../../services/WeekDataService';
import LocationSelectorDropdown from '../../components/assignments/LocationSelectorDropdown';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';
import {getISOWeek, startOfWeek, endOfWeek, format} from 'date-fns';
import { formatValetPay, calculateEstimatedValetPay } from '../../utils/valetPayCalculations';
import LocationAccessService from '../../services/LocationAccessService';
import AssignmentActionTrackingService from '../../services/assignments/AssignmentActionTrackingService.js';


/**
 * Sanitize assignment for navigation params
 * Converts Date objects to ISO strings to avoid React Navigation serialization warnings
 * Preserves important fields like logo and valet_rate
 */
const sanitizeAssignmentForNavigation = (assignment) => {
  if (!assignment) return null;

  const sanitized = {...assignment};

  // Preserve raw data if it exists
  if (assignment.raw) {
    sanitized.raw = {...assignment.raw};
  }

  // Convert any Date objects to ISO strings
  if (sanitized.displayDate instanceof Date) {
    sanitized.displayDate = sanitized.displayDate.toISOString();
  }
  if (sanitized.date instanceof Date) {
    sanitized.date = sanitized.date.toISOString();
  }
  if (sanitized.raw?.date instanceof Date) {
    sanitized.raw = {...sanitized.raw, date: sanitized.raw.date.toISOString()};
  }

  // Ensure logo and important fields are preserved
  if (!sanitized.client_logo && assignment.client_logo) {
    sanitized.client_logo = assignment.client_logo;
  }
  if (!sanitized.client_logo && assignment.raw?.client_logo) {
    sanitized.client_logo = assignment.raw.client_logo;
  }

  // Ensure rate fields are preserved
  if (!sanitized.valet_rate && assignment.valet_rate) {
    sanitized.valet_rate = assignment.valet_rate;
  }
  if (!sanitized.rate_type && assignment.rate_type) {
    sanitized.rate_type = assignment.rate_type;
  }

  // Preserve metadata (which contains logo and rate info for quick assignments)
  if (!sanitized.metadata && assignment.metadata) {
    sanitized.metadata = assignment.metadata;
  }

  return sanitized;
};

const EnhancedAssignmentsScreen = () => {
  const navigation = useNavigation();
  const {setActiveAssignment, assignmentId: currentAssignmentId} = useLocationContext();

  // State
  const [assignmentBuckets, setAssignmentBuckets] = useState({
    open: [],
    upcoming: [],
    schedules: [],
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('upcoming');
  const [currentUser, setCurrentUser] = useState(null);

  // Enhanced header state
  const [weekData, setWeekData] = useState({
    projectedEarnings: 0,
    projectedHours: 0,
    actualEarnings: 0,
    actualHours: 0,
  });
  const [currentWeekOffset, setCurrentWeekOffset] = useState(0);

  // Schedules tab state
  const [selectedScheduleWeek, setSelectedScheduleWeek] = useState(() => {
    return getISOWeek(new Date());
  });


  const [selectedScheduleYear, setSelectedScheduleYear] = useState(() => {
    return new Date().getFullYear();
  });
  const [selectedScheduleClient, setSelectedScheduleClient] = useState(null);
  const [selectedScheduleLocation, setSelectedScheduleLocation] = useState(null);
  const [rosteredClients, setRosteredClients] = useState([]);
  const [rosteredLocations, setRosteredLocations] = useState([]);
  const [isCouncil, setIsCouncil] = useState(false);

  // Calculate assignment counts by section
  const assignmentCounts = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);

    const upcoming = assignmentBuckets.upcoming || [];

    const todayCount = upcoming.filter(a => {
      const date = new Date(a.displayDate || a.raw?.date || a.date);
      date.setHours(0, 0, 0, 0);
      return date.getTime() === today.getTime();
    }).length;

    const upcomingCount = upcoming.filter(a => {
      const date = new Date(a.displayDate || a.raw?.date || a.date);
      date.setHours(0, 0, 0, 0);
      return date > today && date < nextWeek;
    }).length;

    const nextWeekCount = upcoming.filter(a => {
      const date = new Date(a.displayDate || a.raw?.date || a.date);
      date.setHours(0, 0, 0, 0);
      return date >= nextWeek;
    }).length;

    return {
      today: todayCount,
      upcoming: upcomingCount,
      nextWeek: nextWeekCount,
      open: (assignmentBuckets.open || []).length,
      total: upcoming.length,
    };
  }, [assignmentBuckets]);

  const tabConfig = [
    {key: 'upcoming', label: 'My Assignments', count: assignmentCounts.total},
    {key: 'open', label: 'Open', count: assignmentCounts.open},
    {key: 'schedules', label: 'Schedules', count: 0},
  ];

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setCurrentUser(session?.user || null);
    });

    const getCurrentUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);

      // Load initial week data
      if (user) {
        try {
          const initialWeekData = await WeekDataService.getWeekData(0, user.id);
          setWeekData(initialWeekData);
        } catch (error) {
          logger.error('Error loading initial week data:', error);
        }
      }
    };

    getCurrentUser();
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (activeTab) {
      loadMyAssignments(activeTab);
      if (activeTab === 'schedules') {
        fetchRosteredClients();
        fetchRosteredLocations();
      }
    }
  }, [activeTab]);





  // Generate mock team members for demonstration
  const generateMockTeamMembers = (assignment) => {
    const mockTeamMembers = [
      { id: 'valet-1', first_name: 'Alex', last_name: 'Johnson', avatar_url: null },
      { id: 'valet-2', first_name: 'Sarah', last_name: 'Chen', avatar_url: null },
      { id: 'valet-3', first_name: 'Mike', last_name: 'Rodriguez', avatar_url: null },
      { id: 'valet-4', first_name: 'Emma', last_name: 'Davis', avatar_url: null },
    ];

    // Randomly assign 1-3 team members to each assignment
    const teamSize = Math.floor(Math.random() * 3) + 1;
    const shuffled = mockTeamMembers.sort(() => 0.5 - Math.random());
    return shuffled.slice(0, teamSize);
  };

  const fetchRosteredClients = async () => {
    try {
      const {data: {user}} = await supabase.auth.getUser();
      if (!user) return;

      // Get user's valet profile first
      const { data: valetProfile } = await supabase
        .from('valets')
        .select('id')
        .eq('auth_user_id', user.id)
        .single();

      if (!valetProfile) {
        setRosteredClients([]);
        setIsCouncil(false);
        return;
      }

      // Check if user is council using LocationAccessService
      const locationAccess = await LocationAccessService.getAccessibleLocations(
        valetProfile.id,
        { includeOverride: false }
      );

      const userIsCouncil = locationAccess.hasOverrideAccess;
      setIsCouncil(userIsCouncil);

      if (userIsCouncil) {
        // Council sees all clients
        const {data: allClients} = await supabase
          .from('clients')
          .select('id, name, display_name, logo_url')
          .order('name');

        if (allClients) {
          setRosteredClients(
            allClients.map(client => ({
              id: client.id,
              name: client.display_name || client.name,
              logo: client.logo_url,
            }))
          );
        }
      } else {
        // Get unique clients from authorized locations
        const authorizedLocations = locationAccess.authorizedLocations || [];

        if (authorizedLocations.length === 0) {
          setRosteredClients([]);
          return;
        }

        // Extract unique clients from authorized locations
        const clientMap = new Map();
        authorizedLocations.forEach(location => {
          const clients = location.clients || [];
          clients.forEach(client => {
            if (client && !clientMap.has(client.id)) {
              clientMap.set(client.id, {
                id: client.id,
                name: client.display_name || client.name,
                logo: client.logo_url,
              });
            }
          });
        });

        setRosteredClients(Array.from(clientMap.values()));
      }
    } catch (error) {
      logger.error('Error fetching rostered clients:', error);
    }
  };

  const fetchRosteredLocations = async () => {
    try {
      const {data: {user}} = await supabase.auth.getUser();
      if (!user) return;

      // Get user's valet profile
      const { data: valetProfile } = await supabase
        .from('valets')
        .select('id')
        .eq('auth_user_id', user.id)
        .single();

      if (!valetProfile) {
        logger.warn('No valet profile found for user');
        setRosteredLocations([]);
        setIsCouncil(false);
        return;
      }

      // Use badge-aware location access service
      const locationAccess = await LocationAccessService.getAccessibleLocations(
        valetProfile.id,
        { includeOverride: false } // Only show authorized locations in filter
      );

      if (locationAccess.error) {
        logger.error('Error getting accessible locations:', locationAccess.error);
        setRosteredLocations([]);
        setIsCouncil(false);
        return;
      }

      // Set council status
      setIsCouncil(locationAccess.hasOverrideAccess);

      // Format locations with client info (already included from LocationAccessService)
      const formattedLocations = (locationAccess.authorizedLocations || []).map(location => {
        // Extract client info from the location object (populated by LocationAccessService)
        const clientInfo = location.clients?.[0] || {};

        return {
          id: location.id,
          name: location.display_name || location.location_name || location.name,
          address: location.street_address || location.address,
          city: location.city,
          state: location.state,
          client_name: clientInfo.name || clientInfo.display_name,
          logo_url: clientInfo.logo_url,
          client_id: clientInfo.id
        };
      });

      setRosteredLocations(formattedLocations);

      logger.debug(`Loaded ${formattedLocations.length} rostered locations with client logos for schedules filter`);

    } catch (error) {
      logger.error('Error fetching rostered locations:', error);
      setRosteredLocations([]);
      setIsCouncil(false);
    }
  };

  const loadMyAssignments = async tab => {
    try {
      setLoading(true);
      logger.debug(`Loading assignments for tab: ${tab}`);

      if (tab === 'open') {
        logger.debug('Fetching open assignments...');
        const openAssignments = await getAvailableAssignments('upcoming');
        logger.debug(`Got ${openAssignments.length} open assignments`);

        setAssignmentBuckets(prev => ({
          ...prev,
          open: openAssignments,
        }));
      } else if (tab === 'schedules') {
        logger.debug('Fetching schedule assignments...');

        // For schedules, show ALL assignments (not just open) at rostered locations
        const {data: {user}} = await supabase.auth.getUser();
        if (!user) {
          setAssignmentBuckets(prev => ({...prev, schedules: []}));
          return;
        }

        let scheduleAssignments = [];

        // Get user's valet profile
        const { data: valetProfile } = await supabase
          .from('valets')
          .select('id')
          .eq('auth_user_id', user.id)
          .single();

        if (!valetProfile) {
          setAssignmentBuckets(prev => ({...prev, schedules: []}));
          return;
        }

        // Check if user is council using LocationAccessService
        const locationAccess = await LocationAccessService.getAccessibleLocations(
          valetProfile.id,
          { includeOverride: false }
        );

        const userIsCouncil = locationAccess.hasOverrideAccess;

        if (userIsCouncil) {
          // Council sees ALL assignments everywhere
          const {data: allAssignments} = await supabase
            .from('assignments')
            .select(`
              *,
              locations (
                id,
                location_name,
                client_id,
                clients!locations_client_id_fkey (
                  id,
                  name,
                  display_name,
                  logo_url
                )
              ),
              products (
                id,
                name,
                valetPayout,
                payType
              )
            `)
            .gte('date', new Date().toISOString().split('T')[0])
            .order('date', {ascending: true})
            .order('start_time', {ascending: true});

          scheduleAssignments = (allAssignments || []).map(a => ({
            ...a,
            id: a.id,
            location: a.locations?.location_name || 'Unknown',
            location_id: a.location_id,
            client_name: a.locations?.clients?.display_name || a.locations?.clients?.name || 'Unknown',
            client_id: a.locations?.client_id,
            client_logo: a.locations?.clients?.logo_url,
            displayDate: a.date,
            start_time: a.start_time,
            end_time: a.end_time,
            valet_rate: a.products?.valetPayout || 20, // Rate comes from product
            rate_type: a.products?.payType || 'hourly',
            valet_payout: a.valet_payout, // Final amount due (if calculated)
            product_name: a.products?.name,
            raw: a,
          }));
        } else {
          // Get user's authorized locations using LocationAccessService
          const authorizedLocations = locationAccess.authorizedLocations || [];
          const rosteredLocationIds = authorizedLocations.map(loc => loc.id);

          if (rosteredLocationIds.length > 0) {
            // Get ALL assignments at rostered locations (both taken and open)
            const {data: allAssignments} = await supabase
              .from('assignments')
              .select(`
                *,
                locations (
                  id,
                  location_name,
                  client_id,
                  clients!locations_client_id_fkey (
                    id,
                    name,
                    display_name,
                    logo_url
                  )
                ),
                products (
                  id,
                  name,
                  valet_rate,
                  rate_type
                )
              `)
              .in('location_id', rosteredLocationIds)
              .gte('date', new Date().toISOString().split('T')[0])
              .order('date', {ascending: true})
              .order('start_time', {ascending: true});

            scheduleAssignments = (allAssignments || []).map(a => ({
              ...a,
              id: a.id,
              location: a.locations?.location_name || 'Unknown',
              location_id: a.location_id,
              client_name: a.locations?.clients?.display_name || a.locations?.clients?.name || 'Unknown',
              client_id: a.locations?.client_id,
              client_logo: a.locations?.clients?.logo_url,
              displayDate: a.date,
              start_time: a.start_time,
              end_time: a.end_time,
              valet_rate: a.products?.valet_rate || 20, // Rate comes from product
              rate_type: a.products?.rate_type || 'hourly',
              valet_payout: a.valet_payout, // Final amount due (if calculated)
              product_name: a.products?.name,
              raw: a,
            }));
          }
        }

        logger.debug(`Got ${scheduleAssignments.length} schedule assignments`);
        setAssignmentBuckets(prev => ({
          ...prev,
          schedules: scheduleAssignments,
        }));
      } else {
        // upcoming tab
        logger.debug('Fetching upcoming user assignments...');
        const userAssignments = await getUserAssignments('upcoming');
        logger.debug(`Got ${userAssignments.length} user assignments`);

        setAssignmentBuckets(prev => ({
          ...prev,
          upcoming: userAssignments,
        }));
      }
      logger.debug('Assignments loaded successfully');
    } catch (error) {
      logger.error('Error loading assignments:', error);
      Alert.alert('Error', `Failed to load assignments: ${error.message || 'Unknown error'}`);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadMyAssignments(activeTab);
  };

  // Enhanced header handlers
  const handleTabChange = (tabKey) => {
    // Map header tabs to assignment tabs
    switch (tabKey) {
      case 'assignments':
        setActiveTab('upcoming');
        break;
      case 'tickets':
        navigation.navigate('Tickets');
        break;
      case 'earnings':
        navigation.navigate('Earnings');
        break;
      case 'profile':
        navigation.navigate('Profile');
        break;
      default:
        break;
    }
  };

  const handleWeekChange = async (direction) => {
    const newOffset = currentWeekOffset + direction;
    setCurrentWeekOffset(newOffset);

    try {
      if (currentUser?.id) {
        const newWeekData = await WeekDataService.getWeekData(newOffset, currentUser.id);
        setWeekData(newWeekData);
        logger.info(`Week changed to offset: ${newOffset}`, newWeekData);
      }
    } catch (error) {
      logger.error('Error loading week data:', error);
    }
  };

  const handleCreatePress = () => {
    navigation.navigate('QuickCreateAssignment');
  };

  const handleAcceptAssignment = async (assignment) => {
    try {
      setLoading(true);

      // Track acceptance action
      await AssignmentActionTrackingService.trackAssignmentAccept(
        assignment.id,
        user?.id,
        assignment
      );

      const result = await acceptAssignment(assignment.id);

      if (result.success) {
        Alert.alert(
          'Assignment Accepted!',
          `You've accepted the assignment at ${assignment.location}`,
          [
            {text: 'OK', onPress: () => {
              loadMyAssignments('open');
              loadMyAssignments('upcoming'); // Refresh upcoming too
              setActiveTab('upcoming'); // Switch to upcoming tab
            }}
          ]
        );
      } else {
        Alert.alert('Error', result.error || 'Failed to accept assignment. It may have been taken by another valet.');
      }
    } catch (error) {
      logger.error('Error accepting assignment:', error);
      Alert.alert('Error', 'Failed to accept assignment. It may have been taken by another valet.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeclineAssignment = async (assignment) => {
    Alert.alert(
      'Decline Assignment?',
      `Are you sure you want to decline this shift at ${assignment.location}?\n\nThis helps us improve assignment matching.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Decline',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);

              // Track decline action with basic reason
              await AssignmentActionTrackingService.trackAssignmentDecline(
                assignment.id,
                user?.id,
                assignment,
                'Declined from assignment list',
                'other' // Default category for quick declines
              );

              const { error } = await supabase
                .from('assignments')
                .update({
                  status: 'published', // Return to published/open state
                  valet_id: null, // Remove valet assignment
                  updated_at: new Date().toISOString()
                })
                .eq('id', assignment.id);

              if (error) {
                throw error;
              }

              Alert.alert('Assignment Declined', 'Thank you for your feedback. The assignment has been returned to the open pool.');
              loadMyAssignments('upcoming'); // Refresh to remove from list
            } catch (error) {
              logger.error('Error declining assignment:', error);
              Alert.alert('Error', 'Failed to decline assignment. Please try again.');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  const updateAssignmentStatus = async (assignmentId, status) => {
    try {
      const { data, error } = await supabase
        .from('assignments')
        .update({ 
          status: status,
          updated_at: new Date().toISOString()
        })
        .eq('id', assignmentId)
        .select()
        .single();

      if (error) {
        logger.error('Error updating assignment status:', error);
        throw error;
      }

      logger.debug(`Assignment ${assignmentId} status updated to ${status}`);
      return data;
    } catch (error) {
      logger.error('Failed to update assignment status:', error);
      throw error;
    }
  };

  const handleSelectAssignment = assignment => {
    const currentUserId = currentUser?.id;
    if (currentUserId && assignment.valet_id !== currentUserId) {
      Alert.alert(
        'Not Your Assignment',
        'You can only activate your own assignments.',
        [{text: 'OK'}],
      );
      return;
    }

    setActiveAssignment(assignment);

    Alert.alert(
      'Assignment Selected',
      `You are now working at ${assignment.location} - ${assignment.client_name}`,
      [
        {
          text: 'Go to GSEATer',
          onPress: async () => {
            try {
              // Update status to 'approved' in database
              await updateAssignmentStatus(assignment.id, 'approved');
              console.log('Assignment status updated to approved');
              
              // Navigate to TicketList
              navigation.navigate('TicketList', { assignmentId: assignment.id });
            } catch (error) {
              logger.error('Error updating assignment status:', error);
              Alert.alert('Error', 'Failed to update assignment status. Please try again.');
            }
          },
        },
        {text: 'Stay Here', style: 'cancel'},
      ],
    );
  };


  // Get status styling info
  const getStatusInfo = (status) => {
    switch (status) {
      case 'active':
      case 'in_progress':
        return {
          label: 'IN PROGRESS',
          color: '#4ade80', // green
          icon: 'play-circle',
          borderColor: 'rgba(74, 222, 128, 0.4)',
          backgroundColor: 'rgba(74, 222, 128, 0.1)',
        };
      case 'completed':
        return {
          label: 'COMPLETED',
          color: '#60a5fa', // blue
          icon: 'checkmark-circle',
          borderColor: 'rgba(96, 165, 250, 0.4)',
          backgroundColor: 'rgba(96, 165, 250, 0.1)',
        };
      case 'approved':
        return {
          label: 'APPROVED',
          color: '#a78bfa', // purple
          icon: 'checkmark-done-circle',
          borderColor: 'rgba(167, 139, 250, 0.4)',
          backgroundColor: 'rgba(167, 139, 250, 0.1)',
        };
      case 'accepted':
        return {
          label: 'UPCOMING',
          color: COLORS.vegasGold,
          icon: 'calendar',
          borderColor: 'rgba(174, 163, 109, 0.4)',
          backgroundColor: 'rgba(174, 163, 109, 0.1)',
        };
      case 'published':
        return {
          label: 'OPEN',
          color: '#fbbf24', // amber
          icon: 'megaphone',
          borderColor: 'rgba(251, 191, 36, 0.4)',
          backgroundColor: 'rgba(251, 191, 36, 0.1)',
        };
      case 'offered':
        return {
          label: 'OFFERED TO YOU',
          color: '#f97316', // orange
          icon: 'mail',
          borderColor: 'rgba(249, 115, 22, 0.4)',
          backgroundColor: 'rgba(249, 115, 22, 0.1)',
        };
      default:
        return {
          label: status?.toUpperCase() || 'PENDING',
          color: '#9ca3af', // gray
          icon: 'time',
          borderColor: 'rgba(156, 163, 175, 0.4)',
          backgroundColor: 'rgba(156, 163, 175, 0.1)',
        };
    }
  };

  const renderAssignment = ({item}) => {
    const isActive = item.id === currentAssignmentId;
    const isMyAssignment = currentUser?.id ? item.valet_id === currentUser.id : true;
    const isOpenAssignment = activeTab === 'open' && !item.valet_id;
    const isOffered = item.status === 'offered' && isMyAssignment;
    const assignmentDate = new Date(item.displayDate || item.raw?.date || item.date);
    const statusInfo = getStatusInfo(item.status);

    // Calculate time difference for TODAY/TOMORROW label
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const itemDate = new Date(assignmentDate);
    itemDate.setHours(0, 0, 0, 0);

    const isToday = itemDate.getTime() === today.getTime();
    const isTomorrow = itemDate.getTime() === tomorrow.getTime();
    const timeLabel = isToday ? 'TODAY' : isTomorrow ? 'TOMORROW' : null;

    // Calculate estimated earnings and XP using valet pay calculations
    // Get valet rate from item, raw data, or metadata (for quick assignments)
    const valetRate = item.valet_rate ||
                      item.raw?.valet_rate ||
                      item.metadata?.valet_rate ||
                      item.base_rate ||
                      25;
    const rateType = item.rate_type ||
                     item.raw?.rate_type ||
                     item.metadata?.rate_type ||
                     'hourly';

    // Create product object with correct field names for calculateValetPay
    // calculateValetPay looks for 'payRate' or 'valetPayout'
    const product = {
      payRate: valetRate,  // This is what calculateValetPay expects
      valetPayout: valetRate,
      rate_type: rateType
    };

    // Determine whether to show hourly or flat rate based on rate_type
    const isFlatRate = rateType?.toLowerCase() === 'flat';

    // Use valet pay calculation utility to ensure we show valet earnings, not client charges
    const estimatedPay = formatValetPay(item, product, {
      showHourly: !isFlatRate,  // Show hourly only if NOT a flat rate
      showEstimated: true
    });

    const estimatedXP = item.raw?.xp_reward || 50;

    // Check if user has badge access (simplified - expand based on your badge logic)
    const hasBadgeAccess = true; // TODO: Check actual badge permissions

    return (
      <TouchableOpacity
        style={[
          styles.assignmentCard,
          {
            borderColor: statusInfo.borderColor,
            backgroundColor: statusInfo.backgroundColor,
          },
          isActive && styles.activeCard,
          !isMyAssignment && !isOpenAssignment && styles.otherValetCard,
          isOpenAssignment && styles.openCard,
          isOpenAssignment && !hasBadgeAccess && styles.noBadgeCard,
          (isToday || isTomorrow) && activeTab === 'upcoming' && styles.urgentCard,
        ]}
        onPress={() => {
          // Navigate to detail screen with sanitized assignment
          navigation.navigate('AssignmentDetail', {assignment: sanitizeAssignmentForNavigation(item)});
        }}
        activeOpacity={0.7}>

        {/* Background logo with dark overlay */}
        {item.client_logo && (
          <>
            <ImageBackground
              source={{uri: item.client_logo}}
              style={styles.cardBackgroundImage}
              imageStyle={styles.cardBackgroundImageStyle}
              resizeMode="cover"
            >
              <View style={styles.cardBackgroundOverlay} />
            </ImageBackground>
          </>
        )}

        {/* Status Badge */}
        <View style={[styles.statusBadge, {backgroundColor: statusInfo.color}]}>
          <Ionicons name={statusInfo.icon} size={12} color={COLORS.darkBg} />
          <Text style={styles.statusBadgeText}>{statusInfo.label}</Text>
        </View>

        {!hasBadgeAccess && isOpenAssignment && (
          <View style={styles.permissionBadge}>
            <Ionicons name="lock-closed" size={12} color={COLORS.vegasGold} />
            <Text style={styles.permissionBadgeText}>Requires Permission</Text>
          </View>
        )}

        <View style={styles.cardContent}>
          {/* Left: Calendar Date - Inverted Style */}
          <View style={styles.calendarTileInverted}>
            <Text style={styles.calendarDayOfWeekInverted}>
              {assignmentDate.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()}
            </Text>
            <Text style={styles.calendarDateInverted}>
              {assignmentDate.getDate()}
            </Text>
            <Text style={styles.calendarMonthInverted}>
              {assignmentDate.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}
            </Text>
          </View>

          {/* Middle: Time + Client Info (squeezed) */}
          <View style={styles.cardMainSqueezed}>
            {/* Time Header */}
            <Text style={styles.timeHeaderTextCompact} numberOfLines={1}>
              {item.start_time || 'TBD'} - {item.end_time || 'TBD'}
            </Text>

            {/* Client Info Row with Logo */}
            <View style={styles.clientInfoRow}>
              {/* Client Logo */}
              {item.client_logo ? (
                <Image
                  source={{uri: item.client_logo}}
                  style={styles.clientLogoSmall}
                  resizeMode="contain"
                />
              ) : (
                <View style={styles.clientLogoSmallPlaceholder}>
                  <Ionicons name="business" size={16} color={COLORS.vegasGold} />
                </View>
              )}

              {/* Client Name and Location */}
              <View style={styles.clientTextInfo}>
                <Text style={styles.clientNameCompact} numberOfLines={1}>
                  {item.client_name || 'Unknown Client'}
                </Text>
                <Text style={styles.locationCompact} numberOfLines={1}>
                  {item.location || 'Unknown Location'}
                </Text>
              </View>
            </View>

            {/* Team info and XP */}
            <View style={styles.bottomRowCompact}>
              <View style={styles.xpBadgeCompact}>
                <Ionicons name="flash" size={10} color="#888" />
                <Text style={styles.xpBadgeTextCompact}>+{estimatedXP} XP</Text>
              </View>

              {/* Team members working this shift */}
              {item.team_members && item.team_members.length > 0 && (
                <View style={styles.teamPreview}>
                  <Ionicons name="people" size={10} color={COLORS.vegasGold} />
                  <Text style={styles.teamPreviewText}>
                    +{item.team_members.length} team{item.team_members.length > 1 ? '' : 'mate'}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Right: Pay Rate */}
          <View style={styles.payBadgeRight}>
            <Text style={styles.payBadgeTextRight}>{estimatedPay}</Text>
          </View>
        </View>

        {isOpenAssignment && (
          <View style={styles.assignmentActions}>
            {/* Team collaboration info */}
            {item.team_members && item.team_members.length > 0 && (
              <View style={styles.teamCollaboration}>
                <Text style={styles.teamCollabTitle}>Working with:</Text>
                <View style={styles.teamAvatars}>
                  {item.team_members.slice(0, 3).map((member, index) => (
                    <View key={member.id} style={[styles.teamAvatar, { marginLeft: index > 0 ? -8 : 0 }]}>
                      {member.avatar ? (
                        <Image source={{ uri: member.avatar }} style={styles.teamAvatarImage} />
                      ) : (
                        <View style={styles.teamAvatarPlaceholder}>
                          <Text style={styles.teamAvatarInitial}>
                            {member.first_name?.charAt(0)?.toUpperCase() || '?'}
                          </Text>
                        </View>
                      )}
                      {member.is_favorite && (
                        <View style={styles.favoriteIndicator}>
                          <Ionicons name="star" size={8} color={COLORS.vegasGold} />
                        </View>
                      )}
                    </View>
                  ))}
                  {item.team_members.length > 3 && (
                    <View style={styles.teamAvatarMore}>
                      <Text style={styles.teamAvatarMoreText}>+{item.team_members.length - 3}</Text>
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* Compact accept button */}
            <TouchableOpacity
              style={[styles.acceptButtonCompact, !hasBadgeAccess && styles.requestButtonCompact]}
              onPress={(e) => {
                e.stopPropagation();
                if (hasBadgeAccess) {
                  handleAcceptAssignment(item);
                } else {
                  Alert.alert('Permission Required', 'Please contact your KOT to request access to this location.');
                }
              }}>
              <Ionicons
                name={hasBadgeAccess ? "add-circle" : "mail"}
                size={18}
                color={COLORS.darkBg}
              />
              <Text style={styles.acceptButtonCompactText}>
                {hasBadgeAccess ? 'Accept' : 'Request'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Offered assignments: Show Accept/Decline buttons */}
        {isOffered && (
          <View style={styles.offerActions}>
            <TouchableOpacity
              style={styles.declineButton}
              onPress={(e) => {
                e.stopPropagation();
                handleDeclineAssignment(item);
              }}>
              <Ionicons name="close-circle" size={24} color="#FF6347" />
              <Text style={styles.declineButtonText}>Decline</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.acceptButton}
              onPress={(e) => {
                e.stopPropagation();
                handleAcceptAssignment(item);
              }}>
              <Ionicons name="checkmark-circle" size={24} color={COLORS.darkBg} />
              <Text style={styles.acceptButtonText}>Accept</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* My accepted assignments: Show Start Shift button */}
        {isMyAssignment && !isOpenAssignment && !isOffered && (
          <TouchableOpacity
            style={[styles.selectButton, isActive && styles.activeButton]}
            onPress={(e) => {
              e.stopPropagation();
              handleSelectAssignment(item);
            }}>
            <Text style={[styles.selectButtonText, isActive && styles.activeButtonText]}>
              {isActive ? 'Currently Active' : 'Start Shift'}
            </Text>
            <Ionicons
              name={isActive ? 'checkmark-circle' : 'arrow-forward-circle'}
              size={20}
              color={isActive ? COLORS.vegasGold : COLORS.darkBg}
            />
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  };

  // Determine which data to show with filtering
  const data = useMemo(() => {
    if (activeTab === 'open') {
      return assignmentBuckets.open || [];
    } else if (activeTab === 'schedules') {
      let scheduleData = assignmentBuckets.schedules || [];

      // Filter by selected client if one is selected
      if (selectedScheduleClient) {
        scheduleData = scheduleData.filter(assignment =>
          assignment.client_id === selectedScheduleClient
        );
      }

      // Filter by selected location if one is selected
      if (selectedScheduleLocation) {
        scheduleData = scheduleData.filter(assignment =>
          assignment.location_id === selectedScheduleLocation
        );
      }

      return scheduleData;
    } else {
      return assignmentBuckets.upcoming || [];
    }
  }, [activeTab, assignmentBuckets, selectedScheduleClient, selectedScheduleLocation]);

  const emptyComponent = useMemo(() => (
    <View style={styles.emptyContainer}>
      <Ionicons name="calendar-outline" size={64} color={COLORS.textSecondary} />
      <Text style={styles.emptyText}>
        {activeTab === 'open'
          ? 'No open assignments available'
          : activeTab === 'schedules'
            ? 'No scheduled assignments for selected locations'
            : 'No upcoming assignments'}
      </Text>
    </View>
  ), [activeTab]);

  return (
    <View style={styles.container}>
      {/* Simple Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Assignments</Text>
        </View>
        <View style={styles.headerRight}>
          <HeaderDropdownMenu />
        </View>
      </View>

      {/* Time Period Tabs with Count Badges */}
      <View style={styles.tabContainer}>
        {tabConfig.map(tab => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.activeTab]}
            onPress={() => setActiveTab(tab.key)}>
            <Text
              style={[
                styles.tabText,
                activeTab === tab.key && styles.activeTabText,
              ]}>
              {tab.label}
            </Text>
            {tab.count > 0 && (
              <View style={[styles.countBadge, activeTab === tab.key && styles.countBadgeActive]}>
                <Text style={[styles.countBadgeText, activeTab === tab.key && styles.countBadgeTextActive]}>
                  {tab.count > 99 ? '99+' : tab.count}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {/* Week Selector - Simple and Clean */}
      {activeTab === 'upcoming' && (
        <View style={styles.weekSelector}>
          <TouchableOpacity
            style={styles.weekArrow}
            onPress={() => handleWeekChange(-1)}
          >
            <Ionicons name="chevron-back" size={20} color={COLORS.vegasGold} />
          </TouchableOpacity>

          <View style={styles.weekInfo}>
            <Text style={styles.weekDisplay}>
              {WeekDataService.formatWeekDisplay(WeekDataService.getWeekDates(currentWeekOffset))}
            </Text>
            <View style={styles.weekStats}>
              <Text style={styles.weekEarnings}>
                ${weekData.projectedEarnings || 0} projected
              </Text>
              <Text style={styles.weekHours}>
                {weekData.projectedHours || 0}h scheduled
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.weekArrow}
            onPress={() => handleWeekChange(1)}
          >
            <Ionicons name="chevron-forward" size={20} color={COLORS.vegasGold} />
          </TouchableOpacity>
        </View>
      )}



      {/* Schedules Location Filter with Client Logos */}
      {activeTab === 'schedules' && rosteredLocations.length > 0 && (
        <>
          <LocationSelectorDropdown
            locations={rosteredLocations}
            selectedLocation={selectedScheduleLocation}
            onSelectLocation={setSelectedScheduleLocation}
            placeholder="Select a location to view schedule"
          />

          {/* Secondary Client Filter - Optional */}
          {rosteredClients.length > 1 && (
            <View style={styles.secondaryFilterContainer}>
              <Text style={styles.secondaryFilterLabel}>
                <Ionicons name="business" size={14} color={COLORS.textSecondary} /> Client Filter
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.secondaryFilterScroll}>
                {/* "All" option */}
                <TouchableOpacity
                  style={[
                    styles.secondaryFilterBadge,
                    !selectedScheduleClient && styles.secondaryFilterBadgeSelected,
                  ]}
                  onPress={() => setSelectedScheduleClient(null)}>
                  <Text
                    style={[
                      styles.secondaryFilterText,
                      !selectedScheduleClient && styles.secondaryFilterTextSelected,
                    ]}>
                    All
                  </Text>
                </TouchableOpacity>

                {rosteredClients.map(client => (
                  <TouchableOpacity
                    key={client.id}
                    style={[
                      styles.secondaryFilterBadge,
                      selectedScheduleClient === client.id && styles.secondaryFilterBadgeSelected,
                    ]}
                    onPress={() => setSelectedScheduleClient(client.id)}>
                    <Text
                      style={[
                        styles.secondaryFilterText,
                        selectedScheduleClient === client.id && styles.secondaryFilterTextSelected,
                      ]}
                      numberOfLines={1}>
                      {client.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Info Banner - Explains scrolling */}
          <View style={styles.scheduleInfoBanner}>
            <Ionicons name="information-circle-outline" size={16} color={COLORS.info} />
            <Text style={styles.scheduleInfoText}>
              Scroll down to see assignments across all weeks. Most recent assignments appear first.
            </Text>
          </View>
        </>
      )}



      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.loadingText}>Loading your assignments...</Text>
        </View>
      ) : (
        <FlatList
          data={data}
          renderItem={renderAssignment}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={COLORS.vegasGold}
            />
          }
          ListEmptyComponent={emptyComponent}
        />
      )}

      {/* Quick Create FAB - Plus button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('QuickCreateAssignment')}>
        <Ionicons name="add" size={32} color={COLORS.darkBg} />
      </TouchableOpacity>


    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.darkBg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.3)',
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBackground,
    borderBottomWidth: 2,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activeTab: {
    borderBottomWidth: 3,
    borderBottomColor: COLORS.vegasGold,
  },
  tabText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  activeTabText: {
    color: COLORS.vegasGold,
    fontWeight: '700',
  },
  countBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: COLORS.vegasGold,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  countBadgeActive: {
    backgroundColor: COLORS.vegasGold,
  },
  countBadgeText: {
    color: COLORS.darkBg,
    fontSize: 11,
    fontWeight: '700',
  },
  countBadgeTextActive: {
    color: COLORS.darkBg,
  },
  weekSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(174, 163, 109, 0.05)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  weekArrow: {
    padding: 8,
  },
  weekInfo: {
    flex: 1,
    alignItems: 'center',
  },
  weekDisplay: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.vegasGold,
    marginBottom: 4,
  },
  weekStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  weekEarnings: {
    fontSize: 13,
    color: '#22C55E', // Green color for projected earnings
    fontWeight: '600',
    marginRight: 12,
  },
  weekHours: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  breakdownContainer: {
    backgroundColor: 'rgba(174, 163, 109, 0.05)',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  breakdownItem: {
    alignItems: 'center',
    minWidth: 80,
    paddingHorizontal: 8,
  },
  breakdownCount: {
    color: COLORS.vegasGold,
    fontSize: 24,
    fontWeight: '800',
  },
  breakdownLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
    width: '100%',
  },
  earningsSummary: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
  },
  earningsItem: {
    alignItems: 'center',
    marginHorizontal: 20,
  },
  earningsValue: {
    color: COLORS.vegasGold,
    fontSize: 18,
    fontWeight: '700',
  },
  earningsLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2,
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 12,
  },
  listContent: {
    padding: 16,
  },
  assignmentCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 8,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'rgba(174, 163, 109, 0.2)',
    overflow: 'hidden',
    position: 'relative',
  },
  cardBackgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  cardBackgroundImageStyle: {
    opacity: 0.25,
  },
  cardBackgroundOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.darkBg,
    opacity: 0.75,
  },
  activeCard: {
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
  },
  urgentCard: {
    borderColor: COLORS.vegasGold,
    borderWidth: 2,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    // Removed gold shadow for cleaner look
  },
  otherValetCard: {
    opacity: 0.7,
  },
  openCard: {
    borderColor: 'rgba(174, 163, 109, 0.4)',
    backgroundColor: 'rgba(174, 163, 109, 0.08)',
    // Removed gold shadow for cleaner look
  },
  noBadgeCard: {
    opacity: 0.65,
    borderStyle: 'dashed',
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  statusBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statusBadgeText: {
    color: COLORS.darkBg,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  activeBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  activeBadgeText: {
    color: COLORS.darkBg,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  urgentBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  urgentBadgeText: {
    color: COLORS.darkBg,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  permissionBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  permissionBadgeText: {
    color: COLORS.vegasGold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 1,
  },
  cardMainSqueezed: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  calendarTileLarge: {
    backgroundColor: COLORS.vegasGold,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 60,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 5,
  },
  calendarDayOfWeekLarge: {
    color: COLORS.darkBg,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  calendarDateLarge: {
    color: COLORS.darkBg,
    fontSize: 32,
    fontWeight: '900',
    lineHeight: 34,
  },
  calendarMonthLarge: {
    color: COLORS.darkBg,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 2,
  },

  // Inverted Calendar Styles (Black background, gold text/border)
  calendarTileInverted: {
    backgroundColor: COLORS.darkBg,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 60,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    // Removed gold shadow for cleaner look
  },
  calendarDayOfWeekInverted: {
    color: COLORS.vegasGold,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },
  calendarDateInverted: {
    color: COLORS.vegasGold,
    fontSize: 32,
    fontWeight: '900',
    lineHeight: 34,
  },
  calendarMonthInverted: {
    color: COLORS.vegasGold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginTop: 2,
  },
  timeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  timeHeaderText: {
    fontFamily: 'Rokkitt-Regular',
    color: COLORS.vegasGold,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  clientLogo: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
  },
  clientLogoPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clientInfo: {
    flex: 1,
  },
  timeHeaderTextCompact: {
    fontFamily: 'Rokkitt-Regular',
    color: COLORS.vegasGold,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.3,
    marginBottom: 6,
  },
  clientInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 10,
  },
  clientLogoSmall: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: 'transparent', // Translucent background
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  clientLogoSmallPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clientTextInfo: {
    flex: 1,
  },
  clientNameCompact: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  locationCompact: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 0,
  },
  xpBadgeCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  xpBadgeTextCompact: {
    color: '#888',
    fontSize: 10,
    fontWeight: '600',
  },

  // Bottom row with XP and team info
  bottomRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  teamPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  teamPreviewText: {
    color: COLORS.vegasGold,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  payBadgeRight: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)', // Subtle gold tint
    borderWidth: 0.5, // Thin border instead of thick
    borderColor: COLORS.vegasGold,
    paddingHorizontal: 10,
    paddingVertical: 8, // Reduced from 16
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 60,
    // Removed heavy shadow
  },
  payBadgeTextRight: {
    color: COLORS.vegasGold,
    fontSize: 14, // Slightly smaller
    fontWeight: '700', // Less bold
    letterSpacing: 0.3,
  },
  clientName: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  urgentText: {
    color: COLORS.vegasGold,
  },
  location: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  rewardInfo: {
    alignItems: 'flex-end',
  },
  payAmount: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.vegasGold,
    marginBottom: 4,
  },
  xpRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  xpAmount: {
    color: COLORS.vegasGold,
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  time: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginLeft: 8,
    flex: 1,
  },
  urgentTimeText: {
    color: COLORS.vegasGold,
    fontWeight: '600',
  },
  dateSmall: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  calendarTile: {
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 60,
    // Removed gold shadow for cleaner look
  },
  calendarDayOfWeek: {
    color: COLORS.vegasGold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  calendarDate: {
    color: COLORS.vegasGold,
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 26,
  },
  calendarMonth: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginTop: 1,
  },
  acceptButton: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
    // Removed gold shadow for cleaner look
  },
  requestButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderWidth: 2,
    borderColor: 'rgba(174, 163, 109, 0.5)',
    shadowOpacity: 0.15,
  },
  acceptButtonText: {
    color: COLORS.darkBg,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  // Assignment actions container
  assignmentActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },

  // Team collaboration styles
  teamCollaboration: {
    flex: 1,
    marginRight: 12,
  },
  teamCollabTitle: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 4,
  },
  teamAvatars: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  teamAvatar: {
    position: 'relative',
  },
  teamAvatarImage: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  teamAvatarPlaceholder: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.darkBg,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamAvatarInitial: {
    color: COLORS.vegasGold,
    fontSize: 10,
    fontWeight: '700',
  },
  favoriteIndicator: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: COLORS.darkBg,
    borderRadius: 6,
    width: 12,
    height: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamAvatarMore: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(174, 163, 109, 0.3)',
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -8,
  },
  teamAvatarMoreText: {
    color: COLORS.vegasGold,
    fontSize: 8,
    fontWeight: '700',
  },

  // Compact accept button
  acceptButtonCompact: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  requestButtonCompact: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.5)',
    shadowOpacity: 0.15,
  },
  acceptButtonCompactText: {
    color: COLORS.darkBg,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  selectButton: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
    // Removed gold shadow for cleaner look
  },
  activeButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
  },
  selectButtonText: {
    color: COLORS.darkBg,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  activeButtonText: {
    color: COLORS.vegasGold,
  },
  offerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
  },
  acceptButton: {
    flex: 1,
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 6,
  },
  acceptButtonText: {
    color: COLORS.darkBg,
    fontSize: 14,
    fontWeight: '700',
  },
  declineButton: {
    flex: 1,
    backgroundColor: 'rgba(255, 99, 71, 0.1)',
    borderWidth: 1,
    borderColor: '#FF6347',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 6,
  },
  declineButtonText: {
    color: '#FF6347',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  scheduleWeekSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBackground,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  scheduleWeekArrow: {
    padding: 8,
  },
  scheduleWeekDisplay: {
    flex: 1,
    alignItems: 'center',
  },
  scheduleWeekText: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: '700',
  },
  scheduleWeekDateRange: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  clientSelectorContainer: {
    backgroundColor: COLORS.cardBackground,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  clientSelectorLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  clientScrollContent: {
    flexDirection: 'row',
    gap: 12,
  },
  clientBadge: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(174, 163, 109, 0.4)',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    minWidth: 85,
    // Removed gold shadow for cleaner look
  },
  clientBadgeSelected: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
    shadowOpacity: 0.3,
    elevation: 4,
  },
  clientBadgeLogo: {
    width: 42,
    height: 42,
    borderRadius: 10,
    marginBottom: 6,
    backgroundColor: 'transparent', // Translucent background
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
  },
  clientBadgeIcon: {
    width: 42,
    height: 42,
    borderRadius: 10,
    marginBottom: 6,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clientBadgeName: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
    textAlign: 'center',
  },
  clientBadgeNameSelected: {
    color: COLORS.darkBg,
    fontWeight: '600',
  },

  // New Primary Location Filter Styles
  primaryLocationFilter: {
    backgroundColor: COLORS.cardBackground,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.vegasGold + '40',
  },
  primaryFilterLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.vegasGold,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
  },
  primaryFilterScroll: {
    flexDirection: 'row',
    gap: 12,
  },
  primaryFilterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.vegasGold + '60',
    backgroundColor: COLORS.vegasGold + '20',
    gap: 8,
  },
  primaryFilterBadgeSelected: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  primaryFilterText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.vegasGold,
  },
  primaryFilterTextSelected: {
    color: COLORS.darkBg,
    fontWeight: '700',
  },

  // Secondary Client Filter Styles
  secondaryFilterContainer: {
    backgroundColor: COLORS.cardBackground + '80',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.1)',
  },
  secondaryFilterLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  secondaryFilterScroll: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryFilterBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.textSecondary + '40',
    backgroundColor: COLORS.textSecondary + '10',
  },
  secondaryFilterBadgeSelected: {
    backgroundColor: COLORS.textSecondary + '30',
    borderColor: COLORS.textSecondary,
  },
  secondaryFilterText: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  secondaryFilterTextSelected: {
    color: COLORS.text,
    fontWeight: '600',
  },

  // Info Banner Styles
  scheduleInfoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.info + '20',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.info + '30',
  },
  scheduleInfoText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.info,
    fontWeight: '500',
  },

  fab: {
    position: 'absolute',
    bottom: 30, // Lowered position
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.vegasGold,
    justifyContent: 'center',
    alignItems: 'center',
    // Simple, clean styling - no shadows
  },




});

export default EnhancedAssignmentsScreen;
