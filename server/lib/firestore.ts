import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

// Environment detection for server-side
const isProduction = () => {
  // Check if we're running on the production domain
  const replUrl = process.env.REPL_URL || '';
  return !replUrl.includes('.replit.dev');
};

// Get project configuration based on environment
const getProjectConfig = () => {
  const isDev = !isProduction();
  
  if (isDev) {
    console.log('🔧 Server using DEVELOPMENT Firebase project (bumpago-dev)');
    return {
      projectId: process.env.VITE_FIREBASE_DEV_PROJECT_ID,
      clientEmail: process.env.FIREBASE_DEV_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_DEV_PRIVATE_KEY
    };
  } else {
    console.log('🚀 Server using PRODUCTION Firebase project (bumpa-scavenger-hunt)');
    return {
      projectId: process.env.VITE_FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY
    };
  }
};

// Initialize Firebase Admin if not already initialized
if (!getApps().length) {
  try {
    const config = getProjectConfig();
    
    console.log('Initializing Firebase Admin...');
    console.log('Project ID:', config.projectId);
    console.log('Client Email:', config.clientEmail);
    console.log('Private Key available:', !!config.privateKey);
    
    // Handle different private key formats
    let privateKey = config.privateKey;
    if (privateKey) {
      // Replace literal \n with actual newlines
      privateKey = privateKey.replace(/\\n/g, '\n');
      
      // Add PEM headers if missing
      if (!privateKey.startsWith('-----BEGIN PRIVATE KEY-----')) {
        privateKey = `-----BEGIN PRIVATE KEY-----\n${privateKey}\n-----END PRIVATE KEY-----`;
      }
    }
    
    const credential = cert({
      projectId: config.projectId,
      clientEmail: config.clientEmail,
      privateKey: privateKey,
    });
    
    initializeApp({
      credential: credential,
      projectId: config.projectId,
    });
    
    console.log('Firebase Admin initialized successfully');
    
    // Test basic Firestore connection
    const testDb = getFirestore();
    console.log('Firestore instance created successfully');
    
  } catch (error) {
    console.error('Failed to initialize Firebase Admin:', error);
    console.error('Error details:', error.message);
    throw error;
  }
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
  raffleEntries: adminDb.collection('raffle_entries'),
  raffleResults: adminDb.collection('raffle_results'),
};

// Export FieldValue for use in other files
export { FieldValue };