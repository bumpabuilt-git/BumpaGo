// Test specific production Firebase formats
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

async function testProductionFormats() {
  console.log('🔍 Testing Production Firebase Formats\n');
  
  const rawKey = process.env.FIREBASE_PRIVATE_KEY;
  
  if (!rawKey) {
    console.log('❌ No FIREBASE_PRIVATE_KEY found');
    return;
  }
  
  // Test the exact format that worked in the diagnostic
  const workingFormat = rawKey.replace(/\\n/g, '\n');
  
  console.log('Testing working format from diagnostic...');
  
  try {
    const prodApp = initializeApp({
      credential: cert({
        projectId: process.env.VITE_FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: workingFormat
      }),
      projectId: process.env.VITE_FIREBASE_PROJECT_ID
    }, 'production-connectivity-test');
    
    console.log('✅ Firebase app initialized successfully');
    
    const prodDb = getFirestore(prodApp);
    console.log('✅ Firestore instance created');
    
    // Test database read
    const usersSnapshot = await prodDb.collection('Users').limit(3).get();
    console.log(`✅ Production database accessible - ${usersSnapshot.size} users found`);
    
    // Check for email templates
    const templatesSnapshot = await prodDb.collection('EmailTemplates').get();
    console.log(`✅ Email templates collection - ${templatesSnapshot.size} templates found`);
    
    if (templatesSnapshot.size === 0) {
      console.log('⚠️  Production has no email templates - need migration from development');
    } else {
      const templateIds = [];
      templatesSnapshot.forEach(doc => templateIds.push(doc.id));
      console.log(`Templates: ${templateIds.join(', ')}`);
    }
    
    // Check for email jobs collection
    const jobsSnapshot = await prodDb.collection('EmailJobs').limit(1).get();
    console.log(`✅ Email jobs collection accessible - ${jobsSnapshot.size} jobs found`);
    
    console.log('\n✅ PRODUCTION ENVIRONMENT READY FOR DEPLOYMENT');
    return true;
    
  } catch (error) {
    console.log(`❌ Production test failed: ${error.message}`);
    
    if (error.message.includes('project does not exist')) {
      console.log('   → Check that VITE_FIREBASE_PROJECT_ID is correct');
    } else if (error.message.includes('Getting metadata from plugin failed')) {
      console.log('   → Authentication issue with private key or client email');
    } else if (error.message.includes('PERMISSION_DENIED')) {
      console.log('   → Service account lacks necessary permissions');
    }
    
    return false;
  }
}

testProductionFormats();