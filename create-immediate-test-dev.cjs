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

async function createImmediateTestItem() {
  try {
    console.log('Creating test scheduled item for immediate release...');
    
    // Set release time to 2 minutes from now in Eastern Time
    const now = new Date();
    const easternNow = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
    const releaseTime = new Date(easternNow.getTime() + (2 * 60 * 1000)); // 2 minutes from now in Eastern
    
    // Convert Eastern Time back to UTC for storage
    const easternOffsetMinutes = (easternNow.getTime() - now.getTime()) / (1000 * 60);
    const utcReleaseTime = new Date(releaseTime.getTime() - (easternOffsetMinutes * 60 * 1000));
    
    console.log('Current Eastern Time:', easternNow.toLocaleString("en-US", {timeZone: "America/New_York"}));
    console.log('Scheduled Eastern Release Time:', releaseTime.toLocaleString("en-US", {timeZone: "America/New_York"}));
    console.log('UTC Release Time (stored):', utcReleaseTime.toISOString());
    
    const itemId = Date.now();
    const qrCode = `QRTEST${Math.random().toString(36).substr(2, 8).toUpperCase()}`;
    
    const itemData = {
      id: itemId,
      huntId: 1748181298726, // May Mini Mania hunt
      locationId: 'location_1748180337991', // Test location
      name: 'Immediate Test Item',
      description: 'This test item should become active in 2 minutes Eastern Time.',
      qrCode: qrCode,
      isActive: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      imageUrl: null,
      imagePath: null,
      isExclusive: false,
      quantityAvailable: null,
      status: 'scheduled',
      scheduledReleaseDate: admin.firestore.Timestamp.fromDate(utcReleaseTime)
    };

    // Add to Firestore
    await db.collection('items').doc(itemId.toString()).set(itemData);
    
    console.log(`✅ Created scheduled test item with ID: ${itemId}`);
    console.log(`QR Code: ${qrCode}`);
    console.log(`Will be released at: ${releaseTime.toLocaleString("en-US", {timeZone: "America/New_York"})} ET`);
    console.log('Watch the server logs to see it automatically activate!');
    
  } catch (error) {
    console.error('❌ Error creating test item:', error);
  }
}

createImmediateTestItem();