/**
 * OnboardingGuard - Redirects to onboarding if incomplete
 *
 * Checks onboarding status on app launch and redirects to WebView
 * if valet needs to complete re-onboarding
 */

import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { supabase } from '../services/supabaseClient';
import logger from '../utils/logger/LoggerService';

const OnboardingGuard = ({ children, navigation }) => {
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState(null);

  useEffect(() => {
    checkOnboardingStatus();
  }, []);

  const checkOnboardingStatus = async () => {
    try {
      // Get current auth user
      const { data: { user: authUser } } = await supabase.auth.getUser();

      if (!authUser) {
        // Not logged in - redirect to login
        logger.debug('[OnboardingGuard] No auth user, redirecting to login');
        navigation.replace('Login');
        return;
      }

      setUser(authUser);

      // Get valet record
      const { data: valet, error: valetError } = await supabase
        .from('valets')
        .select('id, email, auth_user_id')
        .eq('auth_user_id', authUser.id)
        .single();

      if (valetError || !valet) {
        logger.error('[OnboardingGuard] Error fetching valet:', valetError);
        // Allow through - will handle in app
        setChecking(false);
        return;
      }

      // Check if signed contractor agreement
      const { data: contract, error: contractError } = await supabase
        .from('contracts')
        .select('id, signed_date, status')
        .eq('party_id', valet.id)
        .eq('party_type', 'valet')
        .eq('contract_type', 'independent_contractor_agreement')
        .eq('status', 'signed')
        .maybeSingle();

      if (contractError) {
        logger.error('[OnboardingGuard] Error checking contract:', contractError);
      }

      const hasSignedContract = contract && contract.signed_date;

      // Check onboarding progress
      const { data: onboarding, error: onboardingError } = await supabase
        .from('onboarding_progress')
        .select('status, completion_percentage')
        .eq('email', valet.email)
        .eq('status', 'completed')
        .maybeSingle();

      if (onboardingError) {
        logger.error('[OnboardingGuard] Error checking onboarding:', onboardingError);
      }

      const hasCompletedOnboarding = onboarding && onboarding.status === 'completed';

      // Decision: redirect to onboarding or allow through
      if (!hasSignedContract || !hasCompletedOnboarding) {
        logger.debug('[OnboardingGuard] Onboarding incomplete, redirecting to WebView');
        logger.debug(`  - Has contract: ${hasSignedContract}`);
        logger.debug(`  - Has completed: ${hasCompletedOnboarding}`);

        navigation.replace('OnboardingWebView', {
          valetEmail: valet.email,
          mode: 're-onboarding'
        });
      } else {
        logger.debug('[OnboardingGuard] Onboarding complete, allowing through');
        setChecking(false);
      }

    } catch (error) {
      logger.error('[OnboardingGuard] Error checking onboarding status:', error);
      // On error, allow through - better than blocking
      setChecking(false);
    }
  };

  if (checking) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#aea36d" />
      </View>
    );
  }

  return children;
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000000'
  }
});

export default OnboardingGuard;
