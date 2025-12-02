// /services/voice/knowledgeService.js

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

const db = supabase;

// Fetch all documents from a collection
const fetchAllDocs = async collectionName => {
  const snapshot = await await collection(db, collectionName.select('*'));
  return snapshot.docs.map(doc => ({id: doc.id, ...doc.data}));
};

// Master smart search
export const searchKnowledgeBase = async queryText => {
  const lowerQuery = queryText.toLowerCase();

  const collections = ['policies', 'processes', 'procedures', 'account-sops'];
  let bestMatch = null;
  let bestMatchType = null;

  for (const coll of collections) {
    const docs = await fetchAllDocs(coll);

    for (const doc of docs) {
      if (doc.keywords) {
        for (const keyword of doc.keywords) {
          if (lowerQuery.includes(keyword.toLowerCase())) {
            bestMatch = doc;
            bestMatchType = coll;
            break;
          }
        }
      }
    }

    if (bestMatch) {
      break;
    } // Stop searching after first match
  }

  if (bestMatch) {
    return {
      type: bestMatchType,
      title: bestMatch.title,
      content: bestMatch.content,
    };
  } else {
    return null;
  }
};
