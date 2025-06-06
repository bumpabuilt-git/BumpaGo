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

// Initialize Firebase Admin for PRODUCTION (source)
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

// Initialize Firebase Admin for DEVELOPMENT (destination)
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

async function copyCollection(collectionName) {
  try {
    console.log(`\n📦 Copying ${collectionName} collection...`);
    
    // Get all documents from production
    const snapshot = await prodDb.collection(collectionName).get();
    
    if (snapshot.empty) {
      console.log(`⚠️  No documents found in production ${collectionName}`);
      return;
    }
    
    console.log(`📄 Found ${snapshot.size} documents in production ${collectionName}`);
    
    // Copy each document to development
    const batch = devDb.batch();
    let batchCount = 0;
    
    for (const doc of snapshot.docs) {
      const docRef = devDb.collection(collectionName).doc(doc.id);
      batch.set(docRef, doc.data());
      batchCount++;
      
      // Firestore batch limit is 500 operations
      if (batchCount >= 450) {
        await batch.commit();
        console.log(`✅ Committed batch of ${batchCount} documents`);
        batchCount = 0;
      }
    }
    
    // Commit remaining documents
    if (batchCount > 0) {
      await batch.commit();
      console.log(`✅ Committed final batch of ${batchCount} documents`);
    }
    
    console.log(`✅ Successfully copied ${snapshot.size} documents from ${collectionName}`);
    
  } catch (error) {
    console.error(`❌ Error copying ${collectionName}:`, error.message);
  }
}

async function migrateData() {
  try {
    console.log('🚀 Starting data migration from production to development...');
    console.log(`📋 Source: ${process.env.VITE_FIREBASE_PROJECT_ID}`);
    console.log(`📋 Destination: ${process.env.VITE_FIREBASE_DEV_PROJECT_ID}`);
    
    // Collections to copy
    const collections = ['locations', 'items', 'hunts', 'emailTemplates'];
    
    for (const collection of collections) {
      await copyCollection(collection);
    }
    
    console.log('\n🎉 Data migration completed successfully!');
    console.log('\n📊 Migration Summary:');
    
    // Verify copied data
    for (const collection of collections) {
      const devSnapshot = await devDb.collection(collection).get();
      console.log(`   ${collection}: ${devSnapshot.size} documents`);
    }
    
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run the migration
migrateData();