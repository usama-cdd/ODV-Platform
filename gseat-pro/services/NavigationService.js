/**
 * Navigation Service
 * Provides navigation utilities for use outside React components
 * Used by services like PushNotificationService for deep linking
 * Enhanced with external map navigation (Google Maps, Apple Maps, Waze)
 */

import {createNavigationContainerRef} from '@react-navigation/native';
import {Linking, Platform, Alert} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import logger from '../utils/logger/LoggerService.js';

export const navigationRef = createNavigationContainerRef();

// Navigation app preferences
const NAV_APPS = {
  GOOGLE_MAPS: 'google_maps',
  APPLE_MAPS: 'apple_maps',
  WAZE: 'waze',
};

const STORAGE_KEYS = {
  PREFERRED_NAV_APP: '@navigation_preferred_app',
  NAV_PREFERENCES: '@navigation_preferences',
};

class NavigationService {
  /**
   * Get navigation ref for debugging
   */
  get navigationRef() {
    return navigationRef;
  }

  /**
   * Check if navigator is ready
   */
  isReady() {
    return navigationRef.isReady();
  }

  /**
   * Check if a route exists in the navigation state
   * @param {string} routeName - Route name to check
   */
  routeExists(routeName) {
    if (!navigationRef.isReady()) {
      logger.debug(`Navigation not ready when checking route: ${routeName}`);
      return false;
    }

    try {
      const state = navigationRef.getRootState();

      // Debug: Log the navigation state structure
      if (__DEV__) {
        logger.debug(`Checking route '${routeName}' in navigation state:`, {
          stateType: state?.type,
          routeNames: state?.routeNames,
          routes: state?.routes?.map(r => ({
            name: r.name,
            hasState: !!r.state,
            nestedRoutes: r.state?.routes?.map(nr => nr.name)
          }))
        });
      }

      const exists = this._findRouteInState(state, routeName);
      logger.debug(`Route '${routeName}' exists: ${exists}`);
      return exists;
    } catch (error) {
      logger.error(`Error checking if route ${routeName} exists:`, error);
      return false;
    }
  }

