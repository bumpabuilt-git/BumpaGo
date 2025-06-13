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

async function createTestScheduledItem() {
  try {
    // Create an item scheduled for 8:15 PM ET today
    const now = new Date();
    const testDate = new Date(now);
    testDate.setHours(20, 15, 0, 0); // 8:15 PM ET
    
    console.log(`Creating test scheduled item for editing...`);
    console.log(`Scheduled for: ${testDate.toISOString()} (${testDate.toLocaleString('en-US', { timeZone: 'America/New_York' })} ET)`);
    
    const itemId = Date.now();
    const itemData = {
      id: itemId,
      huntId: 1748181298726, // May Mini Mania hunt
      locationId: 'location_1748180337991', // Test location
      name: 'Edit Test Item',
      description: 'This item will be used to test editing scheduled release times.',
      qrCode: `QREDIT${Math.random().toString(36).substr(2, 8).toUpperCase()}`,
      isActive: false,
      createdAt: admin.firestore.Timestamp.now(),
      imageUrl: null,
      imagePath: null,
      isExclusive: false,
      quantityAvailable: null,
      status: 'scheduled',
      scheduledReleaseDate: admin.firestore.Timestamp.fromDate(testDate)
    };
    
    // Add the item to Firestore
    await db.collection('items').add(itemData);
    
    console.log(`✅ Created test item: ${itemData.name} (ID: ${itemId})`);
    console.log(`✅ Scheduled for: ${testDate.toLocaleString('en-US', { timeZone: 'America/New_York' })} ET`);
    console.log(`✅ Now you can test editing this item's scheduled time in the admin panel`);
    
  } catch (error) {
    console.error('Error creating test item:', error);
  }
}

createTestScheduledItem();