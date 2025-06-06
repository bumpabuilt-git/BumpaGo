// Diagnose production deployment database connection
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

async function diagnoseProductionDeployment() {
  console.log('🔍 PRODUCTION DEPLOYMENT DIAGNOSIS\n');
  
  // Check environment detection in production
  console.log('Environment Variables in Production:');
  console.log(`NODE_ENV: ${process.env.NODE_ENV || 'undefined'}`);
  console.log(`REPL_URL: ${process.env.REPL_URL || 'undefined'}`);
  console.log(`REPL_ID: ${process.env.REPL_ID || 'undefined'}`);
  
  // Simulate the exact environment detection logic
  const isProduction = () => {
    return process.env.NODE_ENV === 'production' || 
           (process.env.REPL_URL && !process.env.REPL_ID);
  };
  
  const isDev = !!process.env.REPL_ID && !process.env.REPL_URL;
  
  console.log(`\nEnvironment Detection Results:`);
  console.log(`isProduction(): ${isProduction()}`);
  console.log(`isDev: ${isDev}`);
  
  // Determine which Firebase config should be used
  if (isDev) {
    console.log('\n🔧 Should use DEVELOPMENT Firebase project (bumpago-dev)');
    console.log('Config variables:');
    console.log(`  - VITE_FIREBASE_DEV_PROJECT_ID: ${process.env.VITE_FIREBASE_DEV_PROJECT_ID || 'MISSING'}`);
    console.log(`  - FIREBASE_DEV_CLIENT_EMAIL: ${process.env.FIREBASE_DEV_CLIENT_EMAIL ? 'Present' : 'MISSING'}`);
    console.log(`  - FIREBASE_DEV_PRIVATE_KEY: ${process.env.FIREBASE_DEV_PRIVATE_KEY ? 'Present' : 'MISSING'}`);
  } else {
    console.log('\n🚀 Should use PRODUCTION Firebase project (bumpa-scavenger-hunt)');
    console.log('Config variables:');
    console.log(`  - VITE_FIREBASE_PROJECT_ID: ${process.env.VITE_FIREBASE_PROJECT_ID || 'MISSING'}`);
    console.log(`  - FIREBASE_CLIENT_EMAIL: ${process.env.FIREBASE_CLIENT_EMAIL ? 'Present' : 'MISSING'}`);
    console.log(`  - FIREBASE_PRIVATE_KEY: ${process.env.FIREBASE_PRIVATE_KEY ? 'Present' : 'MISSING'}`);
  }
  
  // Test actual Firebase connection
  console.log('\n=== TESTING FIREBASE CONNECTION ===');
  
  try {
    let projectId, clientEmail, privateKey, projectName;
    
    if (isDev) {
      projectId = process.env.VITE_FIREBASE_DEV_PROJECT_ID;
      clientEmail = process.env.FIREBASE_DEV_CLIENT_EMAIL;
      privateKey = process.env.FIREBASE_DEV_PRIVATE_KEY;
      projectName = 'development';
    } else {
      projectId = process.env.VITE_FIREBASE_PROJECT_ID;
      clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
      privateKey = process.env.FIREBASE_PRIVATE_KEY;
      projectName = 'production';
    }
    
    console.log(`Testing ${projectName} Firebase connection...`);
    console.log(`Project ID: ${projectId}`);
    console.log(`Client Email: ${clientEmail}`);
    console.log(`Private Key: ${privateKey ? 'Present (length: ' + privateKey.length + ')' : 'Missing'}`);
    
    if (!projectId || !clientEmail || !privateKey) {
      console.log('❌ Missing required Firebase credentials');
      return;
    }
    
    // Initialize Firebase
    const app = initializeApp({
      credential: cert({
        projectId: projectId,
        clientEmail: clientEmail,
        privateKey: privateKey.replace(/\\n/g, '\n')
      }),
      projectId: projectId
    }, 'production-diagnosis');
    
    const db = getFirestore(app);
    console.log('✅ Firebase Admin initialized');
    
    // Test database access
    console.log('\n=== TESTING DATABASE ACCESS ===');
    
    // Test Users collection
    const usersSnapshot = await db.collection('Users').limit(3).get();
    console.log(`Users found: ${usersSnapshot.size}`);
    
    // Test Hunts collection
    const huntsSnapshot = await db.collection('Hunts').limit(3).get();
    console.log(`Hunts found: ${huntsSnapshot.size}`);
    
    // Test Items collection
    const itemsSnapshot = await db.collection('Items').limit(3).get();
    console.log(`Items found: ${itemsSnapshot.size}`);
    
    // Test Locations collection
    const locationsSnapshot = await db.collection('Locations').limit(3).get();
    console.log(`Locations found: ${locationsSnapshot.size}`);
    
    if (usersSnapshot.size === 0 && huntsSnapshot.size === 0 && itemsSnapshot.size === 0) {
      console.log('\n⚠️  Database appears empty - this could be the issue');
      console.log('Possible causes:');
      console.log('1. Wrong Firebase project selected');
      console.log('2. Environment detection not working correctly');
      console.log('3. Production database is actually empty');
    } else {
      console.log('\n✅ Database has data - connection successful');
    }
    
  } catch (error) {
    console.log(`\n❌ Firebase connection failed: ${error.message}`);
    
    if (error.message.includes('project does not exist')) {
      console.log('→ Wrong project ID or project doesn\'t exist');
    } else if (error.message.includes('private key')) {
      console.log('→ Private key formatting issue');
    } else if (error.message.includes('permission')) {
      console.log('→ Service account lacks permissions');
    }
  }
}

diagnoseProductionDeployment();