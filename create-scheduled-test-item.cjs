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

async function createScheduledTestItem() {
  try {
    console.log('Creating scheduled test item...');
    
    // Create a scheduled item for 2 minutes from now
    const scheduledDate = new Date();
    scheduledDate.setMinutes(scheduledDate.getMinutes() + 2);
    
    const testItem = {
      id: Date.now(),
      huntId: 1748225726194, // Use existing hunt
      locationId: 'location_1748212717772', // Use existing location
      name: 'Scheduled Test Item',
      description: 'This is a test item that will be released in 2 minutes to test the scheduling system.',
      qrCode: 'QRTEST' + Date.now(),
      imageUrl: null,
      imagePath: null,
      status: 'scheduled',
      isExclusive: true,
      quantityAvailable: 2,
      scheduledReleaseDate: admin.firestore.Timestamp.fromDate(scheduledDate),
      createdAt: admin.firestore.Timestamp.now()
    };
    
    // Add to Firestore
    await db.collection('items').doc(testItem.id.toString()).set(testItem);
    
    console.log('✅ Scheduled test item created successfully!');
    console.log('Item details:', {
      id: testItem.id,
      name: testItem.name,
      status: testItem.status,
      scheduledReleaseDate: scheduledDate.toISOString(),
      isExclusive: testItem.isExclusive,
      quantityAvailable: testItem.quantityAvailable
    });
    console.log('The item will be automatically released in 2 minutes by the scheduler.');
    
  } catch (error) {
    console.error('❌ Error creating scheduled test item:', error);
  }
}

createScheduledTestItem();