  /**
   * Recursively search for a route in navigation state
   * @param {object} state - Navigation state
   * @param {string} routeName - Route name to find
   */
  _findRouteInState(state, routeName) {
    if (!state || !state.routes) {
      return false;
    }

    for (const route of state.routes) {
      if (route.name === routeName) {
        return true;
      }

      // Check nested routes
      if (route.state && this._findRouteInState(route.state, routeName)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Navigate to a screen
   * @param {string} name - Screen name
   * @param {object} params - Navigation parameters
   */
  navigate(name, params) {
    if (navigationRef.isReady()) {
      try {
        navigationRef.navigate(name, params);
        logger.debug(`📱 Navigated to ${name}`, params);
        return true;
      } catch (error) {
        logger.error(`📱 Navigation error for '${name}':`, error);
        return false;
      }
    } else {
      logger.warn(`📱 Navigation not ready, queuing navigation to ${name}`);
      // Queue the navigation for when the navigator is ready
      this._queuedNavigation = {name, params};
      return false;
    }
  }

  /**
   * Go back
   */
  goBack() {
    if (navigationRef.isReady() && navigationRef.canGoBack()) {
      navigationRef.goBack();
      logger.debug('📱 Navigated back');
    }
  }

  // ===== EXTERNAL MAP NAVIGATION =====

  /**
   * Get user's preferred navigation app
   */
  async getPreferredNavigationApp() {
    try {
      const preferred = await AsyncStorage.getItem(STORAGE_KEYS.PREFERRED_NAV_APP);
      return preferred || NAV_APPS.GOOGLE_MAPS; // Default to Google Maps
    } catch (error) {
      logger.error('Error getting preferred navigation app:', error);
      return NAV_APPS.GOOGLE_MAPS;
    }
  }

  /**
   * Set user's preferred navigation app
   */
  async setPreferredNavigationApp(appType) {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.PREFERRED_NAV_APP, appType);
      logger.debug('📱 Set preferred navigation app:', appType);
      return true;
    } catch (error) {
      logger.error('Error setting preferred navigation app:', error);
      return false;
    }
  }

  /**
   * Get available navigation apps on device
   */
  async getAvailableNavigationApps() {
    const apps = [];

    try {
      // Check Google Maps
      const googleMapsUrl = Platform.select({
        ios: 'comgooglemaps://',
        android: 'google.navigation:',
      });

      if (googleMapsUrl && await Linking.canOpenURL(googleMapsUrl)) {
        apps.push({
          type: NAV_APPS.GOOGLE_MAPS,
          name: 'Google Maps',
          icon: 'map',
          available: true,
        });
      }

      // Check Apple Maps (iOS only)
      if (Platform.OS === 'ios') {
        const appleMapsUrl = 'http://maps.apple.com/';
        if (await Linking.canOpenURL(appleMapsUrl)) {
          apps.push({
            type: NAV_APPS.APPLE_MAPS,
            name: 'Apple Maps',
            icon: 'map-outline',
            available: true,
          });
        }
      }

      // Check Waze
      const wazeUrl = 'waze://';
      if (await Linking.canOpenURL(wazeUrl)) {
        apps.push({
          type: NAV_APPS.WAZE,
          name: 'Waze',
          icon: 'navigation',
          available: true,
        });
      }

      logger.debug('📱 Available navigation apps:', apps.map(app => app.name));
      return apps;
    } catch (error) {
      logger.error('Error checking available navigation apps:', error);
      return [];
    }
  }

  /**
   * Navigate to location using preferred or specified app
   */
  async navigateToLocation(latitude, longitude, options = {}) {
    const {
      appType = null,
      label = 'Destination',
      address = null,
      showAppSelector = false,
    } = options;

    try {
      // If no app specified, use preferred or show selector
      let selectedApp = appType;

      if (!selectedApp) {
        if (showAppSelector) {
          selectedApp = await this.showNavigationAppSelector();
          if (!selectedApp) return false; // User cancelled
        } else {
          selectedApp = await this.getPreferredNavigationApp();
        }
      }

      // Navigate using selected app
      const success = await this.openNavigationApp(selectedApp, latitude, longitude, {
        label,
        address,
      });

      if (success) {
        logger.info('🗺️ Navigation opened successfully', {
          app: selectedApp,
          destination: label,
          coordinates: {latitude, longitude},
        });
      }

      return success;
    } catch (error) {
      logger.error('Error navigating to location:', error);
      Alert.alert(
        'Navigation Error',
        'Unable to open navigation app. Please check your location manually.',
        [{text: 'OK'}],
      );
      return false;
    }
  }

  /**
   * Open specific navigation app
   */
  async openNavigationApp(appType, latitude, longitude, options = {}) {
    const {label = 'Destination', address = null} = options;

    try {
      let url = '';
      let fallbackUrl = '';

      switch (appType) {
        case NAV_APPS.GOOGLE_MAPS:
          if (Platform.OS === 'ios') {
            url = `comgooglemaps://?daddr=${latitude},${longitude}&directionsmode=driving`;
            fallbackUrl = `https://maps.google.com/maps?daddr=${latitude},${longitude}&dirflg=d`;
          } else {
            url = `google.navigation:q=${latitude},${longitude}`;
            fallbackUrl = `https://maps.google.com/maps?daddr=${latitude},${longitude}&dirflg=d`;
          }
          break;

        case NAV_APPS.APPLE_MAPS:
          url = `http://maps.apple.com/?daddr=${latitude},${longitude}&dirflg=d`;
          if (label) {
            url += `&q=${encodeURIComponent(label)}`;
          }
          break;

        case NAV_APPS.WAZE:
          url = `waze://?ll=${latitude},${longitude}&navigate=yes`;
          if (address) {
            url += `&q=${encodeURIComponent(address)}`;
          }
          fallbackUrl = `https://waze.com/ul?ll=${latitude},${longitude}&navigate=yes`;
          break;

        default:
          throw new Error(`Unsupported navigation app: ${appType}`);
      }

      // Try to open the app
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
        return true;
      } else if (fallbackUrl) {
        // Try fallback URL (web version)
        await Linking.openURL(fallbackUrl);
        return true;
      } else {
        throw new Error(`Cannot open ${appType} navigation app`);
      }
    } catch (error) {
      logger.error(`Error opening ${appType} navigation:`, error);
      return false;
    }
  }

  /**
   * Show app selector modal for navigation
   */
  async showNavigationAppSelector() {
    return new Promise(async (resolve) => {
      try {
        const availableApps = await this.getAvailableNavigationApps();

        if (availableApps.length === 0) {
          Alert.alert(
            'No Navigation Apps',
            'No supported navigation apps found on your device.',
            [{text: 'OK', onPress: () => resolve(null)}],
          );
          return;
        }

        if (availableApps.length === 1) {
          // Only one app available, use it
          resolve(availableApps[0].type);
          return;
        }

        // Show selection dialog
        const buttons = availableApps.map(app => ({
          text: app.name,
          onPress: () => resolve(app.type),
        }));

        buttons.push({
          text: 'Cancel',
          style: 'cancel',
          onPress: () => resolve(null),
        });

        Alert.alert(
          'Choose Navigation App',
          'Which app would you like to use for navigation?',
          buttons,
        );
      } catch (error) {
        logger.error('Error showing navigation app selector:', error);
        resolve(null);
      }
    });
  }

  /**
   * Reset navigation stack
   * @param {object} state - New navigation state
   */
  reset(state) {
    if (navigationRef.isReady()) {
      navigationRef.reset(state);
      logger.debug('📱 Navigation reset', state);
    }
  }

  /**
   * Get current route
   */
  getCurrentRoute() {
    if (navigationRef.isReady()) {
      return navigationRef.getCurrentRoute();
    }
    return null;
  }

