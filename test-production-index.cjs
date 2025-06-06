const admin = require('firebase-admin');

// Helper function to format private key
function formatPrivateKey(key) {
  if (!key) return null;
  let formattedKey = key.replace(/\\n/g, '\n');
  if (!formattedKey.startsWith('-----BEGIN PRIVATE KEY-----')) {
    formattedKey = `-----BEGIN PRIVATE KEY-----\n${formattedKey}\n-----END PRIVATE KEY-----`;
  }
  return formattedKey;
}

// Initialize Firebase Admin for PRODUCTION
const prodServiceAccount = {
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  privateKey: formatPrivateKey(process.env.FIREBASE_PRIVATE_KEY)
};

const prodApp = admin.initializeApp({
  credential: admin.credential.cert(prodServiceAccount),
  projectId: process.env.VITE_FIREBASE_PROJECT_ID
}, 'production');

const prodDb = admin.firestore(prodApp);

async function testProductionEmailJobIndex() {
  console.log('🔍 TESTING PRODUCTION EMAIL JOB INDEX');
  console.log('====================================\n');

  try {
    console.log('📋 Testing composite query on production...');
    
    // This query requires the composite index (status + scheduledAt)
    const query = prodDb.collection('EmailJobs')
      .where('status', '==', 'scheduled')
      .orderBy('scheduledAt', 'asc')
      .limit(10);
    
    const snapshot = await query.get();
    
    console.log(`✅ Production query successful! Found ${snapshot.size} scheduled jobs`);
    console.log('✅ Production composite index exists and is working properly');
    
  } catch (error) {
    console.log('❌ Production query failed - index required!');
    console.log('Error:', error.message);
    
    if (error.message.includes('index')) {
      console.log('\n📝 PRODUCTION INDEX CREATION REQUIRED');
      console.log('====================================');
      console.log('Project: bumpa-scavenger-hunt');
      console.log('Collection: EmailJobs');
      console.log('Fields needed:');
      console.log('  - status (Ascending)');
      console.log('  - scheduledAt (Ascending)');
      console.log('\nPlease create this index in the Firebase Console:');
      console.log('1. Go to Firebase Console → bumpa-scavenger-hunt');
      console.log('2. Navigate to Firestore Database → Indexes');
      console.log('3. Click "Create Index"');
      console.log('4. Collection ID: EmailJobs');
      console.log('5. Add fields: status (asc), scheduledAt (asc)');
      
      // Extract the index creation URL if available
      if (error.message.includes('https://')) {
        const urlMatch = error.message.match(/https:\/\/[^\s]+/);
        if (urlMatch) {
          console.log('\nDirect link for production:');
          console.log(urlMatch[0]);
        }
      }
    }
  }
  
  // Also check if EmailJobs collection exists in production
  try {
    console.log('\n📊 Checking EmailJobs collection in production...');
    const allJobs = await prodDb.collection('EmailJobs').limit(5).get();
    console.log(`📧 Found ${allJobs.size} email jobs in production`);
    
    if (allJobs.size > 0) {
      allJobs.forEach(doc => {
        const data = doc.data();
        console.log(`   - Job ${data.id}: ${data.templateName || 'Unknown'} (${data.status})`);
      });
    }
  } catch (error) {
    console.log('⚠️  Error checking EmailJobs collection:', error.message);
  }
  
  console.log('\n✅ PRODUCTION INDEX TEST COMPLETE');
}

testProductionEmailJobIndex().catch(console.error);