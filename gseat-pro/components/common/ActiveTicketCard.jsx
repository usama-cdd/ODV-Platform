import React, {useEffect, useRef, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Image, Animated, PanResponder, Alert} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import VehicleLogo from './VehicleLogo';
import ValetColorService from '../../services/ValetColorService';

// Helper function to calculate waiting time
const getWaitingTime = (startTime) => {
  if (!startTime) return '';

  const now = new Date();
  const start = new Date(startTime);
  const diffMs = now - start;
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return '< 1m';
  if (diffMins < 60) return `${diffMins}m`;

  const hours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
};

// Helper function to get color based on waiting time and threshold
const getWaitingTimeColor = (startTime, expectedMinutes = 5) => {
  if (!startTime) return '#4ade80'; // Green default

  const now = new Date();
  const start = new Date(startTime);
  const diffMs = now - start;
  const diffMins = Math.floor(diffMs / 60000);

  const percentOfThreshold = (diffMins / expectedMinutes) * 100;

  // Color coding based on percentage of expected time
  if (percentOfThreshold < 70) {
    return '#4ade80'; // Green: Well within expected time
  } else if (percentOfThreshold < 90) {
    return '#eab308'; // Yellow: Approaching expected time
  } else if (percentOfThreshold < 110) {
    return '#f97316'; // Orange: Slightly over expected time
  } else {
    return '#ef4444'; // Red: Significantly overdue
  }
};

// Helper function to get appropriate time display based on ticket status
const getTimeDisplay = (ticket) => {
  // Intake tab: Show duration since arrival (how long waiting)
  if (ticket.status === 'created' || ticket.status === 'received') {
    if (ticket.created_at) {
      return getWaitingTime(ticket.created_at);
    }
  }

  // Parked tab: Show duration parked
  if (ticket.status === 'parked' && ticket.parked_at) {
    return getWaitingTime(ticket.parked_at);
  }

  // Ready tab: Show duration ready
  if (ticket.status === 'ready' && ticket.marked_ready_at) {
    return getWaitingTime(ticket.marked_ready_at);
  }

  // Delivered tab: Show service duration (requested → delivered)
  if (ticket.status === 'delivered') {
    // Calculate total service time from request to delivery
    const startTime = ticket.requested_at || ticket.created_at;
    if (startTime && ticket.delivered_at) {
      const start = new Date(startTime);
      const end = new Date(ticket.delivered_at);
      const diffMs = end - start;
      const diffMins = Math.floor(diffMs / 60000);

      if (diffMins < 1) return '< 1m';
      if (diffMins < 60) return `${diffMins}m`;

      const hours = Math.floor(diffMins / 60);
      const mins = diffMins % 60;
      return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    }
  }

  // Fallback to duration since creation
  if (ticket.created_at) {
    return getWaitingTime(ticket.created_at);
  }

  return '—';
};

/**
 * ActiveTicketCard - Your signature GSeat design
 * Recreated from your heart and soul screenshot
 */
