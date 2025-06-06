import { initializeApp, getApps, cert, App } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { Request } from 'express';

// Track initialized apps
const initializedApps = new Map<string, App>();

// Environment detection with request-based override support
const isProductionMode = (req?: Request): boolean => {
  // Check for production test endpoint override first
  if (req && (req as any).forceProduction) {
    console.log('🔀 Environment Override: Using production mode for testing');
    return true;
  }
  
  // Check for frontend override via cookie first
  if (req && req.cookies) {
    console.log('🔍 Checking cookies:', req.cookies);
    if (req.cookies['force-production-mode'] === 'true') {
      console.log('🔀 Environment Override: Using production mode via cookie');
      return true;
    }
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
const getProjectConfig = (req?: Request) => {
  const isProd = isProductionMode(req);
  
  if (!isProd) {
    console.log('🔧 Using DEVELOPMENT Firebase project (bumpago-dev)');
    return {
      appName: 'dev-app',
      projectId: process.env.VITE_FIREBASE_DEV_PROJECT_ID,
      clientEmail: process.env.FIREBASE_DEV_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_DEV_PRIVATE_KEY
    };
  } else {
    console.log('🚀 Using PRODUCTION Firebase project (bumpa-scavenger-hunt)');
    return {
      appName: 'prod-app',
      projectId: process.env.VITE_FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY
    };
  }
};

// Get or create Firebase app for the request
export const getFirebaseApp = (req?: Request): App => {
  const config = getProjectConfig(req);
  
  // Check if app already exists
  if (initializedApps.has(config.appName)) {
    return initializedApps.get(config.appName)!;
  }
  
  // Initialize new app
  try {
    const app = initializeApp({
      credential: cert({
        projectId: config.projectId,
        clientEmail: config.clientEmail,
        privateKey: config.privateKey?.replace(/\\n/g, '\n')
      }),
      projectId: config.projectId
    }, config.appName);
    
    initializedApps.set(config.appName, app);
    console.log(`✅ Firebase app '${config.appName}' initialized for project: ${config.projectId}`);
    
    return app;
  } catch (error) {
    console.error(`❌ Failed to initialize Firebase app '${config.appName}':`, error);
    throw error;
  }
};

// Get Firestore instance for the request
export const getFirestoreForRequest = (req?: Request) => {
  const app = getFirebaseApp(req);
  return getFirestore(app);
};

// Export for backward compatibility
export const db = getFirestore(); // Default development app
export { FieldValue } from "firebase-admin/firestore";