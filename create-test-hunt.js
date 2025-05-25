const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Initialize Firebase Admin
const serviceAccount = {
  type: "service_account",
  project_id: process.env.VITE_FIREBASE_PROJECT_ID,
  private_key_id: "dummy",
  private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  client_email: process.env.FIREBASE_CLIENT_EMAIL,
  client_id: "dummy",
  auth_uri: "https://accounts.google.com/o/oauth2/auth",
  token_uri: "https://oauth2.googleapis.com/token",
  auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
  client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${process.env.FIREBASE_CLIENT_EMAIL}`
};

const app = initializeApp({
  credential: cert(serviceAccount),
  projectId: process.env.VITE_FIREBASE_PROJECT_ID
});

const db = getFirestore(app);

async function createTestHunt() {
  try {
    // Create a test hunt
    const huntData = {
      name: "Summer Ice Cream Adventure",
      description: "Discover the best ice cream shops in town and collect unique figurines!",
      isActive: true,
      startDate: new Date('2025-06-01'),
      endDate: new Date('2025-08-31'),
      createdAt: new Date()
    };

    const huntRef = await db.collection('hunts').add(huntData);
    console.log('Test hunt created with ID:', huntRef.id);

    // Get first location for test items
    const locationsSnapshot = await db.collection('locations').limit(1).get();
    if (locationsSnapshot.empty) {
      console.log('No locations found. Please create locations first.');
      return;
    }

    const firstLocation = locationsSnapshot.docs[0];
    const locationData = firstLocation.data();
    
    // Create test items for the hunt
    const items = [
      {
        huntId: huntRef.id,
        locationId: firstLocation.id,
        name: "Vanilla Dream Cone",
        description: "A classic vanilla soft-serve cone with rainbow sprinkles",
        qrCode: "QR_VANILLA_001",
        isActive: true,
        createdAt: new Date()
      },
      {
        huntId: huntRef.id,
        locationId: firstLocation.id,
        name: "Chocolate Chip Cookie Sandwich",
        description: "Creamy ice cream sandwiched between two chocolate chip cookies",
        qrCode: "QR_COOKIE_002",
        isActive: true,
        createdAt: new Date()
      },
      {
        huntId: huntRef.id,
        locationId: firstLocation.id,
        name: "Strawberry Swirl Sundae",
        description: "Fresh strawberry ice cream with whipped cream and cherry on top",
        qrCode: "QR_STRAWBERRY_003",
        isActive: true,
        createdAt: new Date()
      }
    ];

    for (const item of items) {
      const itemRef = await db.collection('items').add(item);
      console.log(`Test item "${item.name}" created with ID:`, itemRef.id);
    }

    console.log('\nTest hunt and items created successfully!');
    console.log(`Hunt: ${huntData.name}`);
    console.log(`Location: ${locationData.name}`);
    console.log(`Items: ${items.length} items created`);

  } catch (error) {
    console.error('Error creating test hunt:', error);
  }
}

createTestHunt();