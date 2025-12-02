// Firestore adapter that prefers the real Firebase implementation but
// gracefully falls back to a lightweight mock when native modules are absent.
import AsyncStorage from '@react-native-async-storage/async-storage';

class FirestoreFallback {
  constructor() {
    this.collections = new Map();
  }

  collection(collectionName) {
    return new FirestoreCollectionFallback(collectionName, this.collections);
  }
}

class FirestoreCollectionFallback {
  constructor(name, collections) {
    this.name = name;
    this.collections = collections;
  }

  doc(docId) {
    return new FirestoreDocumentFallback(this.name, docId, this.collections);
  }

  async add(data) {
    const docId = `doc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const docRef = this.doc(docId);
    await docRef.set(data);
    return docRef;
  }

  async get() {
    // Return mock query snapshot
    return {
      docs: [],
      empty: true,
      size: 0,
      forEach: () => {},
    };
  }

  where(field, operator, value) {
    // Return self for chaining
    return this;
  }

  orderBy(field, direction = 'asc') {
    // Return self for chaining
    return this;
  }

  limit(count) {
    // Return self for chaining
    return this;
  }

  startAfter(doc) {
    // Return self for chaining
    return this;
  }

  onSnapshot(callback) {
    // Return unsubscribe function
    return () => {};
  }
}

class FirestoreDocumentFallback {
  constructor(collectionName, docId, collections) {
    this.collectionName = collectionName;
    this.docId = docId;
    this.collections = collections;
  }

  async get() {
    const key = `${this.collectionName}_${this.docId}`;
    const data = await AsyncStorage.getItem(key);
    
    return {
      exists: !!data,
      data: data ? JSON.parse(data) : null,
      id: this.docId,
    };
  }

  async set(data) {
    const key = `${this.collectionName}_${this.docId}`;
    await AsyncStorage.setItem(key, JSON.stringify(data));
    return this;
  }

  async update(data) {
    const key = `${this.collectionName}_${this.docId}`;
    const existing = await AsyncStorage.getItem(key);
    const existingData = existing ? JSON.parse(existing) : {};
    const updatedData = { ...existingData, ...data };
    await AsyncStorage.setItem(key, JSON.stringify(updatedData));
    return this;
  }

  async delete() {
    const key = `${this.collectionName}_${this.docId}`;
    await AsyncStorage.removeItem(key);
    return this;
  }

  onSnapshot(callback) {
    // Return unsubscribe function
    return () => {};
  }
}

function createFallbackFirestore() {
  return new FirestoreFallback();
}

let firestoreInstance;
let isRealFirebase = false;

try {
  // Attempt to load the real Firebase Firestore implementation when available.
  const firebaseFirestoreModule = require('@react-native-firebase/firestore');
  const firebaseFirestore = firebaseFirestoreModule?.default || firebaseFirestoreModule;

  if (typeof firebaseFirestore === 'function') {
    firestoreInstance = firebaseFirestore;
    isRealFirebase = true;
  }
} catch (error) {
  // eslint-disable-next-line no-console
  console.warn(
    '[firestoreAdapter] Falling back to mock Firestore implementation:',
    error?.message || error,
  );
}

if (!firestoreInstance) {
  // Create fallback instance once
  const fallbackInstance = createFallbackFirestore();
  // Wrap in a function to match Firebase API
  firestoreInstance = () => fallbackInstance;
}

// Export a function that always returns the firestore instance
const firestore = () => {
  if (isRealFirebase) {
    // Real Firebase - call the function to get instance
    return firestoreInstance();
  } else {
    // Fallback - return the wrapped instance
    return firestoreInstance();
  }
};

export default firestore;
