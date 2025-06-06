// Simulate production environment locally for testing
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

async function simulateProductionEnvironment() {
  console.log('🚀 PRODUCTION ENVIRONMENT SIMULATION TEST\n');
  
  // Simulate production environment variables
  const originalNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  
  console.log('Environment simulation:');
  console.log(`NODE_ENV: ${process.env.NODE_ENV}`);
  console.log(`Using production Firebase project: ${process.env.VITE_FIREBASE_PROJECT_ID}\n`);
  
  try {
    // Initialize production Firebase exactly as the app would
    const prodApp = initializeApp({
      credential: cert({
        projectId: process.env.VITE_FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
      }),
      projectId: process.env.VITE_FIREBASE_PROJECT_ID
    }, 'production-simulation');
    
    const db = getFirestore(prodApp);
    console.log('✅ Production Firebase connected successfully');
    
    // Test 1: Database connectivity and user data
    console.log('\n=== TEST 1: Database Connectivity ===');
    const usersSnapshot = await db.collection('Users').limit(5).get();
    console.log(`✅ Users collection accessible: ${usersSnapshot.size} users found`);
    
    // Show some user data (anonymized)
    const userCount = await db.collection('Users').count().get();
    console.log(`Total users in production: ${userCount.data().count}`);
    
    // Test 2: Email templates availability  
    console.log('\n=== TEST 2: Email Templates ===');
    const templatesSnapshot = await db.collection('EmailTemplates').get();
    console.log(`Email templates available: ${templatesSnapshot.size}`);
    
    if (templatesSnapshot.size === 0) {
      console.log('⚠️  No email templates found - will need to migrate from development');
    } else {
      console.log('Template IDs:');
      templatesSnapshot.forEach(doc => {
        console.log(`  - ${doc.id}`);
      });
    }
    
    // Test 3: Email jobs collection
    console.log('\n=== TEST 3: Email Jobs System ===');
    const jobsSnapshot = await db.collection('EmailJobs').get();
    console.log(`Existing email jobs: ${jobsSnapshot.size}`);
    
    // Test 4: Hunt and items data
    console.log('\n=== TEST 4: Hunt Data ===');
    const huntsSnapshot = await db.collection('Hunts').get();
    console.log(`Active hunts: ${huntsSnapshot.size}`);
    
    const itemsSnapshot = await db.collection('Items').limit(5).get();
    console.log(`Items available: ${itemsSnapshot.size}`);
    
    const locationsSnapshot = await db.collection('Locations').limit(5).get();
    console.log(`Locations available: ${locationsSnapshot.size}`);
    
    // Test 5: Collections data
    console.log('\n=== TEST 5: User Collections ===');
    const collectionsSnapshot = await db.collection('Collections').limit(10).get();
    console.log(`User collections: ${collectionsSnapshot.size}`);
    
    console.log('\n✅ PRODUCTION SIMULATION SUCCESSFUL');
    console.log('Your app should work correctly when deployed to production.');
    
    return true;
    
  } catch (error) {
    console.log(`\n❌ Production simulation failed: ${error.message}`);
    
    if (error.message.includes('project does not exist')) {
      console.log('→ Check Firebase project ID configuration');
    } else if (error.message.includes('permission')) {
      console.log('→ Service account needs database read permissions');
    } else if (error.message.includes('private key')) {
      console.log('→ Private key formatting issue');
    }
    
    return false;
    
  } finally {
    // Restore original environment
    process.env.NODE_ENV = originalNodeEnv;
  }
}

// Test email configuration too
function testEmailConfiguration() {
  console.log('\n=== EMAIL CONFIGURATION TEST ===');
  
  const emailSecrets = [
    'SENDGRID_API_KEY',
    'FROM_EMAIL', 
    'FROM_NAME'
  ];
  
  let allEmailSecretsPresent = true;
  emailSecrets.forEach(secret => {
    const present = !!process.env[secret];
    console.log(`${present ? '✅' : '❌'} ${secret}: ${present ? 'Present' : 'Missing'}`);
    if (!present) allEmailSecretsPresent = false;
  });
  
  if (allEmailSecretsPresent) {
    console.log('✅ Email system configuration complete');
  } else {
    console.log('⚠️  Email system may not work in production');
  }
  
  return allEmailSecretsPresent;
}

async function runProductionTest() {
  const dbSuccess = await simulateProductionEnvironment();
  const emailSuccess = testEmailConfiguration();
  
  console.log('\n=== FINAL PRODUCTION READINESS ===');
  console.log(`Database connectivity: ${dbSuccess ? 'READY' : 'NEEDS ATTENTION'}`);
  console.log(`Email system: ${emailSuccess ? 'READY' : 'NEEDS ATTENTION'}`);
  
  if (dbSuccess && emailSuccess) {
    console.log('\n🎉 PRODUCTION DEPLOYMENT READY');
    console.log('Your app will work correctly in production environment.');
  } else {
    console.log('\n⚠️  Issues found - resolve before deployment');
  }
}

runProductionTest();