import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Initialize Firebase Admin
const serviceAccount = {
  type: "service_account",
  project_id: process.env.VITE_FIREBASE_PROJECT_ID,
  private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
  private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  client_email: process.env.FIREBASE_CLIENT_EMAIL,
  client_id: process.env.FIREBASE_CLIENT_ID,
  auth_uri: "https://accounts.google.com/o/oauth2/auth",
  token_uri: "https://oauth2.googleapis.com/token",
  auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
  client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${encodeURIComponent(process.env.FIREBASE_CLIENT_EMAIL)}`
};

const app = initializeApp({
  credential: cert(serviceAccount)
});

const db = getFirestore(app);

async function fixItemLocations() {
  try {
    console.log('Fetching all locations...');
    const locationsSnapshot = await db.collection('locations').get();
    const locations = [];
    locationsSnapshot.forEach(doc => {
      locations.push({ id: doc.data().id, name: doc.data().name });
    });
    console.log(`Found ${locations.length} locations:`, locations);

    console.log('\nFetching all items...');
    const itemsSnapshot = await db.collection('items').get();
    const items = [];
    itemsSnapshot.forEach(doc => {
      items.push({ docId: doc.id, ...doc.data() });
    });
    console.log(`Found ${items.length} items`);

    // Assign each item to a location in round-robin fashion
    console.log('\nUpdating item locations...');
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const assignedLocation = locations[i % locations.length];
      
      console.log(`Updating item "${item.name}" -> location "${assignedLocation.name}" (ID: ${assignedLocation.id})`);
      
      await db.collection('items').doc(item.docId).update({
        locationId: assignedLocation.id
      });
    }

    console.log('\n✅ Successfully updated all item locations!');
  } catch (error) {
    console.error('❌ Error fixing item locations:', error);
  }
}

fixItemLocations();