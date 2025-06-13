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

async function createNewScheduledTest() {
  try {
    console.log('Creating new scheduled test item...');
    
    // Set release date to 2 minutes from now
    const releaseDate = new Date();
    releaseDate.setMinutes(releaseDate.getMinutes() + 2);
    
    const itemId = Date.now();
    const testItem = {
      id: itemId,
      name: 'Mystery Test Item',
      description: 'This is a test scheduled item that should appear as a mystery item with countdown timer.',
      huntId: 1748181298726, // May Mini Mania
      locationId: 'location_1748180337991', // Same location as Tortoise
      qrCode: `QR${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
      status: 'scheduled',
      scheduledReleaseDate: admin.firestore.Timestamp.fromDate(releaseDate),
      isExclusive: false,
      quantityAvailable: null,
      imageUrl: null,
      imagePath: null,
      createdAt: admin.firestore.Timestamp.now()
    };
    
    console.log('Test item data:', {
      ...testItem,
      scheduledReleaseDate: releaseDate.toISOString()
    });
    
    // Add to Firestore
    await db.collection('items').doc(itemId.toString()).set(testItem);
    
    console.log(`✅ Created scheduled test item with ID: ${itemId}`);
    console.log(`Release scheduled for: ${releaseDate.toISOString()}`);
    console.log('This item should appear as a mystery item with countdown timer on the dashboard.');
    
  } catch (error) {
    console.error('❌ Error creating scheduled test item:', error);
  }
}

createNewScheduledTest();