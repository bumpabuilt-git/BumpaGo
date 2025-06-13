const admin = require('firebase-admin');

// Initialize Firebase Admin SDK for DEVELOPMENT
const serviceAccount = {
  type: "service_account", 
  project_id: process.env.FIREBASE_PROJECT_ID_DEV, // Use DEV project
  private_key_id: "ea1f5b51bd7e6ad45cc5db4abc123d4e5b6f7890",
  private_key: (process.env.FIREBASE_PRIVATE_KEY_DEV || "").replace(/\\n/g, '\n'),
  client_email: process.env.FIREBASE_CLIENT_EMAIL_DEV,
  client_id: "112345678901234567890",
  auth_uri: "https://accounts.google.com/o/oauth2/auth",
  token_uri: "https://oauth2.googleapis.com/token",
  auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
  client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${encodeURIComponent(process.env.FIREBASE_CLIENT_EMAIL_DEV || "")}`
};

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: `https://${serviceAccount.project_id}-default-rtdb.firebaseio.com`
  });
}

const db = admin.firestore();

async function createScheduledTestItemInDev() {
  try {
    console.log('Creating scheduled test item in DEVELOPMENT Firebase project...');
    console.log('Project ID:', serviceAccount.project_id);
    
    // Use a future release date (10 minutes from now)
    const releaseDate = new Date();
    releaseDate.setMinutes(releaseDate.getMinutes() + 10);
    
    const scheduledItemId = '1749838888999'; // Unique ID for dev test
    
    const scheduledItemData = {
      id: parseInt(scheduledItemId),
      name: 'Dev Mystery Item',
      description: 'This is a development test scheduled item that should appear as a mystery item with countdown timer.',
      huntId: 1748181298726, // May Mini Mania hunt
      locationId: 'location_1748180337991', // Use existing location
      qrCode: 'QRDEV88888',
      status: 'scheduled',
      scheduledReleaseDate: admin.firestore.Timestamp.fromDate(releaseDate),
      isExclusive: false,
      quantityAvailable: null,
      imageUrl: null,
      imagePath: null,
      createdAt: admin.firestore.Timestamp.now()
    };
    
    // Create the item in development Firestore
    await db.collection('items').doc(scheduledItemId).set(scheduledItemData);
    
    console.log('✅ Successfully created scheduled test item in development:');
    console.log(`   ID: ${scheduledItemId}`);
    console.log(`   Name: ${scheduledItemData.name}`);
    console.log(`   Status: ${scheduledItemData.status}`);
    console.log(`   Release Date: ${releaseDate.toISOString()}`);
    console.log(`   Hunt ID: ${scheduledItemData.huntId}`);
    
    // Verify item was created
    const verifyDoc = await db.collection('items').doc(scheduledItemId).get();
    if (verifyDoc.exists) {
      console.log('✅ Verification: Item exists in development Firestore');
      
      // Check total count
      const allItems = await db.collection('items').get();
      console.log(`Total items in development now: ${allItems.size}`);
    } else {
      console.log('❌ Verification failed: Item not found');
    }
    
  } catch (error) {
    console.error('❌ Error creating scheduled test item:', error);
  }
}

createScheduledTestItemInDev();