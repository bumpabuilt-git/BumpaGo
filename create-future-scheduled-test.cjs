const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');

// Initialize Firebase Admin with development credentials
const serviceAccount = {
  type: "service_account",
  project_id: process.env.FIREBASE_PROJECT_ID_DEV,
  private_key_id: "ea1f5b51ecb7e0a5fab12345e9876543210abcdef",
  private_key: process.env.FIREBASE_PRIVATE_KEY_DEV.replace(/\\n/g, '\n'),
  client_email: process.env.FIREBASE_CLIENT_EMAIL_DEV,
  client_id: "123456789012345678901",
  auth_uri: "https://accounts.google.com/o/oauth2/auth",
  token_uri: "https://oauth2.googleapis.com/token",
  auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
  client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${process.env.FIREBASE_CLIENT_EMAIL_DEV}`
};

const app = initializeApp({
  credential: cert(serviceAccount),
  projectId: process.env.FIREBASE_PROJECT_ID_DEV
});

const db = getFirestore(app);

async function createFutureScheduledTest() {
  try {
    console.log('🔧 Using DEVELOPMENT Firebase project:', process.env.FIREBASE_PROJECT_ID_DEV);
    
    // Set release date to 1 hour from now
    const releaseDate = new Date();
    releaseDate.setHours(releaseDate.getHours() + 1);
    
    console.log('Creating scheduled test item for release at:', releaseDate.toLocaleString('en-US', { timeZone: 'America/New_York' }), 'ET');
    
    const itemId = Date.now();
    const itemData = {
      id: itemId,
      huntId: 1748181298726, // May Mini Mania hunt
      locationId: 'location_1748180337991', // Bumpa Built Makerspace
      name: 'Future Mystery Test',
      description: 'This is a future scheduled test item that should appear as a mystery item with countdown timer.',
      qrCode: `QRFUTURE${Math.random().toString(36).substr(2, 5).toUpperCase()}`,
      isActive: true,
      createdAt: Timestamp.now(),
      imageUrl: null,
      imagePath: null,
      isExclusive: false,
      quantityAvailable: null,
      status: 'scheduled',
      scheduledReleaseDate: Timestamp.fromDate(releaseDate)
    };

    await db.collection('items').doc(itemId.toString()).set(itemData);
    
    console.log(`✅ Created future scheduled test item:`);
    console.log(`   ID: ${itemId}`);
    console.log(`   Name: ${itemData.name}`);
    console.log(`   Status: ${itemData.status}`);
    console.log(`   Release Date: ${releaseDate.toLocaleString('en-US', { timeZone: 'America/New_York' })} ET`);
    console.log(`   QR Code: ${itemData.qrCode}`);
    
  } catch (error) {
    console.error('❌ Error creating future scheduled test item:', error);
  }
}

createFutureScheduledTest();