// getUserAssignments.js
// Service to get assignments scoped to the current user via Supabase

import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';

const toDateOrNull = (dateValue, timeValue) => {
  if (timeValue) {
    const maybeDate = new Date(timeValue);
    if (!Number.isNaN(maybeDate.getTime())) {
      return maybeDate;
    }

    if (dateValue && /^\d{2}:\d{2}/.test(timeValue)) {
      const isoLike = `${dateValue}T${timeValue.length === 5 ? `${timeValue}:00` : timeValue}`;
      const combined = new Date(isoLike);
      if (!Number.isNaN(combined.getTime())) {
        return combined;
      }
    }
  }

  if (dateValue) {
    const dateOnly = new Date(dateValue);
    if (!Number.isNaN(dateOnly.getTime())) {
      return dateOnly;
    }
  }

  return null;
};

const formatTimeLabel = (timeValue, baseDate) => {
  const date = toDateOrNull(baseDate, timeValue);
  if (date) {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  if (!timeValue) {
    return 'TBD';
  }

  return timeValue;
};

// Format TIMESTAMPTZ values (new scheduled times from migration)
const formatTimestamptz = (timestampValue) => {
  if (!timestampValue) {
    return 'TBD';
  }

  const date = new Date(timestampValue);
  if (Number.isNaN(date.getTime())) {
    return 'TBD';
  }

  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
};

const mapAssignment = row => {
  const primaryDate =
    toDateOrNull(row.date, row.start_time) ||
    toDateOrNull(row.date, null) ||
    (row.created_at ? new Date(row.created_at) : new Date());

  return {
    ...row,
    id: row.id,
    client_name: row.client_name,
    location: row.location,
    valet_id: row.valet_id,
    valet_name: row.valet_name,
    status: row.status,
    notes: row.notes,
    service_id: row.service_id,
    serviceId: row.service_id,
    client_id: row.client_id,
    clientId: row.client_id,
    location_id: row.location_id,
    locationId: row.location_id,
    // Use new scheduled_start_time/scheduled_end_time (TIMESTAMPTZ) with fallback to deprecated TIME fields
    start_time: row.scheduled_start_time
      ? formatTimestamptz(row.scheduled_start_time)
      : formatTimeLabel(row.start_time, row.date),
    end_time: row.scheduled_end_time
      ? formatTimestamptz(row.scheduled_end_time)
      : formatTimeLabel(row.end_time, row.date),
    displayDate: primaryDate,
    displayTitle: `${row.location || 'Unknown'} - ${
      row.client_name || 'Unknown Client'
    }`,
    raw: row,
  };
};

const getSupabaseUserId = async () => {
  if (!supabase) {
    throw new Error('Supabase client is not configured');
  }

  const { data, error } = await supabase.auth.getUser();
  if (error) {
    throw error;
  }

  const userId = data?.user?.id;
  if (!userId) {
    throw new Error('No authenticated user');
  }

  return userId;
};

const partitionAssignments = (rows, timeframe) => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const mapped = rows.map(mapAssignment);

  const isUpcoming = assignment => assignment.displayDate >= startOfToday;

  const upcoming = mapped.filter(isUpcoming).sort((a, b) => a.displayDate - b.displayDate);
  const past = mapped
    .filter(item => !isUpcoming(item))
    .sort((a, b) => b.displayDate - a.displayDate);

  switch (timeframe) {
    case 'past':
      return past;
    case 'all':
      return [...upcoming, ...past];
    default:
      return upcoming;
  }
};

/**
 * Get available assignments that can be accepted (published, no valet assigned)
 * @param {string} timeframe - 'upcoming', 'past', or 'all'
 * @returns {Promise<Array>} Available assignments
 */
