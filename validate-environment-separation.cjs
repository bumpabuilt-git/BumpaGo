const admin = require('firebase-admin');

// Helper function to format private key
function formatPrivateKey(key) {
  if (!key) return null;
  
  // Replace literal \n with actual newlines
  let formattedKey = key.replace(/\\n/g, '\n');
  
  // Add PEM headers if missing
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

async function validateEnvironmentSeparation() {
  console.log('🔍 ENVIRONMENT SEPARATION VALIDATION');
  console.log('=====================================\n');

  console.log('📋 Environment Configuration:');
  console.log(`   Production Project: ${process.env.VITE_FIREBASE_PROJECT_ID}`);
  console.log(`   Development Project: ${process.env.VITE_FIREBASE_DEV_PROJECT_ID}`);
  console.log();

  // Test 1: Database Connectivity
  console.log('🔗 Test 1: Database Connectivity');
  try {
    const prodLocations = await prodDb.collection('locations').limit(1).get();
    const devLocations = await devDb.collection('locations').limit(1).get();
    
    console.log(`   ✅ Production DB: Connected (${prodLocations.size} sample docs)`);
    console.log(`   ✅ Development DB: Connected (${devLocations.size} sample docs)`);
  } catch (error) {
    console.log(`   ❌ Database connectivity error: ${error.message}`);
    return;
  }

  // Test 2: Data Isolation
  console.log('\n📊 Test 2: Data Counts Comparison');
  const collections = ['locations', 'items', 'hunts', 'users', 'profiles', 'collections'];
  
  for (const collectionName of collections) {
    try {
      const prodSnapshot = await prodDb.collection(collectionName).get();
      const devSnapshot = await devDb.collection(collectionName).get();
      
      console.log(`   ${collectionName}:`);
      console.log(`     Production: ${prodSnapshot.size} documents`);
      console.log(`     Development: ${devSnapshot.size} documents`);
      
      if (collectionName === 'locations' || collectionName === 'items' || collectionName === 'hunts') {
        if (prodSnapshot.size === devSnapshot.size && devSnapshot.size > 0) {
          console.log(`     ✅ Migration successful`);
        } else {
          console.log(`     ⚠️  Count mismatch or missing data`);
        }
      }
    } catch (error) {
      console.log(`     ❌ Error checking ${collectionName}: ${error.message}`);
    }
  }

  // Test 3: Environment-specific Users
  console.log('\n👤 Test 3: User Separation');
  try {
    const prodUsers = await prodDb.collection('users').get();
    const devUsers = await devDb.collection('users').get();
    
    console.log(`   Production users: ${prodUsers.size}`);
    console.log(`   Development users: ${devUsers.size}`);
    
    if (prodUsers.size > 0 && devUsers.size > 0) {
      const prodEmails = prodUsers.docs.map(doc => doc.data().email);
      const devEmails = devUsers.docs.map(doc => doc.data().email);
      
      console.log(`   Production emails: ${prodEmails.join(', ')}`);
      console.log(`   Development emails: ${devEmails.join(', ')}`);
      
      const overlap = prodEmails.filter(email => devEmails.includes(email));
      if (overlap.length > 0) {
        console.log(`   ⚠️  Email overlap found: ${overlap.join(', ')}`);
        console.log(`   ℹ️  This is expected for admin accounts`);
      } else {
        console.log(`   ✅ No email overlap - complete separation`);
      }
    }
  } catch (error) {
    console.log(`   ❌ Error checking users: ${error.message}`);
  }

  // Test 4: Collections Data
  console.log('\n🎯 Test 4: Collection Activity');
  try {
    const prodCollections = await prodDb.collection('collections').get();
    const devCollections = await devDb.collection('collections').get();
    
    console.log(`   Production collections: ${prodCollections.size}`);
    console.log(`   Development collections: ${devCollections.size}`);
    
    if (prodCollections.size > 0) {
      console.log(`   ✅ Production has active collections`);
    }
    
    if (devCollections.size === 0) {
      console.log(`   ✅ Development starts clean (no collections)`);
    } else {
      console.log(`   ℹ️  Development has ${devCollections.size} test collections`);
    }
  } catch (error) {
    console.log(`   ❌ Error checking collections: ${error.message}`);
  }

  // Test 5: Storage Bucket Validation
  console.log('\n📁 Test 5: Storage Configuration');
  try {
    const prodStorage = admin.storage(prodApp);
    const devStorage = admin.storage(devApp);
    
    console.log(`   Production bucket: ${prodStorage.bucket().name}`);
    console.log(`   Development bucket: ${devStorage.bucket().name}`);
    
    if (prodStorage.bucket().name !== devStorage.bucket().name) {
      console.log(`   ✅ Storage buckets are separate`);
    } else {
      console.log(`   ❌ Storage buckets are the same`);
    }
  } catch (error) {
    console.log(`   ⚠️  Storage validation error: ${error.message}`);
  }

  // Test 6: Email Templates
  console.log('\n📧 Test 6: Email Templates');
  try {
    const prodTemplates = await prodDb.collection('emailTemplates').get();
    const devTemplates = await devDb.collection('emailTemplates').get();
    
    console.log(`   Production templates: ${prodTemplates.size}`);
    console.log(`   Development templates: ${devTemplates.size}`);
    
    if (prodTemplates.size === 0 && devTemplates.size === 0) {
      console.log(`   ℹ️  Email templates need to be created in both environments`);
    }
  } catch (error) {
    console.log(`   ❌ Error checking email templates: ${error.message}`);
  }

  console.log('\n✅ VALIDATION COMPLETE');
  console.log('=====================================');
}

// Run validation
validateEnvironmentSeparation().catch(console.error);