/**
 * Valet Pay Validator Component
 * 
 * Debug component to ensure we're always showing valet pay, not client charges.
 * Shows warnings when client charges are displayed instead of valet earnings.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { validateValetPayDisplay, calculateValetPay, formatValetPay } from '../../utils/valetPayCalculations';

const ValetPayValidator = ({ assignment, displayedAmount, product = null, visible = false }) => {
  const [validation, setValidation] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    if (assignment && displayedAmount !== undefined) {
      const result = validateValetPayDisplay(displayedAmount, assignment, product);
      setValidation(result);
      
      // Log warning if invalid
      if (!result.isValid) {
        console.warn('⚠️ VALET PAY VALIDATION FAILED:', {
          assignmentId: assignment.id,
          issue: result.issue,
          displayedAmount: result.displayedAmount,
          correctAmount: result.correctAmount,
          assignment: assignment,
          product: product
        });
      }
    }
  }, [assignment, displayedAmount, product]);

  if (!visible || !validation) {
    return null;
  }

  const getValidationColor = () => {
    if (validation.isValid) return '#4CAF50';
    if (validation.issue === 'showing_client_charge') return '#FF4444';
    return '#FF9800';
  };

  const getValidationIcon = () => {
    if (validation.isValid) return '✅';
    if (validation.issue === 'showing_client_charge') return '🚨';
    return '⚠️';
  };

  const getValidationMessage = () => {
    if (validation.isValid) {
      return 'Correctly showing valet pay';
    }
    
    switch (validation.issue) {
      case 'showing_client_charge':
        return 'WARNING: Showing client charge instead of valet pay!';
      case 'amount_mismatch':
        return 'Amount differs from calculated valet pay';
      default:
        return 'Pay validation issue detected';
    }
  };

  const handleFixPay = () => {
    const correctPay = formatValetPay(assignment, product);
    Alert.alert(
      'Correct Valet Pay',
      `The correct valet pay should be: ${correctPay}\n\nCurrently showing: $${displayedAmount}`,
      [
        { text: 'OK', style: 'default' },
        { 
          text: 'Copy Correct Amount', 
          onPress: () => {
            // In a real app, you might copy to clipboard or update the display
            console.log('Correct amount:', validation.correctAmount);
          }
        }
      ]
    );
  };

  return (
    <View style={[styles.container, { borderColor: getValidationColor() }]}>
      <TouchableOpacity 
        style={styles.header}
        onPress={() => setShowDetails(!showDetails)}
      >
        <Text style={styles.icon}>{getValidationIcon()}</Text>
        <Text style={[styles.message, { color: getValidationColor() }]}>
          {getValidationMessage()}
        </Text>
        <Text style={styles.toggle}>{showDetails ? '▼' : '▶'}</Text>
      </TouchableOpacity>

      {showDetails && (
        <View style={styles.details}>
          <View style={styles.detailRow}>
            <Text style={styles.label}>Displayed Amount:</Text>
            <Text style={styles.value}>${displayedAmount}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <Text style={styles.label}>Correct Valet Pay:</Text>
            <Text style={[styles.value, { color: '#4CAF50' }]}>
              ${validation.correctAmount}
            </Text>
          </View>
          
          {validation.issue === 'showing_client_charge' && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>
                🚨 This appears to be showing the client charge instead of what the valet will actually earn!
              </Text>
            </View>
          )}
          
          {!validation.isValid && (
            <TouchableOpacity style={styles.fixButton} onPress={handleFixPay}>
              <Text style={styles.fixButtonText}>Show Correct Amount</Text>
            </TouchableOpacity>
          )}
          
          <View style={styles.debugInfo}>
            <Text style={styles.debugTitle}>Debug Info:</Text>
            <Text style={styles.debugText}>Assignment ID: {assignment.id}</Text>
            <Text style={styles.debugText}>Base Rate: ${assignment.base_rate || 'N/A'}</Text>
            <Text style={styles.debugText}>Duration: {assignment.duration_hours || 'N/A'} hours</Text>
            <Text style={styles.debugText}>Valet Earnings: ${assignment.valet_earnings || 'N/A'}</Text>
            {product && (
              <>
                <Text style={styles.debugText}>Product Valet Rate: ${product.valet_rate || 'N/A'}</Text>
                <Text style={styles.debugText}>Product Client Rate: ${product.client_rate || 'N/A'}</Text>
              </>
            )}
          </View>
        </View>
      )}
    </View>
  );
};

// Global validator for development
export const validateAllValetPayDisplays = (assignments, products = {}) => {
  const issues = [];
  
  assignments.forEach(assignment => {
    const product = products[assignment.product_id];
    
    // Check if any common display amounts match client charges
    if (product?.client_rate && assignment.duration_hours) {
      const clientCharge = product.client_rate * assignment.duration_hours;
      const correctValetPay = calculateValetPay(assignment, product);
      
      if (Math.abs(clientCharge - correctValetPay.amount) > 1) {
        issues.push({
          assignmentId: assignment.id,
          clientCharge: clientCharge,
          correctValetPay: correctValetPay.amount,
          difference: clientCharge - correctValetPay.amount,
          risk: 'high' // High risk of showing wrong amount
        });
      }
    }
  });
  
  if (issues.length > 0) {
    console.warn('🚨 VALET PAY VALIDATION ISSUES FOUND:', issues);
  }
  
  return issues;
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#2A2A2A',
    borderWidth: 2,
    borderRadius: 8,
    margin: 8,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  icon: {
    fontSize: 16,
    marginRight: 8,
  },
  message: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  toggle: {
    fontSize: 12,
    color: '#999',
  },
  details: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#444',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    color: '#999',
  },
  value: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#CCCCCC',
  },
  warningBox: {
    backgroundColor: '#FF4444',
    padding: 8,
    borderRadius: 4,
    marginVertical: 8,
  },
  warningText: {
    fontSize: 12,
    color: '#FFF',
    fontWeight: 'bold',
  },
  fixButton: {
    backgroundColor: '#AEA36D',
    padding: 10,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 8,
  },
  fixButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#000',
  },
  debugInfo: {
    marginTop: 12,
    padding: 8,
    backgroundColor: '#1A1A1A',
    borderRadius: 4,
  },
  debugTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 4,
  },
  debugText: {
    fontSize: 11,
    color: '#999',
    marginBottom: 2,
  },
});

export default ValetPayValidator;