export const getAvailableAssignments = async (timeframe = 'upcoming') => {
  try {
    logger.debug(`📋 Fetching ${timeframe} available assignments`);

    const { data, error} = await supabase
      .from('assignments')
      .select(`
        *,
        clients!assignments_client_id_fkey(name, display_name, logo_url, attributes),
        locations!assignments_location_id_fkey(id, location_name, street_address, city, state),
        products(id, name, valetPayout, payType, clientRate, clientRateType)
      `)
      .eq('status', 'published')
      .is('valet_id', null);

    if (error) {
      throw error;
    }

    const rows = Array.isArray(data) ? data.map(row => ({
      ...row,
      client_name: row.clients?.display_name || row.clients?.name || 'Unknown Client',
      client_logo: row.clients?.logo_url || row.clients?.attributes?.logo || null,
      location: row.locations?.location_name || 'Unknown Location',
      product_name: row.products?.name || null,
      valet_rate: row.products?.valetPayout || row.valet_rate || 20,
      rate_type: row.products?.payType || row.rate_type || 'hourly'
    })) : [];

    const assignments = partitionAssignments(rows, timeframe);

    logger.debug(
      `✅ Found ${assignments.length} ${timeframe} available assignments`,
    );
    return assignments;
  } catch (error) {
    logger.error('❌ Error fetching available assignments:', error);
    throw error;
  }
};

/**
 * Get assignments for the current user
 * @param {string} timeframe - 'upcoming', 'past', or 'all'
 * @returns {Promise<Array>} User's assignments
 */
