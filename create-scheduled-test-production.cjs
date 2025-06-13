const admin = require('firebase-admin');

// Initialize Firebase Admin SDK for PRODUCTION
const serviceAccount = {
  type: "service_account", 
  project_id: process.env.FIREBASE_PROJECT_ID, // Use PRODUCTION project
  private_key_id: "ea1f5b51bd7e6ad45cc5db4abc123d4e5b6f7890",
  private_key: (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, '\n'),
  client_email: process.env.FIREBASE_CLIENT_EMAIL,
  client_id: "112345678901234567890",
  auth_uri: "https://accounts.google.com/o/oauth2/auth",
  token_uri: "https://oauth2.googleapis.com/token",
  auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
  client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${encodeURIComponent(process.env.FIREBASE_CLIENT_EMAIL || "")}`
};

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: `https://${serviceAccount.project_id}-default-rtdb.firebaseio.com`
  });
}

const db = admin.firestore();

async function createScheduledTestItemInProduction() {
  try {
    console.log('Creating scheduled test item in PRODUCTION Firebase project...');
    console.log('Project ID:', serviceAccount.project_id);
    
    // Use a future release date (15 minutes from now)
    const releaseDate = new Date();
    releaseDate.setMinutes(releaseDate.getMinutes() + 15);
    
    const scheduledItemId = '1749837999888'; // Unique ID for production test
    
    const scheduledItemData = {
      id: parseInt(scheduledItemId),
      name: 'Production Mystery Item',
      description: 'This is a production test scheduled item that should appear as a mystery item with countdown timer.',
      huntId: 1748181298726, // May Mini Mania hunt
      locationId: 'location_1748180337991', // Use existing location
      qrCode: 'QRPROD99999',
      status: 'scheduled',
      scheduledReleaseDate: admin.firestore.Timestamp.fromDate(releaseDate),
      isExclusive: false,
      quantityAvailable: null,
      imageUrl: null,
      imagePath: null,
      createdAt: admin.firestore.Timestamp.now()
    };
    
    // Create the item in production Firestore
    await db.collection('items').doc(scheduledItemId).set(scheduledItemData);
    
    console.log('✅ Successfully created scheduled test item in production:');
    console.log(`   ID: ${scheduledItemId}`);
    console.log(`   Name: ${scheduledItemData.name}`);
    console.log(`   Status: ${scheduledItemData.status}`);
    console.log(`   Release Date: ${releaseDate.toISOString()}`);
    console.log(`   Hunt ID: ${scheduledItemData.huntId}`);
    
    // Verify item was created
    const verifyDoc = await db.collection('items').doc(scheduledItemId).get();
    if (verifyDoc.exists) {
      console.log('✅ Verification: Item exists in production Firestore');
      
      // Check total count
      const allItems = await db.collection('items').get();
      console.log(`Total items in production now: ${allItems.size}`);
    } else {
      console.log('❌ Verification failed: Item not found');
    }
    
  } catch (error) {
    console.error('❌ Error creating scheduled test item:', error);
  }
}

createScheduledTestItemInProduction();