// Test production database connectivity and email system
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

async function testProductionEnvironment() {
  console.log('🚀 Testing Production Environment Connectivity\n');
  
  // Check production secrets
  const requiredSecrets = [
    'VITE_FIREBASE_PROJECT_ID',
    'FIREBASE_CLIENT_EMAIL', 
    'FIREBASE_PRIVATE_KEY',
    'SENDGRID_API_KEY'
  ];
  
  const missingSecrets = [];
  requiredSecrets.forEach(secret => {
    if (!process.env[secret]) {
      missingSecrets.push(secret);
    }
  });
  
  if (missingSecrets.length > 0) {
    console.log('❌ Missing Production Secrets:');
    missingSecrets.forEach(secret => console.log(`   - ${secret}`));
    console.log('\n⚠️  Cannot test production without these secrets');
    return false;
  }
  
  console.log('✅ All production secrets present\n');
  
  try {
    // Initialize production Firebase
    const app = initializeApp({
      credential: cert({
        projectId: process.env.VITE_FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
      }),
      projectId: process.env.VITE_FIREBASE_PROJECT_ID
    }, 'production-test');
    
    const db = getFirestore(app);
    console.log('✅ Production Firebase initialized successfully');
    
    // Test database read access
    const usersSnapshot = await db.collection('Users').limit(1).get();
    console.log(`✅ Production database accessible - ${usersSnapshot.size} users found`);
    
    // Check for email templates
    const templatesSnapshot = await db.collection('EmailTemplates').get();
    console.log(`✅ Email templates collection - ${templatesSnapshot.size} templates found`);
    
    if (templatesSnapshot.size === 0) {
      console.log('⚠️  No email templates found in production - may need migration');
    }
    
    // Check for existing email jobs
    const jobsSnapshot = await db.collection('EmailJobs').limit(5).get();
    console.log(`✅ Email jobs collection accessible - ${jobsSnapshot.size} jobs found`);
    
    return true;
    
  } catch (error) {
    console.log('❌ Production connectivity test failed:');
    console.log(`   Error: ${error.message}`);
    return false;
  }
}

// Set NODE_ENV to production to simulate deployment
process.env.NODE_ENV = 'production';
testProductionEnvironment();