export const getUserAssignments = async (timeframe = 'upcoming') => {
  try {
    const userId = await getSupabaseUserId();
    logger.debug(`📋 Fetching ${timeframe} assignments for user (auth):`, userId);

    // First, get valet_id from auth_user_id mapping
    const { data: valetData, error: valetError } = await supabase
      .from('valets')
      .select('id')
      .eq('auth_user_id', userId)
      .maybeSingle();

    if (valetError) {
      logger.error('❌ Error fetching valet profile:', valetError);
      throw valetError;
    }

    if (!valetData) {
      logger.warn('⚠️ No valet profile found for auth user:', userId);
      return [];
    }

    const valetId = valetData.id;
    logger.debug(`📋 Found valet_id: ${valetId}, fetching assignments...`);

    // Calculate date filter (last 30 days or future)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const thirtyDaysAgoISO = thirtyDaysAgo.toISOString().split('T')[0];

    // Now fetch assignments using valet_id (last 30 days or future only)
    const { data, error } = await supabase
      .from('assignments')
      .select(`
        *,
        clients!assignments_client_id_fkey(name, display_name, logo_url, attributes),
        locations!assignments_location_id_fkey(id, location_name, street_address, city, state),
        products(id, name, valetPayout, payType, clientRate, clientRateType)
      `)
      .eq('valet_id', valetId)
      .in('status', ['active', 'accepted', 'in_progress', 'completed', 'approved', 'published', 'offered'])
      .gte('date', thirtyDaysAgoISO)
      .order('date', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    const rows = Array.isArray(data) ? data.map(row => ({
      ...row,
      client_name: row.clients?.display_name || row.clients?.name || 'Unknown Client',
      client_logo: row.clients?.logo_url || row.clients?.attributes?.logo || null,
      location: row.locations?.location_name || 'Unknown Location',
      product_name: row.products?.name || null,
      valet_rate: row.products?.valetPayout || row.valet_rate || 20,
      rate_type: row.products?.payType || row.rate_type || 'hourly'
    })) : [];

    const assignments = partitionAssignments(rows, timeframe);
    console.log('assignments>>>>>>', assignments);

    logger.debug(
      `✅ Found ${assignments.length} ${timeframe} assignments for valet ${valetId}`,
    );
    return assignments;
  } catch (error) {
    logger.error('❌ Error fetching user assignments:', error);
    throw error;
  }
};

/**
 * Get the current active assignment for the user
 * This is what determines the "location context" for ticket creation
 */
export const getCurrentActiveAssignment = async () => {
  try {
    const authUserId = await getSupabaseUserId();
    logger.debug(`🎯 Fetching active assignment for auth user:`, authUserId);

    // First, get valet_id from auth_user_id mapping
    const { data: valetData, error: valetError } = await supabase
      .from('valets')
      .select('id')
      .eq('auth_user_id', authUserId)
      .maybeSingle();

    if (valetError) {
      logger.error('❌ Error fetching valet profile:', valetError);
      throw valetError;
    }

    if (!valetData) {
      logger.warn('⚠️ No valet profile found for auth user:', authUserId);
      return null;
    }

    const valetId = valetData.id;
    logger.debug(`📋 Found valet_id: ${valetId}, fetching active assignments...`);

    const { data, error } = await supabase
      .from('assignments')
      .select('*')
      .eq('valet_id', valetId)
      .in('status', ['active', 'in_progress'])
      .order('date', { ascending: false, nullsFirst: true })
      .order('start_time', { ascending: false, nullsFirst: true })
      .limit(10);

    if (error) {
      throw error;
    }

    const now = new Date();
    const assignments = Array.isArray(data) ? data : [];

    const active = assignments
      .map(mapAssignment)
      .find(assignment => {
        const end = toDateOrNull(assignment.raw?.date, assignment.raw?.end_time);
        return !end || end >= now;
      });

    if (active) {
      logger.debug('🎯 Found active assignment:', {
        id: active.id,
        client: active.client_name,
        location: active.location,
      });

      return active;
    }

    logger.debug('⚠️ No active assignment found for valet:', valetId);
    return null;
  } catch (error) {
    logger.error('❌ Error fetching active assignment:', error);
    return null;
  }
};

/**
 * Accept an available assignment
 * @param {string} assignmentId - The assignment ID to accept
 * @returns {Promise<Object>} The updated assignment with success flag
 */
export const acceptAssignment = async (assignmentId) => {
  try {
    const authUserId = await getSupabaseUserId();
    logger.debug(`🎯 Accepting assignment ${assignmentId} for auth user:`, authUserId);

    // First, get valet_id from auth_user_id mapping
    const { data: valetData, error: valetError } = await supabase
      .from('valets')
      .select('id')
      .eq('auth_user_id', authUserId)
      .maybeSingle();

    if (valetError) {
      logger.error('❌ Error fetching valet profile:', valetError);
      throw valetError;
    }

    if (!valetData) {
      throw new Error('No valet profile found for current user');
    }

    const valetId = valetData.id;
    logger.debug(`📋 Found valet_id: ${valetId}, accepting assignment...`);

    const { data, error } = await supabase
      .from('assignments')
      .update({
        valet_id: valetId, // Use valet_id, not auth_user_id
        status: 'accepted',
        accepted_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', assignmentId)
      .eq('status', 'published') // Only accept if still published
      .is('valet_id', null) // Only accept if not already assigned
      .select(`
        *,
        clients!inner(name, logo_url, attributes),
        products(id, name, valetPayout, payType, clientRate, clientRateType)
      `)
      .single();

    if (error) {
      throw error;
    }

    if (!data) {
      throw new Error('Assignment no longer available or already assigned');
    }

    const assignment = {
      ...data,
      client_name: data.clients?.name || 'Unknown Client',
      client_logo: data.clients?.logo_url || data.clients?.attributes?.logo || null,
      location: data.location_name || null,
      product_name: data.products?.name || null,
      valet_rate: data.products?.valetPayout || data.valet_rate || 20,
      rate_type: data.products?.payType || data.rate_type || 'hourly'
    };

    logger.debug('✅ Assignment accepted successfully:', assignment.id);
    return { success: true, assignment: mapAssignment(assignment) };
  } catch (error) {
    logger.error('❌ Error accepting assignment:', error);
    return { success: false, error: error.message };
  }
};

/**
 * Check if user can access a specific assignment
 */
export const canUserAccessAssignment = async assignmentId => {
  try {
    if (!assignmentId) {
      return false;
    }

    const authUserId = await getSupabaseUserId();

    // First, get valet_id from auth_user_id mapping
    const { data: valetData, error: valetError } = await supabase
      .from('valets')
      .select('id')
      .eq('auth_user_id', authUserId)
      .maybeSingle();

    if (valetError) {
      logger.error('❌ Error fetching valet profile:', valetError);
      return false;
    }

    if (!valetData) {
      return false;
    }

    const valetId = valetData.id;

    const { data, error } = await supabase
      .from('assignments')
      .select('valet_id')
      .eq('id', assignmentId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      return false;
    }

    return data.valet_id === valetId;
  } catch (error) {
    logger.error('Error checking assignment access:', error);
    return false;
  }
};
