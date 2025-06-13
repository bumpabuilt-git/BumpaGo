const admin = require('firebase-admin');

// Initialize Firebase Admin if not already done
if (!admin.apps.length) {
  const serviceAccount = {
    type: "service_account",
    project_id: process.env.FIREBASE_PROJECT_ID_DEV,
    private_key_id: "ea1f5b51896bb0c3f5b5fb93c6b1a3a7e9c8cfce",
    private_key: process.env.FIREBASE_PRIVATE_KEY_DEV.replace(/\\n/g, '\n'),
    client_email: process.env.FIREBASE_CLIENT_EMAIL_DEV,
    client_id: "105082628007169675767",
    auth_uri: "https://accounts.google.com/o/oauth2/auth",
    token_uri: "https://oauth2.googleapis.com/token",
    auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
    client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${process.env.FIREBASE_CLIENT_EMAIL_DEV}`
  };

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: process.env.FIREBASE_PROJECT_ID_DEV
  });
}

const db = admin.firestore();

async function createTestItem() {
  try {
    // Create an item that will be scheduled to release 8 seconds from the next minute
    // This should be caught by the 10-second window
    const now = new Date();
    const nextMinute = new Date(now);
    nextMinute.setMinutes(now.getMinutes() + 1, 8, 0); // Next minute + 8 seconds
    
    console.log(`Creating 10-second window test item...`);
    console.log(`Current time: ${now.toISOString()} (${now.toLocaleString('en-US', { timeZone: 'America/New_York' })} ET)`);
    console.log(`Release time: ${nextMinute.toISOString()} (${nextMinute.toLocaleString('en-US', { timeZone: 'America/New_York' })} ET)`);
    console.log(`This should be caught by the processor running at the top of the next minute!`);
    
    const itemId = Date.now();
    const itemData = {
      id: itemId,
      huntId: 1748181298726, // May Mini Mania hunt
      locationId: 'location_1748180337991', // Test location
      name: '10-Second Window Test',
      description: 'Testing the 10-second window logic - should be released on the minute.',
      qrCode: `QR10SEC${Math.random().toString(36).substr(2, 8).toUpperCase()}`,
      isActive: false,
      createdAt: admin.firestore.Timestamp.now(),
      imageUrl: null,
      imagePath: null,
      isExclusive: false,
      quantityAvailable: null,
      status: 'scheduled',
      scheduledReleaseDate: admin.firestore.Timestamp.fromDate(nextMinute)
    };
    
    // Add the item to Firestore
    await db.collection('items').add(itemData);
    
    console.log(`✅ Created test item: ${itemData.name} (ID: ${itemId})`);
    console.log(`✅ Scheduled for: ${nextMinute.toLocaleString('en-US', { timeZone: 'America/New_York' })} ET`);
    console.log(`✅ Should be processed by scheduler at the top of the next minute!`);
    
  } catch (error) {
    console.error('Error creating test item:', error);
  }
}

createTestItem();