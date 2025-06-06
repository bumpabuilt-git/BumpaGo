// Diagnose and fix production Firebase connection
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

async function fixProductionFirebase() {
  console.log('🔧 PRODUCTION FIREBASE DIAGNOSTIC\n');
  
  // Check if all production secrets exist
  const requiredSecrets = [
    'VITE_FIREBASE_PROJECT_ID',
    'FIREBASE_CLIENT_EMAIL', 
    'FIREBASE_PRIVATE_KEY',
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_APP_ID'
  ];
  
  console.log('Production secret availability:');
  const missingSecrets = [];
  requiredSecrets.forEach(secret => {
    const exists = !!process.env[secret];
    console.log(`${secret}: ${exists ? 'Present' : 'MISSING'}`);
    if (!exists) missingSecrets.push(secret);
  });
  
  if (missingSecrets.length > 0) {
    console.log(`\n❌ Missing required production secrets: ${missingSecrets.join(', ')}`);
    console.log('Production deployment cannot work without these.');
    return false;
  }
  
  // Test private key format variations
  console.log('\n=== TESTING PRIVATE KEY FORMATS ===');
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  
  const formats = [
    { name: 'Raw key', key: privateKey },
    { name: 'Replace \\n with newlines', key: privateKey.replace(/\\n/g, '\n') },
    { name: 'Remove quotes + replace \\n', key: privateKey.replace(/^"|"$/g, '').replace(/\\n/g, '\n') },
  ];
  
  for (let i = 0; i < formats.length; i++) {
    console.log(`\nTesting format ${i + 1}: ${formats[i].name}`);
    
    try {
      const testApp = initializeApp({
        credential: cert({
          projectId: process.env.VITE_FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: formats[i].key
        }),
        projectId: process.env.VITE_FIREBASE_PROJECT_ID
      }, `test-${i}`);
      
      const db = getFirestore(testApp);
      
      // Try to read a single document
      const testCollection = await db.collection('Users').limit(1).get();
      console.log(`✅ Success - ${testCollection.size} documents accessible`);
      
      // If we get here, this format works
      console.log('\n🎉 WORKING PRIVATE KEY FORMAT FOUND');
      console.log('This format should be used in production.');
      return true;
      
    } catch (error) {
      console.log(`❌ Failed: ${error.message.substring(0, 80)}...`);
      
      if (error.message.includes('project does not exist')) {
        console.log('   → Project ID is incorrect');
      } else if (error.message.includes('private key')) {
        console.log('   → Private key format issue');
      } else if (error.message.includes('DECODER routines')) {
        console.log('   → Private key encoding problem');
      } else if (error.message.includes('PERMISSION_DENIED')) {
        console.log('   → Service account lacks permissions');
      }
    }
  }
  
  console.log('\n❌ No working private key format found');
  console.log('The production Firebase credentials need to be regenerated.');
  return false;
}

fixProductionFirebase();