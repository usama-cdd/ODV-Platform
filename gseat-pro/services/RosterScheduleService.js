/**
 * RosterScheduleService
 * Provides roster/team schedule visibility at locations
 * Access control: Roster-based for valets, all-active for KOT/Council
 */

import {supabase} from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';
import { getAssignmentDateColumn } from './utils/assignmentDateColumn.js';

const ACTIVE_ASSIGNMENT_STATUSES = [
  'accepted',
  'in_progress',
  'completed',
  'scheduled',
  'published',
];

/**
 * Check if user can view schedule at a location
 * @param {string} locationId - Location to check
 * @param {string} valetId - User requesting access
 * @returns {Promise<boolean>}
 */
export const canViewLocationSchedule = async (locationId, valetId) => {
  try {
    // Check for KOT/Council badge (can view any active location)
    const {data: userBadges} = await supabase
      .from('badge_assignments')
      .select(`
        badge_type,
        badge_definitions (
          badge_key,
          badge_name,
          badge_type,
          metadata
        )
      `)
      .eq('valet_id', valetId)
      .eq('is_active', true);

    const isKOT = userBadges?.some(b => {
      const badgeType = b.badge_type?.toLowerCase() || '';
      const metadata = b.badge_definitions?.metadata;
      return badgeType.includes('kot') ||
             metadata?.permissions?.includes('locations:all') ||
             metadata?.permissions?.admin === true ||
             metadata?.permissions?.manage_valets === true;
    });

    const isCouncil = userBadges?.some(b => {
      const badgeType = b.badge_type?.toLowerCase() || '';
      const metadata = b.badge_definitions?.metadata;
      return badgeType.includes('council') ||
             metadata?.permissions?.includes('locations:all') ||
             metadata?.permissions?.admin === true ||
             metadata?.permissions?.full_access === true ||
             metadata?.permissions?.manage_valets === true;
    });

    // KOT/Council: Check if location is ACTIVE (has assignments in 21-day window)
    if (isKOT || isCouncil) {
      const today = new Date();
      const lastWeekStart = new Date(today);
      lastWeekStart.setDate(today.getDate() - 7);
      const nextWeekEnd = new Date(today);
      nextWeekEnd.setDate(today.getDate() + 14);

      const startDate = lastWeekStart.toISOString().split('T')[0];
      const endDate = nextWeekEnd.toISOString().split('T')[0];

      const dateColumn = await getAssignmentDateColumn();

      let activeQuery = supabase
        .from('assignments')
        .select('id')
        .eq('location_id', locationId)
        .in('status', ACTIVE_ASSIGNMENT_STATUSES)
        .limit(1);

      if (dateColumn) {
        activeQuery = activeQuery
          .gte(dateColumn, startDate)
          .lte(dateColumn, endDate);
      }

      const {data: activeAssignments} = await activeQuery;

      const isActiveLocation = activeAssignments && activeAssignments.length > 0;

      logger.info(`KOT/Council checking location ${locationId}: ${isActiveLocation ? 'ACTIVE' : 'INACTIVE'}`);

      return isActiveLocation;
    }

    // Regular valet: Check if they have ANY assignment at this location
    const {data: valetAssignments} = await supabase
      .from('assignments')
      .select('id')
      .eq('location_id', locationId)
      .eq('valet_id', valetId)
      .limit(1);

    const hasRosterAccess = valetAssignments && valetAssignments.length > 0;

    logger.info(`Valet ${valetId} roster access to ${locationId}: ${hasRosterAccess}`);

    return hasRosterAccess;

  } catch (error) {
    logger.error('Error checking schedule access:', error);
    return false;
  }
};

/**
 * Get roster schedule for a location
 * @param {string} locationId - Location ID
 * @param {string} valetId - User requesting (for access control)
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
 * @returns {Promise<Object>} Location schedule data
 */
