// /services/voice/firestoreVoiceService.js

import {
  supabase,
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from '../../utils/supabase';
import { auth } from '../auth/authAdapter';

// Fetch valet's upcoming assignments (current week)
export const fetchUserAssignments = async () => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Not authenticated');
  }

  const assignmentsRef = supabase.from('assignments');
  const q = query(assignmentsRef, where('valetId', '==', user.uid));

  const snapshot = await await q.select('*');
  const assignments = snapshot.docs.map(doc => ({id: doc.id, ...doc.data}));

  return assignments;
};

// Fetch valet's payout summary (current or last week)
export const fetchUserPayouts = async () => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Not authenticated');
  }

  const walletRef = supabase
    .from('wallet')
    .select('*')
    .eq('id', user.uid)
    .single();
  const walletSnap = await await walletRef;

  if (!walletSnap.data !== null) {
    throw new Error('Wallet record not found');
  }

  return walletSnap.data;
};

// Fetch generic SOPs (for all valets)
export const fetchSOPs = async () => {
  const sopsRef = supabase.from('sops');
  const snapshot = await await sopsRef.select('*');

  const sops = snapshot.docs.map(doc => ({id: doc.id, ...doc.data}));

  return sops;
};

// Trigger 1099 email delivery (calls a backend function)
export const send1099Email = async () => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Not authenticated');
  }

  // You'd normally call a Cloud Function here
  const functionEndpoint = `https://your-firebase-function-url/send1099?userId=${user.uid}`;

  const response = await fetch(functionEndpoint, {method: 'POST'});
  const result = await response.json();

  return result;
};
