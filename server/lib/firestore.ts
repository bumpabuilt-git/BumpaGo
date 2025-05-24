import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

// Initialize Firebase Admin if not already initialized
if (!getApps().length) {
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  
  initializeApp({
    credential: cert({
      projectId: process.env.VITE_FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: privateKey,
    }),
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  });
}

export const adminDb = getFirestore();

// Firestore collection references
export const collections = {
  users: adminDb.collection('users'),
  profiles: adminDb.collection('profiles'),
  locations: adminDb.collection('locations'),
  hunts: adminDb.collection('hunts'),
  items: adminDb.collection('items'),
  collections: adminDb.collection('collections'),
  huntCompletions: adminDb.collection('hunt_completions'),
  raffleResults: adminDb.collection('raffle_results'),
};