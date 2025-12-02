/**
 * MobileInvoiceCreator - Mobile-optimized invoice creation
 *
 * Allows users with proper badge permissions to:
 * - Select client
 * - Select week
 * - Pick which assignments to include
 * - Send invoice from phone
 */

import React, { useState, useEffect } from 'react';
import { BadgeAuthService } from '../services/BadgeAuthService';
import InvoiceService from '../services/InvoiceService';
import { supabase } from '../lib/supabase';
import { format, startOfWeek, endOfWeek } from 'date-fns';

const VEGAS_GOLD = '#AEA36D';

const MobileInvoiceCreator = ({ currentUser, onClose, onSuccess }) => {
  const [step, setStep] = useState('check'); // check, select-client, select-week, select-assignments, confirm

  // Permission state
  const [authorized, setAuthorized] = useState(false);
  const [authorizedClients, setAuthorizedClients] = useState([]);

  // Selection state
  const [selectedClient, setSelectedClient] = useState(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedWeek, setSelectedWeek] = useState(getCurrentWeekNumber());
  const [assignments, setAssignments] = useState([]);
  const [selectedAssignments, setSelectedAssignments] = useState(new Set());

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Check permissions on mount
  useEffect(() => {
    checkPermissions();
  }, []);

  // Load assignments when client/week selected
  useEffect(() => {
    if (selectedClient && selectedWeek) {
      loadAssignments();
    }
  }, [selectedClient, selectedWeek, selectedYear]);

  /**
   * Check if user has invoice creation permissions
   */
  const checkPermissions = async () => {
    setLoading(true);
    try {
      const canCreate = await BadgeAuthService.canPerformAction(
        currentUser.id,
        'create_invoice'
      );

      if (!canCreate) {
        setError('You do not have permission to create invoices');
        setStep('unauthorized');
        return;
      }

      const clients = await BadgeAuthService.getAuthorizedClients(currentUser.id);

      if (!clients.length) {
        setError('No clients available for invoicing');
        setStep('unauthorized');
        return;
      }

      setAuthorizedClients(clients);
      setAuthorized(true);
      setStep('select-client');

    } catch (err) {
      console.error('Permission check error:', err);
      setError(err.message);
      setStep('unauthorized');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Load assignments for selected client/week
   */
  const loadAssignments = async () => {
    setLoading(true);
    setError(null);

    try {
      const { weekStart, weekEnd } = getWeekDates(selectedYear, selectedWeek);

      const { data, error: fetchError } = await supabase
        .from('assignments')
        .select(`
          *,
          product:products(name, clientRate, valetPayout),
          valet:valets!assignments_valet_id_fkey(display_name, first_name, last_name)
        `)
        .eq('client_id', selectedClient.id)
        .gte('shift_date', weekStart)
        .lte('shift_date', weekEnd)
        .in('status', ['approved', 'completed', 'paid'])
        .order('shift_date', { ascending: true });

      if (fetchError) throw fetchError;

      setAssignments(data || []);

      // Auto-select all assignments
      setSelectedAssignments(new Set(data?.map(a => a.id) || []));

      setStep('select-assignments');

    } catch (err) {
      console.error('Error loading assignments:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Toggle assignment selection
   */
  const toggleAssignment = (assignmentId) => {
    setSelectedAssignments(prev => {
      const newSet = new Set(prev);
      if (newSet.has(assignmentId)) {
        newSet.delete(assignmentId);
      } else {
        newSet.add(assignmentId);
      }
      return newSet;
    });
  };

  /**
   * Calculate invoice totals
   */
  const calculateTotals = () => {
    const selected = assignments.filter(a => selectedAssignments.has(a.id));

    const totalRevenue = selected.reduce((sum, a) => {
      const rate = a.product?.client_rate || 0;
      const hours = a.duration_hours || 0;
      return sum + (rate * hours);
    }, 0);

    const totalHours = selected.reduce((sum, a) => sum + (a.duration_hours || 0), 0);

    return {
      assignmentCount: selected.length,
      totalHours,
      totalRevenue
    };
  };

  /**
   * Send invoice
   */
  const handleSendInvoice = async () => {
    setLoading(true);
    setError(null);

    try {
      const totals = calculateTotals();
      const { weekStart, weekEnd } = getWeekDates(selectedYear, selectedWeek);

      // Create and send invoice via InvoiceService
      const result = await InvoiceService.createAndSendInvoice({
        clientId: selectedClient.id,
        weekNumber: selectedWeek,
        year: selectedYear,
        weekStartDate: weekStart,
        weekEndDate: weekEnd,
        totalAmount: totals.totalRevenue,
        assignmentCount: totals.assignmentCount,
        totalHours: totals.totalHours,
        sentBy: currentUser.id,
        assignmentIds: Array.from(selectedAssignments)
      });

      console.log('✅ Invoice created and sent:', result.invoice);

      if (!result.emailSent) {
        console.warn('Invoice created but email failed:', result.emailError);
        // Show warning but don't block - invoice was created successfully
      }

      onSuccess?.(result.invoice);
      onClose();

    } catch (err) {
      console.error('Error sending invoice:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Render unauthorized state
  if (step === 'unauthorized') {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center z-50 p-4">
        <div className="bg-gray-900 rounded-lg p-6 max-w-sm w-full">
          <h2 className="text-xl font-bold text-white mb-4">Not Authorized</h2>
          <p className="text-gray-400 mb-6">{error}</p>
          <button
            onClick={onClose}
            className="w-full py-3 rounded-lg bg-gray-800 text-white"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  // Render loading state
  if (loading && step === 'check') {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center z-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4" style={{ borderColor: VEGAS_GOLD }}></div>
          <p className="text-gray-400">Checking permissions...</p>
        </div>
      </div>
    );
  }

  const totals = calculateTotals();

  return (
    <div className="fixed inset-0 bg-black flex flex-col z-50">
      {/* Header */}
      <div className="bg-gray-900 border-b border-gray-800 p-4 flex items-center justify-between">
        <button onClick={onClose} className="text-gray-400">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        <h1 className="text-lg font-bold text-white">Create Invoice</h1>
        <div className="w-6"></div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* Error */}
        {error && (
          <div className="bg-red-900/20 border border-red-500 rounded-lg p-3 mb-4 text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Step 1: Select Client */}
        {step === 'select-client' && (
          <div>
            <h2 className="text-white font-semibold mb-3">Select Client</h2>
            <div className="space-y-2">
              {authorizedClients.map(client => (
                <button
                  key={client.id}
                  onClick={() => {
                    setSelectedClient(client);
                    setStep('select-week');
                  }}
                  className="w-full p-4 bg-gray-900 border border-gray-800 rounded-lg text-left hover:border-vegas-gold transition-colors"
                >
                  <div className="font-medium text-white">{client.display_name || client.name}</div>
                  {client.billing_model && (
                    <div className="text-xs text-gray-500 mt-1">{client.billing_model}</div>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Select Week */}
        {step === 'select-week' && (
          <div>
            <button
              onClick={() => setStep('select-client')}
              className="flex items-center gap-2 text-gray-400 mb-4"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Change Client
            </button>

            <h2 className="text-white font-semibold mb-3">
              {selectedClient?.display_name || selectedClient?.name}
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-2">Year</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                  className="w-full p-3 bg-gray-900 border border-gray-800 rounded-lg text-white"
                >
                  {[2024, 2025, 2026].map(year => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-2">Week</label>
                <select
                  value={selectedWeek}
                  onChange={(e) => setSelectedWeek(parseInt(e.target.value))}
                  className="w-full p-3 bg-gray-900 border border-gray-800 rounded-lg text-white"
                >
                  {Array.from({ length: 52 }, (_, i) => i + 1).map(week => (
                    <option key={week} value={week}>
                      Week {week} - {getWeekDateRange(selectedYear, week)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={loadAssignments}
                disabled={loading}
                className="w-full py-3 rounded-lg font-medium text-black disabled:opacity-50"
                style={{ backgroundColor: VEGAS_GOLD }}
              >
                {loading ? 'Loading...' : 'Continue'}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Select Assignments */}
        {step === 'select-assignments' && (
          <div>
            <button
              onClick={() => setStep('select-week')}
              className="flex items-center gap-2 text-gray-400 mb-4"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Change Week
            </button>

            <h2 className="text-white font-semibold mb-1">
              {selectedClient?.display_name || selectedClient?.name}
            </h2>
            <p className="text-gray-400 text-sm mb-4">
              Week {selectedWeek}, {selectedYear}
            </p>

            {assignments.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                No approved assignments for this week
              </div>
            ) : (
              <>
                <div className="space-y-2 mb-4">
                  {assignments.map(assignment => {
                    const isSelected = selectedAssignments.has(assignment.id);
                    const revenue = (assignment.product?.client_rate || 0) * (assignment.duration_hours || 0);

                    return (
                      <button
                        key={assignment.id}
                        onClick={() => toggleAssignment(assignment.id)}
                        className={`w-full p-3 rounded-lg border transition-colors text-left ${
                          isSelected
                            ? 'border-vegas-gold bg-vegas-gold/10'
                            : 'border-gray-800 bg-gray-900'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="font-medium text-white">
                              {format(new Date(assignment.shift_date), 'MMM d, yyyy')}
                            </div>
                            <div className="text-sm text-gray-400 mt-1">
                              {assignment.product?.name || 'Service'} • {assignment.duration_hours}hrs
                            </div>
                            {assignment.valet && (
                              <div className="text-xs text-gray-500 mt-1">
                                {assignment.valet.display_name || `${assignment.valet.first_name} ${assignment.valet.last_name}`}
                              </div>
                            )}
                          </div>
                          <div className="text-right ml-3">
                            <div className="font-medium text-white">${revenue.toFixed(2)}</div>
                            <div className={`text-xs mt-1 ${isSelected ? 'text-vegas-gold' : 'text-gray-500'}`}>
                              {isSelected ? '✓ Selected' : 'Tap to select'}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Totals */}
                <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 mb-4">
                  <div className="flex justify-between mb-2">
                    <span className="text-gray-400">Selected:</span>
                    <span className="text-white font-medium">{totals.assignmentCount} assignments</span>
                  </div>
                  <div className="flex justify-between mb-2">
                    <span className="text-gray-400">Total Hours:</span>
                    <span className="text-white font-medium">{totals.totalHours}h</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-gray-800">
                    <span className="text-gray-400">Invoice Total:</span>
                    <span className="text-xl font-bold" style={{ color: VEGAS_GOLD }}>
                      ${totals.totalRevenue.toFixed(2)}
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleSendInvoice}
                  disabled={loading || selectedAssignments.size === 0}
                  className="w-full py-4 rounded-lg font-bold text-black disabled:opacity-50"
                  style={{ backgroundColor: VEGAS_GOLD }}
                >
                  {loading ? 'Sending...' : `Send Invoice - $${totals.totalRevenue.toFixed(2)}`}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// Helper functions
function getCurrentWeekNumber() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const diff = now - start;
  const oneWeek = 1000 * 60 * 60 * 24 * 7;
  return Math.ceil(diff / oneWeek);
}

function getWeekDates(year, weekNumber) {
  const firstDay = new Date(year, 0, 1);
  const daysToAdd = (weekNumber - 1) * 7;
  const weekStart = new Date(firstDay.getTime() + daysToAdd * 24 * 60 * 60 * 1000);
  const weekEnd = new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000);

  return {
    weekStart: weekStart.toISOString().split('T')[0],
    weekEnd: weekEnd.toISOString().split('T')[0]
  };
}

function getWeekDateRange(year, weekNumber) {
  const { weekStart, weekEnd } = getWeekDates(year, weekNumber);
  return `${format(new Date(weekStart), 'MMM d')} - ${format(new Date(weekEnd), 'MMM d')}`;
}

export default MobileInvoiceCreator;
