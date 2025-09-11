import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";

// Environment detection for server-side
const isDevelopment = process.env.NODE_ENV === 'development';

// Initialize Firebase Admin if not already initialized
if (!getApps().length) {
  try {
    console.log('Initializing Firebase Admin...');
    console.log(`🔧 Using ${isDevelopment ? 'DEVELOPMENT' : 'PRODUCTION'} Firebase project`);
    
    // Select appropriate environment variables
    const projectId = isDevelopment ? process.env.FIREBASE_PROJECT_ID_DEV : process.env.FIREBASE_PROJECT_ID;
    const clientEmail = isDevelopment ? process.env.FIREBASE_CLIENT_EMAIL_DEV : process.env.FIREBASE_CLIENT_EMAIL;
    const privateKeyEnv = isDevelopment ? process.env.FIREBASE_PRIVATE_KEY_DEV : process.env.FIREBASE_PRIVATE_KEY;
    
    console.log('Project ID:', projectId);
    console.log('Client Email:', clientEmail);
    console.log('Private Key available:', !!privateKeyEnv);
    
    // Handle different private key formats
    let privateKey = privateKeyEnv;
    if (privateKey) {
      // Replace literal \n with actual newlines
      privateKey = privateKey.replace(/\\n/g, '\n');
      
      // Add PEM headers if missing
      if (!privateKey.startsWith('-----BEGIN PRIVATE KEY-----')) {
        privateKey = `-----BEGIN PRIVATE KEY-----\n${privateKey}\n-----END PRIVATE KEY-----`;
      }
    }
    
    const credential = cert({
      projectId: projectId,
      clientEmail: clientEmail,
      privateKey: privateKey,
    });
    
    initializeApp({
      credential: credential,
      projectId: projectId,
    });
    
    console.log('Firebase Admin initialized successfully');
    
    // Test basic Firestore connection
    const testDb = getFirestore();
    console.log('Firestore instance created successfully');
    
  } catch (error) {
    console.error('Failed to initialize Firebase Admin:', error);
    console.error('Error details:', (error as Error).message);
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
  referrals: adminDb.collection('referrals'),
  grandPrizeWinners: adminDb.collection('grand_prize_winners'),
  menuLinks: adminDb.collection('menu_links'),
  emailJobs: adminDb.collection('EmailJobs'),
  emailTemplates: adminDb.collection('EmailTemplates'),
  partnershipInquiries: adminDb.collection('partnership_inquiries'),
  leaderboards: adminDb.collection('leaderboards'),
  itemRewardTypes: adminDb.collection('itemRewardTypes'),
  itemRewardInstances: adminDb.collection('itemRewardInstances'),
  collectionsGuards: adminDb.collection('collectionsGuards'),
};

// Export FieldValue and Timestamp for use in other files
export { FieldValue, Timestamp };