const ActiveTicketCard = ({ticket, onAction}) => {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Handle tap to view ticket detail
  const handlePress = () => {
    // Don't navigate if delete confirmation is showing
    if (showDeleteConfirm) return;

    if (onAction) {
      onAction('view', ticket);
    }
  };

  // Handle long press to show inline delete confirmation
  const handleLongPress = () => {
    setShowDeleteConfirm(true);
    // Auto-cancel after 5 seconds
    setTimeout(() => {
      setShowDeleteConfirm(false);
    }, 5000);
  };

  const handleDelete = () => {
    if (onAction) {
      onAction('delete', ticket);
    }
    setShowDeleteConfirm(false);
  };

  const handleCancelDelete = () => {
    setShowDeleteConfirm(false);
  };

  // Handle swipe left to cancel request (requested → parked)
  const translateX = useRef(new Animated.Value(0)).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => ticket.status === 'requested',
      onPanResponderMove: (evt, gestureState) => {
        // Only allow left swipe (negative dx)
        if (gestureState.dx < 0) {
          translateX.setValue(gestureState.dx);
        }
      },
      onPanResponderRelease: (evt, gestureState) => {
        // If swiped left more than 100px, show cancel confirmation
        if (gestureState.dx < -100) {
          Alert.alert(
            'Cancel Request?',
            'Put this vehicle back to Parked status?',
            [
              {
                text: 'No',
                style: 'cancel',
                onPress: () => {
                  Animated.spring(translateX, {
                    toValue: 0,
                    useNativeDriver: true,
                  }).start();
                },
              },
              {
                text: 'Yes, Cancel Request',
                onPress: () => {
                  Animated.spring(translateX, {
                    toValue: 0,
                    useNativeDriver: true,
                  }).start();
                  if (onAction) {
                    onAction('cancelRequest', ticket);
                  }
                },
              },
            ],
          );
        } else {
          // Bounce back to original position
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  // No more pulse animation - using rotating border instead

  // Get vehicle color for right border
  const getVehicleColor = () => {
    // Check multiple possible color fields
    const colorValue = ticket.vehicle_color || ticket.color || ticket.vehicleColor;

    if (!colorValue) {
      // Fallback: Use Vegas Gold for now (silent)
      // TODO: Populate vehicle_color field in database
      return COLORS.vegasGold;
    }

    const colorMap = {
      // Reds
      red: '#DC2626',
      maroon: '#991B1B',
      burgundy: '#7F1D1D',
      // Blues
      blue: '#2563EB',
      'light blue': '#38BDF8',
      navy: '#1E3A8A',
      teal: '#0D9488',
      // Blacks & Grays
      black: '#1F1F1F',
      gray: '#9CA3AF',
      grey: '#9CA3AF',
      silver: '#C0C0C0',
      charcoal: '#4B5563',
      // Whites
      white: '#F9FAFB',
      cream: '#FEF3C7',
      pearl: '#F5F5F5',
      // Greens
      green: '#16A34A',
      'dark green': '#15803D',
      // Yellows/Golds
      yellow: '#EAB308',
      gold: '#D97706',
      tan: '#D4A373',
      beige: '#D4A373',
      // Oranges/Browns
      orange: '#EA580C',
      brown: '#92400E',
      bronze: '#B45309',
      // Purples
      purple: '#9333EA',
      violet: '#7C3AED',
    };

    const vehicleColor = colorValue.toLowerCase();
    const mappedColor = colorMap[vehicleColor];

    if (!mappedColor) {
      // Silently fallback to Vegas Gold for unmapped colors
      return COLORS.vegasGold;
    }

    return mappedColor;
  };
  // NOTE: Removed verbose debug logging - was firing on every render!
  // Photo extraction logic below provides necessary fallback paths

  // Get raw photo data (might be object or string)
  // Prioritize parking photo (shows where car is NOW) over check-in photo
  const rawPhotoData = ticket.parking_photo || ticket.parkingPhoto || ticket.photo_url || ticket.photoUrl || ticket.vehicle_photo || ticket.vehiclePhoto || ticket.photo || ticket.image;

  // Extract actual URL string from object or use string directly
  let vehiclePhoto = null;
  if (rawPhotoData) {
    // Try to parse if it's a JSON string
    let photoData = rawPhotoData;
    if (typeof rawPhotoData === 'string' && (rawPhotoData.startsWith('{') || rawPhotoData.includes('"url"'))) {
      try {
        photoData = JSON.parse(rawPhotoData);
      } catch (e) {
        // Not valid JSON, treat as regular string
      }
    }

    if (typeof photoData === 'object' && photoData.url) {
      // Photo is an object with {url, path} structure
      vehiclePhoto = photoData.url;
    } else if (typeof photoData === 'string') {
      // Photo is already a string URL
      if (photoData.startsWith('http://') || photoData.startsWith('https://')) {
        vehiclePhoto = photoData;
      } else if (photoData.startsWith('file://')) {
        // Local file path - may not exist anymore, but try it
        vehiclePhoto = photoData;
      }
    }
  }

  // Format ticket number as simple integer (like hook number: 1, 2, 3...)
  const formatTicketNumber = () => {
    // Use ticket_number from database (simple integer 1-999)
    if (ticket.ticket_number != null) {
      return ticket.ticket_number.toString();
    }
    // Legacy support for ticket_sequence
    if (ticket.ticket_sequence) {
      return ticket.ticket_sequence.toString();
    }
    // Legacy support for ticketNumber - extract digits only
    if (ticket.ticketNumber) {
      const numStr = ticket.ticketNumber.toString().replace(/\D/g, ''); // Remove non-digits
      return numStr || '—';
    }
    // No ticket number assigned - show dash instead of UUID garbage
    return '—';
  };

  // Get valet color for retrieving and ready tickets
  const isRetrieving = ticket.status === 'retrieving';
  const isReady = ticket.status === 'ready';
  const isRequested = ticket.status === 'requested';

  // Get valet color for retrieving status
  const retrievingValetColor = isRetrieving ? (() => {
    // Extract valet ID from various possible fields
    // Priority: retrieving_by (UUID), then retriever object, then fallback fields
    const valetId =
      ticket.retrieving_by ||
      ticket.retriever?.id ||
      ticket.retriever?.valetId ||
      ticket.retriever?.name ||
      ticket.retriever?.valetName ||
      ticket.retrieving_valet_name ||
      ticket.retrieving_valet_id;

    return ValetColorService.getValetColor(valetId);
  })() : null;

  // Get valet color for ready status
  const readyValetColor = isReady ? (() => {
    const valetId =
      ticket.marked_ready_by ||
      ticket.ready_marker?.id ||
      ticket.ready_marker?.valetId ||
      ticket.ready_marker?.name ||
      ticket.marked_ready_valet_id;

    return ValetColorService.getValetColor(valetId);
  })() : null;

  // Use appropriate color based on status
  const valetColor = retrievingValetColor || readyValetColor;

  // Get retriever name for banner
  const retrieverName = isRetrieving ? (() => {
    // Try retriever object from join
    if (ticket.retriever) {
      return ticket.retriever.display_name ||
             ticket.retriever.name ||
             (ticket.retriever.first_name && ticket.retriever.last_name
               ? `${ticket.retriever.first_name} ${ticket.retriever.last_name}`
               : null) ||
             ticket.retriever.first_name ||
             null;
    }
    // Fallback to legacy fields
    return ticket.retrieving_valet_name || 'Unknown Valet';
  })() : null;

  // Get ready marker name for banner
  const readyMarkerName = isReady ? (() => {
    // Try ready_marker object from join
    if (ticket.ready_marker) {
      return ticket.ready_marker.display_name ||
             ticket.ready_marker.name ||
             (ticket.ready_marker.first_name && ticket.ready_marker.last_name
               ? `${ticket.ready_marker.first_name} ${ticket.ready_marker.last_name}`
               : null) ||
             ticket.ready_marker.first_name ||
             null;
    }
    // Fallback to legacy fields
    return ticket.marked_ready_valet_name || 'Unknown Valet';
  })() : null;

  const cardStyle = [
    styles.card,
    {borderLeftColor: getVehicleColor()}, // Vehicle color as left border backdrop
    // Retrieving: Full valet color glow (actively pulling)
    isRetrieving && valetColor && {
      borderLeftWidth: 8,
      borderLeftColor: valetColor,
      borderTopWidth: 2,
      borderTopColor: `${valetColor}80`, // 50% opacity
      borderBottomWidth: 2,
      borderBottomColor: `${valetColor}80`,
      backgroundColor: `${valetColor}15`, // 8% opacity tint
      shadowColor: valetColor,
      shadowOpacity: 0.4,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 0 },
      elevation: 8,
    },
    // Ready: Full valet color glow (keys pulled, ready for delivery)
    isReady && valetColor && {
      borderLeftWidth: 8,
      borderLeftColor: valetColor,
      borderTopWidth: 2,
      borderTopColor: `${valetColor}80`, // 50% opacity
      borderBottomWidth: 2,
      borderBottomColor: `${valetColor}80`,
      backgroundColor: `${valetColor}15`, // 8% opacity tint
      shadowColor: valetColor,
      shadowOpacity: 0.4,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 0 },
      elevation: 8,
    },
    // Requested: Subtle Vegas Gold pulse (needs attention)
    isRequested && !isRetrieving && {
      borderLeftWidth: 8,
      borderLeftColor: COLORS.vegasGold,
      backgroundColor: 'rgba(174, 163, 109, 0.08)', // Subtle gold tint
      shadowColor: COLORS.vegasGold,
      shadowOpacity: 0.3,
      shadowRadius: 6,
      elevation: 6,
    },
  ];

  return (
    <Animated.View
      style={{transform: [{translateX: ticket.status === 'requested' ? translateX : 0}]}}
      {...(ticket.status === 'requested' ? panResponder.panHandlers : {})}
    >
      <TouchableOpacity
        style={cardStyle}
        onPress={handlePress}
        onLongPress={handleLongPress}
        activeOpacity={0.9}
        delayLongPress={500}
      >
      {/* Delete Confirmation Overlay */}
      {showDeleteConfirm && (
        <View style={styles.deleteConfirmOverlay}>
          <View style={styles.deleteConfirmButtons}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancelDelete}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={handleDelete}
            >
              <Text style={styles.deleteButtonText}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Stand badge - top right (for consortium locations) */}
      {ticket.stand && ticket.stand.name && (
        <View style={styles.standBadge}>
          <Text style={styles.standBadgeText}>
            {ticket.stand.name.substring(0, 3).toUpperCase()}
          </Text>
        </View>
      )}

      <View style={styles.container}>
        {/* Left: Photo with hook number overlay */}
        <View style={styles.photoSection}>
          {vehiclePhoto ? (
            <View style={styles.photoContainer}>
              <Image
                source={{uri: vehiclePhoto}}
                style={styles.photoThumbnail}
                resizeMode="cover"
              />
              {/* Hook number overlaid on photo */}
              <View style={[
                styles.hookNumberOverlay,
                isRetrieving && valetColor && {
                  backgroundColor: valetColor,
                  shadowColor: valetColor,
                }
              ]}>
                <Text style={styles.hookNumberText}>
                  {formatTicketNumber()}
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.noPhotoContainer}>
              <Ionicons name="camera-outline" size={24} color={COLORS.textSecondary} />
              {/* Hook number for no-photo state */}
              <View style={[
                styles.hookNumberOverlay,
                isRetrieving && valetColor && {
                  backgroundColor: valetColor,
                  shadowColor: valetColor,
                }
              ]}>
                <Text style={styles.hookNumberText}>
                  {formatTicketNumber()}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Vehicle make logo - side by side with photo */}
        {ticket.vehicle_make && (
          <View style={styles.logoSection}>
            <VehicleLogo
              makeName={ticket.vehicle_make}
              size={48}
            />
          </View>
        )}

        {/* Divider */}
        <View style={styles.divider} />

        {/* Center: Vehicle info with enhanced layout */}
        <View style={styles.centerSection}>
          {/* Line 1: Make/Model (only show if no vehicle logo available) */}
          {!ticket.vehicle_make && (
            <View style={styles.vehicleHeader}>
              <Text style={styles.vehicleModel} numberOfLines={1}>
                {ticket.vehicle || 'Unknown Vehicle'}
              </Text>
            </View>
          )}

          {/* Line 2: License Plate (prominent) */}
          <View style={styles.compactRow}>
            <Text style={styles.licensePlate} numberOfLines={1}>
              {ticket.license_plate || 'NO PLATE'}
            </Text>

            {/* Customer name + SMS in row below */}
            <View style={styles.customerRow}>
              <Text style={styles.customerName} numberOfLines={1} ellipsizeMode="tail">
                {ticket.customer_name || ticket.customerName || 'Guest'}
              </Text>
              {ticket.customer_phone && (
                <TouchableOpacity
                  style={styles.resendSmsButton}
                  onPress={() => onAction && onAction('resendSms', ticket)}>
                  <Ionicons name="chatbubble-outline" size={14} color={COLORS.vegasGold} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Line 3: Parking Location + Spot */}
          {(ticket.parking_location || ticket.parkingLocation || ticket.parking_spot || ticket.parkingSpot || ticket.spot) && (() => {
            // Format parking location intelligently
            const formatParkingLocation = () => {
              // Try parkingDetails object first (has zone, section, level)
              if (ticket.parkingDetails) {
                const parts = [];
                if (ticket.parkingDetails.section) parts.push(`Section ${ticket.parkingDetails.section}`);
                if (ticket.parkingDetails.level) parts.push(`Level ${ticket.parkingDetails.level}`);
                if (ticket.parkingDetails.zone) parts.push(`Zone ${ticket.parkingDetails.zone}`);
                if (parts.length > 0) return parts.join(' • ');
              }

              // Check if parking_location is coordinates (contains comma and numbers)
              const location = ticket.parking_location || ticket.parkingLocation || '';
              const isCoordinates = /^-?\d+\.?\d*,\s*-?\d+\.?\d*$/.test(location);

              // If coordinates, show generic "Parked" instead of ugly numbers
              if (isCoordinates) {
                return 'Parked';
              }

              // Otherwise show the location text as-is
              return location || 'Parked';
            };

            const locationText = formatParkingLocation();
            const hasMapConfig = ticket.location_has_parking_map || false; // Will be set from location config

            return (
              <TouchableOpacity
                style={styles.parkingInfoRow}
                onPress={() => hasMapConfig && onAction && onAction('viewParkingMap', ticket)}
                disabled={!hasMapConfig}
              >
                <Ionicons name={hasMapConfig ? "map" : "navigate"} size={16} color={COLORS.vegasGold} />
                <Text style={styles.parkingLocationText} numberOfLines={2} ellipsizeMode="tail">
                  {locationText}
                  {(ticket.parking_spot || ticket.parkingSpot || ticket.spot) && (
                    <Text style={styles.parkingSpotHighlight}> • Spot {ticket.parking_spot || ticket.parkingSpot || ticket.spot}</Text>
                  )}
                  {hasMapConfig && <Text style={styles.viewMapHint}> (Tap to view map)</Text>}
                </Text>
              </TouchableOpacity>
            );
          })()}
        </View>

        {/* Right: Time + Button */}
        <View style={styles.rightSection}>
          {/* Show waiting time for requested tickets with dynamic color coding */}
          {(ticket.status === 'requested' || ticket.status === 'retrieving') && ticket.requested_at ? (() => {
            // Get expected retrieval time from location (default 5 minutes)
            const expectedMinutes = ticket.expected_retrieval_time_minutes ||
                                   ticket.location_expected_retrieval_time ||
                                   5;
            const timerColor = getWaitingTimeColor(ticket.requested_at, expectedMinutes);

            return (
              <View style={[
                styles.waitingTimeContainer,
                {
                  backgroundColor: `${timerColor}15`, // 15% opacity
                  borderColor: timerColor,
                }
              ]}>
                <Ionicons name="timer-outline" size={14} color={timerColor} />
                <Text style={[styles.waitingTimeText, { color: timerColor }]}>
                  {getWaitingTime(ticket.requested_at)}
                </Text>
              </View>
            );
          })() : (
            <Text style={styles.timeText}>
              {getTimeDisplay(ticket)}
            </Text>
          )}

          {/* Action button based on status */}
          {(ticket.status === 'created' || ticket.status === 'received') && (
            <TouchableOpacity
              style={[styles.pullButton, styles.parkButton]}
              onPress={() => onAction && onAction('park', ticket)}>
              <Ionicons name="car-sport" size={16} color={COLORS.vegasGold} />
              <Text style={styles.pullButtonText}>Park</Text>
            </TouchableOpacity>
          )}

          {ticket.status === 'requested' && (
            <TouchableOpacity
              style={[styles.pullButton, styles.requestedButton]}
              onPress={() => onAction && onAction('pull', ticket)}>
              <Ionicons name="car" size={16} color={COLORS.vegasGold} />
              <Text style={styles.pullButtonText}>Pull</Text>
            </TouchableOpacity>
          )}

          {ticket.status === 'retrieving' && (
            <TouchableOpacity
              style={[styles.pullButton, styles.retrievingButton]}
              onPress={() => onAction && onAction('markReady', ticket)}>
              <Ionicons name="checkmark-circle" size={16} color="#000" />
              <Text style={styles.retrievingButtonText}>Ready</Text>
            </TouchableOpacity>
          )}

          {ticket.status === 'parked' && (
            <TouchableOpacity
              style={[styles.pullButton, styles.parkedButton]}
              onPress={() => onAction && onAction('pull', ticket)}>
              <Ionicons name="key" size={16} color={COLORS.vegasGold} />
              <Text style={styles.pullButtonText}>Pull</Text>
            </TouchableOpacity>
          )}


          {ticket.status === 'ready' && (
            <>
              {/* Deliver button - primary action */}
              <TouchableOpacity
                style={[styles.pullButton, styles.deliverButton]}
                onPress={() => {
                  onAction && onAction('deliver', ticket)
                }}>
                <Ionicons name="car-sport" size={16} color={COLORS.vegasGold} />
                <Text style={styles.pullButtonText}>Deliver</Text>
              </TouchableOpacity>

              {/* Repark button - secondary action */}
              <TouchableOpacity
                style={[styles.pullButton, styles.reparkButton]}
                onPress={() => onAction && onAction('park', ticket)}>
                <Ionicons name="arrow-back" size={14} color={COLORS.textSecondary} />
                <Text style={styles.reparkButtonText}>Repark</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      {/* Thin bottom tab when vehicle is being retrieved */}
      {ticket.status === 'retrieving' && valetColor && (
        <View style={[
          styles.thinBottomTab,
          {
            backgroundColor: `${valetColor}25`, // 15% opacity
            borderTopColor: valetColor,
          }
        ]}>
          <Ionicons name="key" size={16} color={valetColor} style={{marginRight: 6}} />
          <Text style={[styles.thinTabText, {color: valetColor}]}>
            Retrieving: {(() => {
              // Get valet name safely
              if (ticket.retriever?.name) return ticket.retriever.name;
              if (ticket.retriever?.valetName) return ticket.retriever.valetName;
              if (ticket.retrieving_valet_name) {
                // Clean up any "[MERGED into...]" suffixes
                const cleanName = ticket.retrieving_valet_name.split('[')[0].trim();
                return cleanName || 'Valet';
              }
              return 'Valet';
            })()}
          </Text>
        </View>
      )}

      {/* Thin bottom tab when vehicle is ready */}
      {isReady && readyMarkerName && readyValetColor && (
        <View style={[styles.thinBottomTab, {backgroundColor: `${readyValetColor}30`}]}>
          <Ionicons name="key" size={14} color={readyValetColor} style={{marginRight: 6}} />
          <Text style={[styles.thinTabText, {color: readyValetColor}]}>
            Ready by {readyMarkerName}
          </Text>
        </View>
      )}
    </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: 10,
    marginBottom: 8,
    paddingLeft: 0, // No left padding - photo flush to edge
    paddingRight: 12,
    paddingTop: 6,
    paddingBottom: 6,
    minHeight: 90, // Accommodate 78px photo + padding
    borderLeftWidth: 8, // Thick left border for vehicle color
    borderRightWidth: 1,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderRightColor: 'rgba(174, 163, 109, 0.3)',
    borderTopColor: 'rgba(174, 163, 109, 0.3)',
    borderBottomColor: 'rgba(174, 163, 109, 0.3)',
    position: 'relative',
    // Multi-layer elevated shadow
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  ticketBadge: {
    position: 'absolute',
    top: -6,
    left: 8,
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    zIndex: 10,
    // Premium glow on badge
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.6,
    shadowRadius: 6,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  ticketBadgeText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#000',
    textShadowColor: 'rgba(255, 255, 255, 0.3)',
    textShadowOffset: {width: 0, height: 1},
    textShadowRadius: 2,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8, // Tighter spacing
  },
  hookNumberText: {
    fontSize: 18, // Slightly smaller for overlay
    fontWeight: 'bold',
    color: '#000',
    lineHeight: 20,
  },
  photoSection: {
    width: 78, // 60% of combined space
    height: 78,
  },
  photoContainer: {
    width: 78,
    height: 78,
    borderTopLeftRadius: 10, // Match card border
    borderBottomLeftRadius: 10,
    overflow: 'hidden',
    position: 'relative',
    // No border - photo crops to card edge
  },
  logoSection: {
    width: 52, // 40% of combined space
    height: 78, // Match photo height
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoThumbnail: {
    width: '100%',
    height: '100%',
  },
  hookNumberOverlay: {
    position: 'absolute',
    top: 4,
    left: 4,
    backgroundColor: COLORS.vegasGold,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    minWidth: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 6,
  },
  noPhotoContainer: {
    width: 78,
    height: 78,
    borderTopLeftRadius: 10, // Match card border
    borderBottomLeftRadius: 10,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    // No border - clean edges
  },
  divider: {
    width: 1,
    height: 78, // Match photo height
    backgroundColor: 'rgba(174, 163, 109, 0.2)', // More subtle
    marginHorizontal: 6, // Tighter spacing
  },
  centerSection: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 8, // Increased from 4
    gap: 6, // Add consistent vertical spacing
    minWidth: 0, // Allow flex shrinking to work properly
  },
  vehicleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  vehicleModel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    flex: 1,
  },
  compactRow: {
    flexDirection: 'column', // Stack vertically for better hierarchy
    alignItems: 'flex-start',
    gap: 4,
  },
  compactDivider: {
    fontSize: 12,
    color: '#4B5563',
    marginHorizontal: 2,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resendSmsButton: {
    marginLeft: 6,
    padding: 4,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  licensePlate: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.vegasGold,
    letterSpacing: 0.5,
  },
  customerName: {
    fontSize: 12, // Reduced from 13
    color: '#6B7280', // More muted gray
    flex: 1, // Take available space instead of shrinking
  },
  parkingInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.18)',
    borderRadius: 5,
    borderLeftWidth: 2,
    borderLeftColor: COLORS.vegasGold,
    flexShrink: 1, // Allow shrinking to prevent overflow
  },
  parkingLocationText: {
    fontSize: 13,
    color: '#E5E7EB',
    fontWeight: '600',
    letterSpacing: 0.3,
    flexShrink: 1, // Allow text to shrink
    flexWrap: 'wrap', // Allow wrapping if needed
  },
  parkingSpotHighlight: {
    fontSize: 13,
    color: COLORS.vegasGold,
    fontWeight: '700',
  },
  viewMapHint: {
    fontSize: 11,
    color: '#6B7280',
    fontStyle: 'italic',
  },
  rightSection: {
    alignItems: 'center',
    justifyContent: 'flex-start', // Changed from space-between to consistent top alignment
    minWidth: 80,
    gap: 8, // Consistent spacing between timer and button
    paddingLeft: 8, // Buffer from center content
  },
  logoContainer: {
    marginBottom: 8,
  },
  timeText: {
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'center',
    minHeight: 32, // Match waiting timer height for consistent button placement
    lineHeight: 32,
    marginBottom: 8,
  },
  waitingTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    // Dynamic colors applied inline based on waiting time threshold
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: 6,
    marginBottom: 8,
    borderWidth: 1,
    minHeight: 32,
    width: 72, // Fixed width to match Pull/Ready buttons
  },
  waitingTimeText: {
    fontSize: 13,
    // Dynamic color applied inline based on waiting time threshold
    fontWeight: 'bold',
  },
  statusIndicator: {
    alignItems: 'center',
    gap: 2,
  },
  statusText: {
    fontSize: 10,
    color: COLORS.success,
    fontWeight: '600',
  },
  pullButton: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: COLORS.vegasGold,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    minHeight: 36,
    width: 72, // Fixed width to match timer badge
    alignItems: 'center',
    justifyContent: 'center',
    // Button elevation
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },

  parkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.15)', // Subtle background for park action
    // Enhanced glow
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 4,
  },
  requestedButton: {
    backgroundColor: '#000',
    borderColor: COLORS.vegasGold,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    // Premium pulsing glow
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.7,
    shadowRadius: 10,
    elevation: 10,
  },
  pulledButton: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    shadowColor: COLORS.vegasGold,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 8,
  },
  retrievingButton: {
    backgroundColor: COLORS.vegasGold, // Gold background
    borderColor: COLORS.vegasGold,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    // Intense glow for active state
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.8,
    shadowRadius: 12,
    elevation: 12,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  retrievingButtonText: {
    color: '#000', // Black text for visibility on gold background
    fontSize: 11,
    fontWeight: 'bold',
  },
  parkedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderColor: COLORS.vegasGold,
  },
  pullButtonText: {
    color: COLORS.vegasGold,
    fontSize: 11,
    fontWeight: 'bold',
  },
  // Thin bottom tab - single line at bottom of card
  thinBottomTab: {
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(174, 163, 109, 0.18)',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 2,
    borderTopColor: COLORS.vegasGold,
    // Subtle glow from top border
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: -2},
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 4,
  },
  thinTabText: {
    fontSize: 13,
    color: COLORS.vegasGold,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  deliverButton: {
    backgroundColor: 'transparent',
    borderColor: COLORS.vegasGold,
    borderWidth: 2,
    marginBottom: 6,
  },
  reparkButton: {
    backgroundColor: 'transparent',
    borderColor: COLORS.textSecondary,
    borderWidth: 1,
  },
  reparkButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  // Retrieving badge text style
  retrievingBadgeText: {
    color: '#000',
    fontWeight: 'bold',
  },
  retrievingOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    // Strong glow effect
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.3)',
  },
  retrievingOverlayText: {
    color: '#000',
    fontSize: 10,
    fontWeight: 'bold',
    textShadowColor: 'rgba(255, 255, 255, 0.4)',
    textShadowOffset: {width: 0, height: 1},
    textShadowRadius: 2,
  },
  // Requested badge - "PULL NOW" indicator
  requestedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'rgba(174, 163, 109, 0.25)',
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.vegasGold,
    shadowColor: COLORS.vegasGold,
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 6,
  },
  requestedBadgeText: {
    color: COLORS.vegasGold,
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  // Stand Badge (for consortium locations)
  standBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  standBadgeText: {
    color: COLORS.vegasGold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  // Delete Confirmation Overlay
  deleteConfirmOverlay: {
    position: 'absolute',
    top: 0,
    left: 8, // Match card's left border width
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
    zIndex: 1000,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden', // Clip to rounded corners
  },
  deleteConfirmButtons: {
    flexDirection: 'row',
    gap: 16,
    paddingHorizontal: 20,
  },
  cancelButton: {
    paddingVertical: 14,
    paddingHorizontal: 28,
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    minWidth: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: 'bold',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 28,
    backgroundColor: '#E74C3C',
    borderRadius: 8,
    minWidth: 120,
    borderWidth: 2,
    borderColor: '#C0392B',
  },
  deleteButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default ActiveTicketCard;
