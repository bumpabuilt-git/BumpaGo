import admin from 'firebase-admin';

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
  client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${process.env.FIREBASE_CLIENT_EMAIL}`
};

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function cleanLocationDocuments() {
  try {
    console.log('Starting cleanup of location documents...');
    
    // Get all location documents
    const locationsRef = db.collection('locations');
    const snapshot = await locationsRef.get();
    
    if (snapshot.empty) {
      console.log('No location documents found');
      return;
    }
    
    const batch = db.batch();
    let updateCount = 0;
    
    snapshot.forEach((doc) => {
      const data = doc.data();
      console.log(`Processing location: ${data.name || doc.id}`);
      
      // Check if document has item-related fields to remove
      const hasItemFields = data.itemName || data.itemDescription || data.qrCode;
      
      if (hasItemFields) {
        // Create clean data with only location fields
        const cleanData = {
          name: data.name || '',
          address: data.address || '',
          latitude: data.latitude || '',
          longitude: data.longitude || '',
          isActive: data.isActive !== undefined ? data.isActive : true
        };
        
        // Update the document with clean data
        batch.set(doc.ref, cleanData);
        updateCount++;
        
        console.log(`  - Removing fields: ${Object.keys(data).filter(key => !['name', 'address', 'latitude', 'longitude', 'isActive'].includes(key)).join(', ')}`);
      } else {
        console.log(`  - Already clean, no update needed`);
      }
    });
    
    if (updateCount > 0) {
      await batch.commit();
      console.log(`\nSuccessfully cleaned ${updateCount} location documents`);
    } else {
      console.log('\nNo documents needed cleaning');
    }
    
  } catch (error) {
    console.error('Error cleaning location documents:', error);
  }
}

cleanLocationDocuments().then(() => {
  console.log('Cleanup completed');
  process.exit(0);
}).catch((error) => {
  console.error('Cleanup failed:', error);
  process.exit(1);
});