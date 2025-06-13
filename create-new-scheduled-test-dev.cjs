const admin = require('firebase-admin');

// Initialize Firebase Admin
if (admin.apps.length === 0) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID_DEV,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL_DEV,
      privateKey: process.env.FIREBASE_PRIVATE_KEY_DEV.replace(/\\n/g, '\n')
    })
  });
}

const db = admin.firestore();

async function createScheduledTestItem() {
  try {
    const now = new Date();
    // Set release time to 10 minutes from now (Eastern Time)
    const releaseTime = new Date(now.getTime() + 10 * 60 * 1000);
    
    console.log('Current time (ET):', now.toLocaleString('en-US', {timeZone: 'America/New_York'}));
    console.log('Release time (ET):', releaseTime.toLocaleString('en-US', {timeZone: 'America/New_York'}));
    
    const itemData = {
      id: Date.now(),
      huntId: 1748181298726, // Use existing hunt
      locationId: 'location_1748180337991', // Use existing location
      name: 'Mystery Test Item',
      description: 'This is a test scheduled item that should display as mystery until release.',
      qrCode: `QRMYSTERY${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
      isActive: false,
      createdAt: admin.firestore.Timestamp.now(),
      imageUrl: null,
      imagePath: null,
      isExclusive: false,
      quantityAvailable: null,
      status: 'scheduled',
      scheduledReleaseDate: admin.firestore.Timestamp.fromDate(releaseTime)
    };

    const docRef = await db.collection('items').add(itemData);
    console.log('✅ Created scheduled test item with ID:', docRef.id);
    console.log('Item will be released at:', releaseTime.toLocaleString('en-US', {timeZone: 'America/New_York'}), 'ET');
    
  } catch (error) {
    console.error('❌ Error creating scheduled item:', error);
  }
}

createScheduledTestItem();