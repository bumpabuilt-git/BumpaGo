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

async function checkScheduledItem() {
  try {
    console.log('Checking for scheduled items in Firestore...');
    
    // First, check total count
    const allItemsSnapshot = await db.collection('items').get();
    console.log(`Total items in Firestore: ${allItemsSnapshot.size}`);
    
    // Check for specific scheduled test item
    const scheduledItemId = '1749837141234';
    console.log(`Looking for scheduled item with ID: ${scheduledItemId}`);
    
    const specificDoc = await db.collection('items').doc(scheduledItemId).get();
    if (specificDoc.exists) {
      console.log('✅ Found scheduled test item:', specificDoc.data());
    } else {
      console.log('❌ Scheduled test item not found by ID');
    }
    
    // Check for items with status = scheduled
    const scheduledSnapshot = await db.collection('items').where('status', '==', 'scheduled').get();
    console.log(`Items with status 'scheduled': ${scheduledSnapshot.size}`);
    
    if (!scheduledSnapshot.empty) {
      scheduledSnapshot.forEach(doc => {
        const data = doc.data();
        console.log(`Scheduled item found: ${data.name} (ID: ${data.id})`);
        console.log(`  Status: ${data.status}`);
        console.log(`  Release Date: ${data.scheduledReleaseDate?.toDate?.() || data.scheduledReleaseDate}`);
        console.log(`  Hunt ID: ${data.huntId}`);
      });
    }
    
    // Check for items containing "Mystery" in name
    const mysterySnapshot = await db.collection('items').where('name', '>=', 'Mystery').where('name', '<', 'Mysterz').get();
    console.log(`Items with 'Mystery' in name: ${mysterySnapshot.size}`);
    
    if (!mysterySnapshot.empty) {
      mysterySnapshot.forEach(doc => {
        const data = doc.data();
        console.log(`Mystery item: ${data.name} (ID: ${data.id}, Status: ${data.status})`);
      });
    }
    
  } catch (error) {
    console.error('❌ Error checking scheduled items:', error);
  }
}

checkScheduledItem();