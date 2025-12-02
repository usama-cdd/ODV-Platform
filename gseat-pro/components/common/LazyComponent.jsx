import React, {Suspense, lazy, useEffect, useState} from 'react';
import {View, Text, ActivityIndicator, StyleSheet} from 'react-native';
import PerformanceOptimizationService from '../../services/PerformanceOptimizationService';
import logger from '../../utils/logger/LoggerService.js';

/**
 * Enhanced Lazy Component Wrapper
 * Provides optimized lazy loading with fallback UI and performance monitoring
 */
const LazyComponent = ({
  componentName,
  loadFunction,
  fallbackComponent: FallbackComponent = DefaultFallback,
  errorComponent: ErrorComponent = DefaultError,
  preload = false,
  priority = 'normal',
  timeout = 10000,
  retryAttempts = 2,
  onLoadStart,
  onLoadComplete,
  onLoadError,
  ...props
}) => {
  const [Component, setComponent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    loadComponent();
  }, []);

  const loadComponent = async () => {
    try {
      setLoading(true);
      setError(null);

      if (onLoadStart) {
        onLoadStart(componentName);
      }

      logger.debug(`🔄 Loading component: ${componentName}`);

      // Use performance service for optimized loading
      const loadedComponent =
        await PerformanceOptimizationService.lazyLoadComponent(
          componentName,
          loadFunction,
        );

      setComponent(() => loadedComponent.default || loadedComponent);
      setLoading(false);

      if (onLoadComplete) {
        onLoadComplete(componentName);
      }

      logger.debug(`✅ Component loaded successfully: ${componentName}`);
    } catch (loadError) {
      logger.error(`❌ Error loading component ${componentName}:`, loadError);

      if (retryCount < retryAttempts) {
        logger.debug(
          `🔄 Retrying component load: ${componentName} (${
            retryCount + 1
          }/${retryAttempts})`,
        );
        setRetryCount(prev => prev + 1);

        // Exponential backoff for retries
        setTimeout(() => {
          loadComponent();
        }, Math.pow(2, retryCount) * 1000);
      } else {
        setError(loadError);
        setLoading(false);

        if (onLoadError) {
          onLoadError(componentName, loadError);
        }
      }
    }
  };

  const handleRetry = () => {
    setRetryCount(0);
    loadComponent();
  };

  if (loading) {
    return <FallbackComponent componentName={componentName} />;
  }

  if (error) {
    return (
      <ErrorComponent
        componentName={componentName}
        error={error}
        onRetry={handleRetry}
      />
    );
  }

  if (!Component) {
    return (
      <ErrorComponent
        componentName={componentName}
        error={new Error('Component failed to load')}
        onRetry={handleRetry}
      />
    );
  }

  return <Component {...props} />;
};

/**
 * Default loading fallback component
 */
const DefaultFallback = ({componentName}) => (
  <View style={styles.fallbackContainer}>
    <ActivityIndicator size="large" color="#AEA36D" />
    <Text style={styles.fallbackText}>Loading {componentName}...</Text>
  </View>
);

/**
 * Default error component
 */
const DefaultError = ({componentName, error, onRetry}) => (
  <View style={styles.errorContainer}>
    <Text style={styles.errorTitle}>Failed to load {componentName}</Text>
    <Text style={styles.errorMessage}>{error?.message || 'Unknown error'}</Text>
    {onRetry && (
      <Text style={styles.retryButton} onPress={onRetry}>
        Tap to retry
      </Text>
    )}
  </View>
);

/**
 * Higher-order component for creating lazy components
 */
export const createLazyComponent = (
  componentName,
  loadFunction,
  options = {},
) => {
  return props => (
    <LazyComponent
      componentName={componentName}
      loadFunction={loadFunction}
      {...options}
      {...props}
    />
  );
};

/**
 * Hook for lazy loading components with performance tracking
 */
export const useLazyComponent = (componentName, loadFunction) => {
  const [component, setComponent] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    if (component || loading) {
      return component;
    }

    setLoading(true);
    setError(null);

    try {
      const loadedComponent =
        await PerformanceOptimizationService.lazyLoadComponent(
          componentName,
          loadFunction,
        );

      setComponent(loadedComponent.default || loadedComponent);
      return loadedComponent.default || loadedComponent;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return {
    component,
    loading,
    error,
    load,
  };
};

/**
 * Preload components for better UX
 */
export const preloadComponents = componentConfigs => {
  componentConfigs.forEach(({name, loadFunction, priority = 'normal'}) => {
    PerformanceOptimizationService.addBackgroundTask(
      `preload_${name}`,
      () =>
        PerformanceOptimizationService.lazyLoadComponent(name, loadFunction),
      priority,
    );
  });
};

const styles = StyleSheet.create({
  fallbackContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    padding: 20,
  },
  fallbackText: {
    color: '#AEA36D',
    fontSize: 16,
    marginTop: 10,
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    padding: 20,
  },
  errorTitle: {
    color: '#FF6B6B',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
  },
  errorMessage: {
    color: '#999',
    fontSize: 14,
    marginBottom: 20,
    textAlign: 'center',
  },
  retryButton: {
    color: '#AEA36D',
    fontSize: 16,
    fontWeight: 'bold',
    padding: 10,
    textDecorationLine: 'underline',
  },
});

export default LazyComponent;
