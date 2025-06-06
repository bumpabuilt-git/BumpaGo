// Check what data exists in production database
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

async function checkProductionData() {
  console.log('🔍 CHECKING PRODUCTION DATABASE CONTENT\n');
  
  try {
    // Connect to production Firebase
    const app = initializeApp({
      credential: cert({
        projectId: process.env.VITE_FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
      }),
      projectId: process.env.VITE_FIREBASE_PROJECT_ID
    }, 'production-data-check');
    
    const db = getFirestore(app);
    console.log('✅ Connected to production database\n');
    
    // Check all collections
    const collections = ['Users', 'Profiles', 'Hunts', 'Items', 'Locations', 'Collections', 'EmailTemplates', 'EmailJobs'];
    
    for (const collectionName of collections) {
      try {
        const snapshot = await db.collection(collectionName).limit(5).get();
        console.log(`${collectionName}: ${snapshot.size} documents`);
        
        if (snapshot.size > 0 && collectionName === 'Users') {
          // Show first user (anonymized)
          const firstUser = snapshot.docs[0].data();
          console.log(`  Sample user: ${firstUser.email || 'No email'} (${firstUser.roles?.join(', ') || 'No roles'})`);
        }
        
        if (snapshot.size > 0 && collectionName === 'Hunts') {
          // Show hunt info
          const firstHunt = snapshot.docs[0].data();
          console.log(`  Hunt: ${firstHunt.name || 'Unnamed'} (${firstHunt.status || 'No status'})`);
        }
        
      } catch (error) {
        console.log(`${collectionName}: Error reading - ${error.message}`);
      }
    }
    
    // Get total counts for important collections
    console.log('\n=== PRODUCTION DATABASE SUMMARY ===');
    
    const userCount = await db.collection('Users').count().get();
    console.log(`Total Users: ${userCount.data().count}`);
    
    const huntCount = await db.collection('Hunts').count().get();
    console.log(`Total Hunts: ${huntCount.data().count}`);
    
    const itemCount = await db.collection('Items').count().get();
    console.log(`Total Items: ${itemCount.data().count}`);
    
    const locationCount = await db.collection('Locations').count().get();
    console.log(`Total Locations: ${locationCount.data().count}`);
    
    if (userCount.data().count === 0 && huntCount.data().count === 0) {
      console.log('\n❌ PRODUCTION DATABASE IS EMPTY');
      console.log('This explains why your deployed app shows no data.');
      console.log('\nRecommended actions:');
      console.log('1. Migrate data from development to production');
      console.log('2. Or set up fresh data in production');
      console.log('3. Or temporarily point production to development database');
    } else {
      console.log('\n✅ Production database contains data');
      console.log('The issue may be with authentication or permissions.');
    }
    
  } catch (error) {
    console.log(`❌ Failed to connect to production database: ${error.message}`);
    
    if (error.message.includes('Getting metadata from plugin failed')) {
      console.log('\nThis suggests the Firebase credentials are invalid for production.');
      console.log('Please verify the production Firebase private key and client email are correct.');
    }
  }
}

checkProductionData();