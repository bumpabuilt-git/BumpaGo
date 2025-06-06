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

// Initialize Firebase Admin for DEVELOPMENT
const devServiceAccount = {
  projectId: process.env.VITE_FIREBASE_DEV_PROJECT_ID,
  clientEmail: process.env.FIREBASE_DEV_CLIENT_EMAIL,
  privateKey: formatPrivateKey(process.env.FIREBASE_DEV_PRIVATE_KEY)
};

const devApp = admin.initializeApp({
  credential: admin.credential.cert(devServiceAccount),
  projectId: process.env.VITE_FIREBASE_DEV_PROJECT_ID
}, 'development');

const devDb = admin.firestore(devApp);

async function testEmailJobIndex() {
  console.log('🔍 TESTING EMAIL JOB INDEX REQUIREMENT');
  console.log('=====================================\n');

  try {
    console.log('📋 Testing composite query that requires index...');
    
    // This query requires the composite index (status + scheduledAt)
    const query = devDb.collection('EmailJobs')
      .where('status', '==', 'scheduled')
      .orderBy('scheduledAt', 'asc')
      .limit(10);
    
    const snapshot = await query.get();
    
    console.log(`✅ Query successful! Found ${snapshot.size} scheduled jobs`);
    console.log('✅ Composite index exists and is working properly');
    
    snapshot.forEach(doc => {
      const data = doc.data();
      console.log(`   - Job ${data.id}: ${data.templateName} (${data.status})`);
    });
    
  } catch (error) {
    console.log('❌ Query failed - index required!');
    console.log('Error:', error.message);
    
    if (error.message.includes('index')) {
      console.log('\n📝 INDEX CREATION REQUIRED');
      console.log('==========================');
      console.log('Collection: EmailJobs');
      console.log('Fields needed:');
      console.log('  - status (Ascending)');
      console.log('  - scheduledAt (Ascending)');
      console.log('\nPlease create this index in the Firebase Console:');
      console.log('1. Go to Firebase Console → bumpago-dev');
      console.log('2. Navigate to Firestore Database → Indexes');
      console.log('3. Click "Create Index"');
      console.log('4. Collection ID: EmailJobs');
      console.log('5. Add fields: status (asc), scheduledAt (asc)');
      
      // Extract the index creation URL if available
      if (error.message.includes('https://')) {
        const urlMatch = error.message.match(/https:\/\/[^\s]+/);
        if (urlMatch) {
          console.log('\nDirect link:');
          console.log(urlMatch[0]);
        }
      }
    }
  }
  
  console.log('\n✅ INDEX TEST COMPLETE');
}

testEmailJobIndex().catch(console.error);