// Navigation Debugger - Test navigation setup and route availability
import NavigationService from '../services/NavigationService';
import logger from './logger/LoggerService';

class NavigationDebugger {
  /**
   * Test all critical navigation routes
   */
  static testNavigationRoutes() {
    const criticalRoutes = [
      'GSeatLine',
      'PhoneHome', 
      'Gseater',
      'LocationConfig',
      'RateCalculationHistory',
      'Main',
      'Login'
    ];

    logger.debug('🧪 Testing navigation routes...');
    
    const results = {
      navigationReady: NavigationService.isReady(),
      routeTests: {},
      errors: []
    };

    if (!results.navigationReady) {
      results.errors.push('NavigationService is not ready');
      return results;
    }

    // Test each route
    criticalRoutes.forEach(routeName => {
      try {
        const exists = NavigationService.routeExists(routeName);
        results.routeTests[routeName] = exists;
        
        if (!exists) {
          results.errors.push(`Route '${routeName}' does not exist`);
        }
      } catch (error) {
        results.routeTests[routeName] = false;
        results.errors.push(`Error testing route '${routeName}': ${error.message}`);
      }
    });

    // Log results
    logger.debug('🧪 Navigation test results:', results);
    
    if (results.errors.length === 0) {
      logger.debug('✅ All navigation routes are available');
    } else {
      logger.error('❌ Navigation issues found:', results.errors);
    }

    return results;
  }

  /**
   * Get current navigation state for debugging
   */
  static getCurrentNavigationState() {
    if (!NavigationService.isReady()) {
      return { error: 'Navigation not ready' };
    }

    try {
      const currentRoute = NavigationService.getCurrentRoute();
      return {
        currentRoute: currentRoute?.name || 'Unknown',
        params: currentRoute?.params || {},
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return { error: error.message };
    }
  }

  /**
   * Safe navigation with comprehensive error handling
   */
  static safeNavigate(routeName, params = {}) {
    logger.debug(`🧭 Safe navigation to ${routeName}`, params);

    // Pre-flight checks
    if (!NavigationService.isReady()) {
      logger.error('🧭 Navigation not ready');
      return { success: false, error: 'Navigation not ready' };
    }

    // Skip route existence check for now - React Navigation will handle it
    // The route existence check seems to be unreliable in this setup
    logger.debug(`🧭 Attempting direct navigation to ${routeName} (skipping route check)`);

    // Attempt navigation directly
    try {
      const success = NavigationService.navigate(routeName, params);

      if (success) {
        logger.debug(`🧭 Successfully navigated to ${routeName}`);
        return { success: true };
      } else {
        logger.error(`🧭 Navigation to ${routeName} failed`);
        return { success: false, error: 'Navigation failed' };
      }
    } catch (error) {
      logger.error(`🧭 Navigation error:`, error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Debug navigation issues in development
   */
  static debugNavigationIssues() {
    if (!__DEV__) {
      return;
    }

    logger.debug('🔍 Starting navigation debug session...');

    // Test navigation setup
    const testResults = this.testNavigationRoutes();
    
    // Get current state
    const currentState = this.getCurrentNavigationState();
    
    // Log comprehensive debug info
    const debugInfo = {
      timestamp: new Date().toISOString(),
      navigationReady: NavigationService.isReady(),
      currentState,
      testResults,
      recommendations: []
    };

    // Generate recommendations
    if (!debugInfo.navigationReady) {
      debugInfo.recommendations.push('Wait for NavigationContainer to be ready before navigating');
    }

    if (testResults.errors.length > 0) {
      debugInfo.recommendations.push('Check AppNavigator.jsx for missing route definitions');
      debugInfo.recommendations.push('Verify screen imports are correct');
    }

    logger.debug('🔍 Navigation debug complete:', debugInfo);
    
    return debugInfo;
  }
}

export default NavigationDebugger;
