import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  setPersistence,
  browserLocalPersistence,
  Auth 
} from "firebase/auth";
import { getFirestore, Firestore } from "firebase/firestore";
import { getStorage, FirebaseStorage } from "firebase/storage";

// Environment detection - must match server-side logic
const isProduction = () => {
  if (typeof window === 'undefined') {
    // Server-side or build time - check environment variables
    const nodeEnv = import.meta.env.NODE_ENV || '';
    return nodeEnv === 'production';
  }
  
  const hostname = window.location.hostname;
  
  // Production indicators
  if (hostname.includes('.replit.app')) return true;
  if (hostname === 'bumpago.com' || hostname === 'www.bumpago.com') return true;
  
  // Development indicators
  if (hostname.includes('.replit.dev')) return false;
  if (hostname === 'localhost') return false;
  
  // Default to production for deployed environments
  return true;
};

// Get Firebase config based on environment
const getFirebaseConfig = () => {
  // TEMPORARY FIX: Force development database for all environments
  console.log('⚠️ TEMPORARY: Using DEVELOPMENT Firebase project for all environments');
  return {
    apiKey: import.meta.env.VITE_FIREBASE_DEV_API_KEY,
    authDomain: `${import.meta.env.VITE_FIREBASE_DEV_PROJECT_ID}.firebaseapp.com`,
    projectId: import.meta.env.VITE_FIREBASE_DEV_PROJECT_ID,
    storageBucket: `${import.meta.env.VITE_FIREBASE_DEV_PROJECT_ID}.firebasestorage.app`,
    appId: import.meta.env.VITE_FIREBASE_DEV_APP_ID,
  };
};

const firebaseConfig = getFirebaseConfig();

const app = initializeApp(firebaseConfig);

export const auth: Auth = getAuth(app);

// Set persistence to keep users logged in across browser sessions
setPersistence(auth, browserLocalPersistence).catch((error) => {
  console.error("Error setting auth persistence:", error);
});
export const db: Firestore = getFirestore(app);
export const storage: FirebaseStorage = getStorage(app);

// Authentication functions
export const signUpUser = (email: string, password: string) => 
  createUserWithEmailAndPassword(auth, email, password);

export const signInUser = (email: string, password: string) => 
  signInWithEmailAndPassword(auth, email, password);

export const signOutUser = () => signOut(auth);

export default app;
