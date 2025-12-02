/**
 * VehicleRequestBanner - Prominent banner for vehicle return requests
 * Shows when guest requests their vehicle from customer ticket screen
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import VehicleColorStrip from '../common/VehicleColorStrip';
import VehicleLogo from '../common/VehicleLogo';

const VehicleRequestBanner = ({ticket, onPress, onDismiss, isOverdue = false}) => {
  const scaleAnim = React.useRef(new Animated.Value(0.95)).current;

  React.useEffect(() => {
    // Pulse animation to grab attention (faster if overdue)
    const duration = isOverdue ? 400 : 600;
    Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: duration,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 0.95,
          duration: duration,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, [isOverdue]);

  if (!ticket) return null;

  const vehicleInfo = ticket.vehicle ||
    `${ticket.vehicle_make || ''} ${ticket.vehicle_model || ''}`.trim();

  return (
    <Animated.View style={[styles.container, {transform: [{scale: scaleAnim}]}]}>
      <TouchableOpacity
        style={[styles.banner, isOverdue && styles.bannerOverdue]}
        onPress={onPress}
        activeOpacity={0.9}>

        {/* Alert Icon */}
        <View style={[styles.iconContainer, isOverdue && styles.iconOverdue]}>
          <Ionicons name={isOverdue ? "alert" : "car"} size={32} color="#fff" />
          <View style={[styles.pulseDot, isOverdue && styles.pulseDotOverdue]} />
        </View>

        {/* Content */}
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {isOverdue ? '⚠️ OVERDUE VEHICLE REQUEST!' : '🚗 GUEST REQUESTING VEHICLE'}
            </Text>
            <Text style={styles.ticketNumber}>#{ticket.ticketNumber || ticket.id}</Text>
          </View>

          <View style={styles.details}>
            {/* Vehicle Info */}
            <View style={styles.detailRow}>
              <Ionicons name="car-sport" size={16} color={COLORS.vegasGold} />
              <Text style={styles.detailText}>
                {vehicleInfo}
              </Text>
              <View style={styles.vehicleIndicators}>
                {ticket.vehicle_make && (
                  <VehicleLogo
                    makeName={ticket.vehicle_make}
                    size={16}
                    style={styles.vehicleLogo}
                  />
                )}
                {ticket.vehicle_color && (
                  <VehicleColorStrip
                    color={ticket.vehicle_color}
                    size="small"
                    style={styles.colorStrip}
                  />
                )}
              </View>
            </View>

            {/* License Plate */}
            {ticket.license_plate && (
              <View style={styles.detailRow}>
                <Ionicons name="card" size={16} color={COLORS.vegasGold} />
                <Text style={styles.plateText}>{ticket.license_plate}</Text>
              </View>
            )}

            {/* Customer Name */}
            {ticket.customer_name && (
              <View style={styles.detailRow}>
                <Ionicons name="person" size={16} color={COLORS.vegasGold} />
                <Text style={styles.detailText}>{ticket.customer_name}</Text>
              </View>
            )}

            {/* Parking Location */}
            {ticket.parkingLocation && (
              <View style={styles.detailRow}>
                <Ionicons name="location" size={16} color={COLORS.vegasGold} />
                <Text style={styles.locationText}>
                  Parked: {ticket.parkingLocation}
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.actionText}>TAP TO RETRIEVE →</Text>
        </View>

        {/* Close Button */}
        <TouchableOpacity
          style={styles.closeButton}
          onPress={onDismiss}
          hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
          <Ionicons name="close-circle" size={24} color="rgba(255,255,255,0.7)" />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    zIndex: 9999,
    elevation: 10,
  },
  banner: {
    flexDirection: 'row',
    backgroundColor: '#E74C3C', // Urgent red
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 2,
    borderColor: '#fff',
  },
  bannerOverdue: {
    backgroundColor: '#C0392B', // Darker red for overdue
    borderColor: '#FFD700', // Gold border for overdue
    borderWidth: 3,
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    position: 'relative',
  },
  iconOverdue: {
    backgroundColor: 'rgba(255,215,0,0.3)', // Gold tint for overdue
  },
  pulseDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FFD700',
  },
  pulseDotOverdue: {
    backgroundColor: '#FF0000', // Bright red for overdue
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  content: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
    letterSpacing: 0.5,
  },
  ticketNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFD700',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  details: {
    marginBottom: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  detailText: {
    fontSize: 14,
    color: '#fff',
    marginLeft: 6,
    fontWeight: '600',
    flex: 1,
  },
  vehicleIndicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  vehicleLogo: {
    marginRight: 2,
  },
  colorStrip: {
    // Additional styling if needed
  },
  plateText: {
    fontSize: 14,
    color: '#FFD700',
    marginLeft: 6,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  locationText: {
    fontSize: 13,
    color: '#fff',
    marginLeft: 6,
    fontWeight: '500',
  },
  actionText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFD700',
    letterSpacing: 1,
    marginTop: 4,
  },
  closeButton: {
    padding: 4,
  },
});

export default VehicleRequestBanner;
