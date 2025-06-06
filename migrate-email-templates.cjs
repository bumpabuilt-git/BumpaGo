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

async function migrateEmailTemplates() {
  console.log('📧 MIGRATING EMAIL TEMPLATES');
  console.log('============================\n');
  console.log('📋 Source: bumpa-scavenger-hunt');
  console.log('📋 Destination: bumpago-dev\n');

  try {
    // Check production EmailTemplates collection
    console.log('📋 Checking production EmailTemplates collection...');
    const prodTemplates = await prodDb.collection('EmailTemplates').get();
    
    if (prodTemplates.empty) {
      console.log('⚠️  No EmailTemplates found in production');
      
      // Check if there are templates in a different collection name
      console.log('📋 Checking alternative collection names...');
      const altCollections = ['emailTemplates', 'Email_Templates', 'templates'];
      
      for (const collectionName of altCollections) {
        console.log(`   Checking ${collectionName}...`);
        const altTemplates = await prodDb.collection(collectionName).get();
        if (!altTemplates.empty) {
          console.log(`   ✅ Found ${altTemplates.size} templates in ${collectionName}`);
          // Copy from alternative collection
          await copyTemplates(altTemplates, collectionName);
          return;
        }
      }
      
      console.log('📝 No email templates found in production. This is expected for a new setup.');
      console.log('Email templates will be created as needed through the admin interface.');
      return;
    }

    console.log(`📧 Found ${prodTemplates.size} email templates in production`);
    await copyTemplates(prodTemplates, 'EmailTemplates');
    
  } catch (error) {
    console.error('❌ Error during migration:', error.message);
  }
}

async function copyTemplates(templatesSnapshot, sourceCollection) {
  console.log(`\n📦 Copying templates from ${sourceCollection}...`);
  
  const batch = devDb.batch();
  let count = 0;
  
  templatesSnapshot.forEach(doc => {
    const data = doc.data();
    const devRef = devDb.collection('EmailTemplates').doc(doc.id);
    
    // Log template info
    console.log(`   📄 ${data.templateName || data.name || 'Unnamed'} (${data.templateKey || doc.id})`);
    
    batch.set(devRef, {
      ...data,
      migratedAt: new Date(),
      migratedFrom: sourceCollection
    });
    count++;
  });
  
  if (count > 0) {
    await batch.commit();
    console.log(`✅ Successfully migrated ${count} email templates`);
    
    // Verify migration
    console.log('\n🔍 Verifying migration...');
    const devTemplates = await devDb.collection('EmailTemplates').get();
    console.log(`✅ Development now has ${devTemplates.size} email templates`);
    
    devTemplates.forEach(doc => {
      const data = doc.data();
      console.log(`   - ${data.templateName || data.name || 'Unnamed'} (${data.templateKey || doc.id})`);
    });
  }
}

migrateEmailTemplates().catch(console.error);