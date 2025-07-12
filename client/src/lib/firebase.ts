import { initializeApp, getApps, getApp } from "firebase/app";
import { 
  getAuth, 
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  setPersistence,
  browserLocalPersistence,
  updateEmail,
  reauthenticateWithCredential,
  EmailAuthProvider,
  verifyBeforeUpdateEmail,
  Auth 
} from "firebase/auth";
import { getFirestore, Firestore } from "firebase/firestore";
import { getStorage, FirebaseStorage } from "firebase/storage";

// Environment detection - temporarily forcing production Firebase for email testing
const isDevelopment = false; // Temporarily use production Firebase for email testing
// const isDevelopment = window.location.hostname.includes('replit.dev') || 
//                      window.location.hostname.includes('replit.co') ||
//                      window.location.hostname.includes('localhost');

console.log(`🔧 Using ${isDevelopment ? 'DEVELOPMENT' : 'PRODUCTION'} Firebase project (${isDevelopment ? import.meta.env.VITE_FIREBASE_PROJECT_ID_DEV : import.meta.env.VITE_FIREBASE_PROJECT_ID})`);

// Debug environment variables
console.log('Environment variables debug:');
console.log('VITE_FIREBASE_PROJECT_ID_DEV:', import.meta.env.VITE_FIREBASE_PROJECT_ID_DEV);
console.log('VITE_FIREBASE_API_KEY_DEV:', import.meta.env.VITE_FIREBASE_API_KEY_DEV ? 'exists' : 'missing');
console.log('VITE_FIREBASE_APP_ID_DEV:', import.meta.env.VITE_FIREBASE_APP_ID_DEV ? 'exists' : 'missing');

// Select appropriate Firebase config based on environment
const firebaseConfig = isDevelopment ? {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY_DEV,
  authDomain: `${import.meta.env.VITE_FIREBASE_PROJECT_ID_DEV}.firebaseapp.com`,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID_DEV,
  storageBucket: `${import.meta.env.VITE_FIREBASE_PROJECT_ID_DEV}.firebasestorage.app`,
  appId: import.meta.env.VITE_FIREBASE_APP_ID_DEV,
} : {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: `${import.meta.env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: `${import.meta.env.VITE_FIREBASE_PROJECT_ID}.firebasestorage.app`,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

console.log('Firebase config:', firebaseConfig);

// Initialize app only if it doesn't exist
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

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

// Email update functions
export const reauthenticateUser = async (currentPassword: string) => {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error("No authenticated user found");
  }
  
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  return reauthenticateWithCredential(user, credential);
};

export const updateUserEmail = async (newEmail: string) => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("No authenticated user found");
  }
  
  // Use verifyBeforeUpdateEmail instead of direct updateEmail
  // This sends a verification email to the new address before updating
  return verifyBeforeUpdateEmail(user, newEmail);
};

export default app;