  /**
   * Process queued navigation when navigator becomes ready
   */
  processQueuedNavigation() {
    if (this._queuedNavigation && navigationRef.isReady()) {
      const {name, params} = this._queuedNavigation;
      this._queuedNavigation = null;
      this.navigate(name, params);
    }
  }

  /**
   * Navigate to assignment screen
   * @param {string} assignmentId - Assignment ID to navigate to
   */
  navigateToAssignment(assignmentId) {
    logger.debug('📱 Navigating to assignment:', assignmentId);
    // Navigate to main assignments screen
    // The assignment detail can be handled by the screen itself if needed
    this.navigate('Assignments', {assignmentId});
  }

  /**
   * Navigate to wallet/payout screen
   * @param {string} payoutId - Payout ID to navigate to (optional)
   */
  navigateToWallet(payoutId) {
    logger.debug('📱 Navigating to wallet:', payoutId);
    this.navigate('WalletHome', {payoutId});
  }

  /**
   * Navigate to ticket detail screen
   * @param {string} ticketId - Ticket ID to navigate to
   */
  navigateToTicket(ticketId) {
    logger.debug('📱 Navigating to ticket:', ticketId);
    // Navigate to TicketDetail screen with ticketId
    this.navigate('TicketDetail', {ticketId});
  }

  // ===== ASSIGNMENT NAVIGATION HELPERS =====

  /**
   * Navigate to assignment location using external maps
   */
  async navigateToAssignmentLocation(assignment, options = {}) {
    try {
      const locationData = await this.extractLocationFromAssignment(assignment);

      if (!locationData) {
        Alert.alert(
          'Location Not Available',
          'No location information found for this assignment.',
          [{text: 'OK'}],
        );
        return false;
      }

      const {latitude, longitude, address, name} = locationData;

      return await this.navigateToLocation(latitude, longitude, {
        label: name || address || 'Assignment Location',
        address: address,
        ...options,
      });
    } catch (error) {
      logger.error('Error navigating to assignment location:', error);
      Alert.alert(
        'Navigation Error',
        'Unable to navigate to assignment location.',
        [{text: 'OK'}],
      );
      return false;
    }
  }

  /**
   * Extract location data from assignment object
   */
  async extractLocationFromAssignment(assignment) {
    try {
      // Try to get location from assignment.location_id first
      if (assignment.location_id) {
        const locationData = await this.getLocationById(assignment.location_id);
        if (locationData && locationData.latitude && locationData.longitude) {
          return {
            latitude: parseFloat(locationData.latitude),
            longitude: parseFloat(locationData.longitude),
            address: this.formatAddress(locationData),
            name: locationData.location_name || locationData.display_name || locationData.name,
          };
        }
      }

      // Try to get location from assignment.client_id
      if (assignment.client_id) {
        const clientData = await this.getClientById(assignment.client_id);
        if (clientData && clientData.location) {
          return {
            latitude: clientData.location.latitude,
            longitude: clientData.location.longitude,
            address: this.formatAddress(clientData),
            name: clientData.name,
          };
        }
      }

      // Try to extract from assignment object directly
      if (assignment.location && assignment.location.coordinates) {
        return {
          latitude: assignment.location.coordinates.latitude,
          longitude: assignment.location.coordinates.longitude,
          address: assignment.location.address || assignment.client_name,
          name: assignment.location.name || assignment.client_name,
        };
      }

      // Fallback: try to geocode client name or address
      if (assignment.client_name || assignment.address) {
        logger.warn('No coordinates found, would need geocoding for:', assignment.client_name);
        // TODO: Implement geocoding service if needed
      }

      return null;
    } catch (error) {
      logger.error('Error extracting location from assignment:', error);
      return null;
    }
  }

  /**
   * Get location data by ID from Supabase
   */
  async getLocationById(locationId) {
    try {
      const {supabase} = require('../utils/supabase');

      const {data, error} = await supabase
        .from('locations')
        .select('*')
        .eq('id', locationId)
        .single();

      if (error) {
        logger.error('Error fetching location:', error);
        return null;
      }

      return data;
    } catch (error) {
      logger.error('Error getting location by ID:', error);
      return null;
    }
  }

  /**
   * Get client data by ID from Supabase
   */
  async getClientById(clientId) {
    try {
      const {supabase} = require('../utils/supabase');

      const {data, error} = await supabase
        .from('clients')
        .select('*')
        .eq('id', clientId)
        .single();

      if (error) {
        logger.error('Error fetching client:', error);
        return null;
      }

      return data;
    } catch (error) {
      logger.error('Error getting client by ID:', error);
      return null;
    }
  }

  /**
   * Format address from location/client data
   */
  formatAddress(data) {
    if (!data) return null;

    const parts = [
      data.street_address || data.address,
      data.city,
      data.state,
      data.zip_code || data.zip,
    ].filter(Boolean);

    return parts.length > 0 ? parts.join(', ') : null;
  }
}

// Export navigation app constants for use in other components
export {NAV_APPS};

export default new NavigationService();