export const getRosterScheduleForLocation = async (
  locationId,
  valetId,
  startDate,
  endDate,
) => {
  try {
    // Check access first
    const hasAccess = await canViewLocationSchedule(locationId, valetId);

    if (!hasAccess) {
      throw new Error('No access to view schedule at this location');
    }

    // Fetch location details
    const {data: location} = await supabase
      .from('locations')
      .select('id, location_name, display_name, logo_url, client_id')
      .eq('id', locationId)
      .single();

    // Fetch client details
    const {data: client} = await supabase
      .from('clients')
      .select('id, name, display_name, logo_url')
      .eq('id', location.client_id)
      .single();

    // Fetch all assignments at this location for date range
    const dateColumn = await getAssignmentDateColumn();

    let assignmentsQuery = supabase
      .from('assignments')
      .select(`
        id,
        valet_id,
        status,
        start_time,
        end_time,
        service_type,
        product_id
      `)
      .eq('location_id', locationId);

    if (dateColumn) {
      assignmentsQuery = assignmentsQuery
        .gte(dateColumn, startDate)
        .lte(dateColumn, endDate)
        .order(dateColumn, {ascending: true, nullsFirst: false});
    } else {
      assignmentsQuery = assignmentsQuery.order('created_at', {ascending: true});
    }

    assignmentsQuery = assignmentsQuery.order('start_time', {ascending: true});

    const {data: assignments, error: assignmentError} = await assignmentsQuery;

    if (assignmentError) {
      throw assignmentError;
    }

    // Get unique valet IDs
    const valetIds = [...new Set(assignments.map(a => a.valet_id))];

    // Fetch valet details
    const {data: valets} = await supabase
      .from('users')
      .select('id, email, full_name, avatar_url')
      .in('id', valetIds);

    const valetMap = new Map(valets?.map(v => [v.id, v]) || []);

    // Group assignments by date
    const scheduleByDate = {};

    const normalizedAssignments = (assignments || []).map(assignment => ({
      ...assignment,
      date: assignment.date,
      start_time: assignment.start_time,
      end_time: assignment.end_time,
    }));

    normalizedAssignments.forEach(assignment => {
      const dateKey = assignment.date;

      if (!scheduleByDate[dateKey]) {
        scheduleByDate[dateKey] = {
          date: dateKey,
          dayName: new Date(dateKey).toLocaleDateString('en-US', {weekday: 'long'}),
          shifts: [],
        };
      }

      const valet = valetMap.get(assignment.valet_id);

      scheduleByDate[dateKey].shifts.push({
        assignmentId: assignment.id,
        valet: {
          id: assignment.valet_id,
          name: valet?.full_name || valet?.email || 'Unknown',
          photo: valet?.avatar_url,
        },
        startTime: assignment.start_time,
        endTime: assignment.end_time,
        status: assignment.status,
        serviceType: assignment.service_type,
        isCurrentUser: assignment.valet_id === valetId,
      });
    });

    return {
      location: {
        id: location.id,
        name: location.display_name || location.location_name,
        logo: location.logo_url || client?.logo_url,
      },
      client: {
        id: client?.id,
        name: client?.display_name || client?.name,
      },
      weekSchedule: Object.values(scheduleByDate),
      totalShifts: assignments.length,
      valetCount: valetIds.length,
    };

  } catch (error) {
    logger.error('Error fetching roster schedule:', error);
    throw error;
  }
};

/**
 * Get this week's schedule for a location
 * Convenience method for current week
 */
export const getThisWeekSchedule = async (locationId, valetId) => {
  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay()); // Sunday
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6); // Saturday

  const startDate = startOfWeek.toISOString().split('T')[0];
  const endDate = endOfWeek.toISOString().split('T')[0];

  return getRosterScheduleForLocation(locationId, valetId, startDate, endDate);
};

export default {
  canViewLocationSchedule,
  getRosterScheduleForLocation,
  getThisWeekSchedule,
};
