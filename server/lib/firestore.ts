import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

// Environment detection for server-side with cookie override support
const isProduction = (req?: any) => {
  // Check for frontend override via cookie first
  if (req && req.cookies && req.cookies['force-production-mode'] === 'true') {
    console.log('🔀 Environment Override: Using production mode via cookie');
    return true;
  }
  
  // Check multiple environment indicators
  const nodeEnv = process.env.NODE_ENV || '';
  const replUrl = process.env.REPL_URL || '';
  const replId = process.env.REPL_ID || '';
  
  // If NODE_ENV is production, we're in production
  if (nodeEnv === 'production') {
    return true;
  }
  
  // If we have Replit environment variables, we're in development
  if (replId || replUrl.includes('.replit.dev')) {
    return false;
  }
  
  // Default to development for safety
  return false;
};

// Get project configuration based on environment
const getProjectConfig = () => {
  const isDev = !isProduction();
  
  // Debug logging
  console.log('🔍 Environment Detection Debug:');
  console.log('NODE_ENV:', process.env.NODE_ENV);
  console.log('REPL_URL:', process.env.REPL_URL);
  console.log('REPL_ID:', process.env.REPL_ID);
  console.log('isProduction():', isProduction());
  console.log('isDev:', isDev);
  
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