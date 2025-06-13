const admin = require('firebase-admin');

// Initialize Firebase Admin SDK
const serviceAccount = {
  type: "service_account",
  project_id: process.env.FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID_DEV,
  private_key_id: "ea1f5b51bd7e6ad45cc5db4abc123d4e5b6f7890",
  private_key: (process.env.FIREBASE_PRIVATE_KEY || process.env.FIREBASE_PRIVATE_KEY_DEV || "").replace(/\\n/g, '\n'),
  client_email: process.env.FIREBASE_CLIENT_EMAIL || process.env.FIREBASE_CLIENT_EMAIL_DEV,
  client_id: "112345678901234567890",
  auth_uri: "https://accounts.google.com/o/oauth2/auth",
  token_uri: "https://oauth2.googleapis.com/token",
  auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
  client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${encodeURIComponent(process.env.FIREBASE_CLIENT_EMAIL || process.env.FIREBASE_CLIENT_EMAIL_DEV || "")}`
};

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: `https://${serviceAccount.project_id}-default-rtdb.firebaseio.com`
  });
}

const db = admin.firestore();

async function migrateItemsToStatus() {
  try {
    console.log('Starting migration of items from isActive to status field...');
    
    // Get all items
    const itemsSnapshot = await db.collection('items').get();
    
    if (itemsSnapshot.empty) {
      console.log('No items found to migrate.');
      return;
    }
    
    const batch = db.batch();
    let updateCount = 0;
    
    itemsSnapshot.forEach(doc => {
      const data = doc.data();
      
      // Only update items that don't have a status field
      if (!data.status) {
        console.log(`Migrating item: ${data.name} (ID: ${data.id})`);
        console.log(`  Old isActive: ${data.isActive}`);
        
        // Convert isActive to status
        const status = data.isActive !== false ? "active" : "inactive";
        console.log(`  New status: ${status}`);
        
        batch.update(doc.ref, { status: status });
        updateCount++;
      } else {
        console.log(`Item ${data.name} already has status field: ${data.status}`);
      }
    });
    
    if (updateCount > 0) {
      await batch.commit();
      console.log(`✅ Migration completed! Updated ${updateCount} items.`);
    } else {
      console.log('✅ No items needed migration.');
    }
    
  } catch (error) {
    console.error('❌ Error during migration:', error);
  }
}

migrateItemsToStatus();