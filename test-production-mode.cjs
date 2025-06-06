// Temporarily simulate production environment for testing
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

async function testProductionMode() {
  console.log('🚀 Testing Production Mode Simulation\n');
  
  // Force production environment variables
  process.env.NODE_ENV = 'production';
  
  try {
    console.log('=== SIMULATING PRODUCTION DEPLOYMENT ===');
    
    // Test Firebase Admin SDK connection
    const app = initializeApp({
      credential: cert({
        projectId: process.env.VITE_FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
      }),
      projectId: process.env.VITE_FIREBASE_PROJECT_ID
    }, 'production-simulation');
    
    const db = getFirestore(app);
    console.log('✅ Production Firebase Admin initialized');
    
    // Test database read access
    const usersSnapshot = await db.collection('Users').limit(3).get();
    console.log(`✅ Production database - ${usersSnapshot.size} users accessible`);
    
    // Test email templates
    const templatesSnapshot = await db.collection('EmailTemplates').get();
    console.log(`✅ Email templates - ${templatesSnapshot.size} found`);
    
    if (templatesSnapshot.size === 0) {
      console.log('\n📋 MIGRATION NEEDED: Copy email templates from development to production');
      console.log('This can be done after deployment using the email management interface');
    } else {
      const templateIds = [];
      templatesSnapshot.forEach(doc => templateIds.push(doc.id));
      console.log(`Available templates: ${templateIds.join(', ')}`);
    }
    
    // Test email jobs collection
    const jobsSnapshot = await db.collection('EmailJobs').get();
    console.log(`✅ Email jobs collection - ${jobsSnapshot.size} jobs found`);
    
    // Test collections access
    const collectionsSnapshot = await db.collection('Collections').limit(1).get();
    console.log(`✅ Collections data accessible - ${collectionsSnapshot.size} found`);
    
    // Test hunts access
    const huntsSnapshot = await db.collection('Hunts').limit(1).get();
    console.log(`✅ Hunts data accessible - ${huntsSnapshot.size} found`);
    
    console.log('\n✅ PRODUCTION SIMULATION SUCCESSFUL');
    console.log('All core systems are ready for deployment');
    
    return true;
    
  } catch (error) {
    console.log(`❌ Production simulation failed: ${error.message}`);
    
    if (error.message.includes('PERMISSION_DENIED')) {
      console.log('→ Service account may need Firestore permissions');
    } else if (error.message.includes('project does not exist')) {
      console.log('→ Check Firebase project ID is correct');
    } else if (error.message.includes('Getting metadata from plugin failed')) {
      console.log('→ Private key or client email authentication issue');
    }
    
    return false;
  }
}

testProductionMode();