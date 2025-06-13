const admin = require('firebase-admin');

// Initialize Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      type: "service_account",
      project_id: process.env.FIREBASE_PROJECT_ID_DEV,
      private_key_id: "ea1f5b51b84f4b4599c6b775cc9b4a49c42b8b8b",
      private_key: process.env.FIREBASE_PRIVATE_KEY_DEV?.replace(/\\n/g, '\n'),
      client_email: process.env.FIREBASE_CLIENT_EMAIL_DEV,
      client_id: "108462307936073633229",
      auth_uri: "https://accounts.google.com/o/oauth2/auth",
      token_uri: "https://oauth2.googleapis.com/token",
      auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
      client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${encodeURIComponent(process.env.FIREBASE_CLIENT_EMAIL_DEV)}`
    })
  });
}

const db = admin.firestore();

async function createNewScheduledTestItem() {
  try {
    console.log('Creating new scheduled test item...');
    
    // Calculate a release time 5 minutes from now
    const releaseTime = new Date();
    releaseTime.setMinutes(releaseTime.getMinutes() + 5);
    
    const itemId = Date.now() + Math.floor(Math.random() * 1000);
    
    const itemData = {
      id: itemId,
      huntId: 1748181298726, // May Mini Mania hunt
      locationId: 'location_1748180337991', // Bumpa Built location
      name: 'New Mystery Test Item',
      description: 'This is a new scheduled test item for verifying mystery display functionality with countdown timer.',
      qrCode: `QRNEW${Math.floor(Math.random() * 100000)}`,
      isActive: true,
      createdAt: admin.firestore.Timestamp.now(),
      imageUrl: null,
      imagePath: null,
      isExclusive: false,
      quantityAvailable: null,
      status: 'scheduled',
      scheduledReleaseDate: admin.firestore.Timestamp.fromDate(releaseTime)
    };
    
    // Add to items collection
    await db.collection('items').doc(itemId.toString()).set(itemData);
    
    console.log('✅ Successfully created new scheduled test item:');
    console.log(`   - ID: ${itemId}`);
    console.log(`   - Name: ${itemData.name}`);
    console.log(`   - Release Date: ${releaseTime.toISOString()}`);
    console.log(`   - Status: ${itemData.status}`);
    console.log(`   - Hunt: May Mini Mania`);
    console.log(`   - Location: Bumpa Built`);
    
  } catch (error) {
    console.error('❌ Error creating scheduled test item:', error);
  }
}

createNewScheduledTestItem();