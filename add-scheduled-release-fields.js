import admin from 'firebase-admin';

// Initialize Firebase Admin
const serviceAccount = {
  type: "service_account",
  project_id: process.env.FIREBASE_PROJECT_ID,
  private_key_id: process.env.FIREBASE_PRIVATE_KEY?.split('\\n').join('\n'),
  private_key: process.env.FIREBASE_PRIVATE_KEY?.split('\\n').join('\n'),
  client_email: process.env.FIREBASE_CLIENT_EMAIL,
  client_id: "",
  auth_uri: "https://accounts.google.com/o/oauth2/auth",
  token_uri: "https://oauth2.googleapis.com/token",
  auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs"
};

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function addScheduledReleaseFields() {
  try {
    console.log('Starting migration to add scheduled release fields...');
    
    // Get all items
    const itemsRef = db.collection('items');
    const snapshot = await itemsRef.get();
    
    if (snapshot.empty) {
      console.log('No items found');
      return;
    }

    const batch = db.batch();
    let updateCount = 0;

    snapshot.forEach((doc) => {
      const data = doc.data();
      
      // Only update if fields don't already exist
      if (!data.hasOwnProperty('status') || !data.hasOwnProperty('scheduledReleaseDate')) {
        // Convert isActive to status field
        const status = data.isActive === false ? 'inactive' : 'active';
        
        batch.update(doc.ref, {
          status: status,
          scheduledReleaseDate: null // Set to null for existing items
        });
        
        updateCount++;
        console.log(`Prepared update for item: ${data.name} (${doc.id}) - Status: ${status}`);
      }
    });

    if (updateCount > 0) {
      await batch.commit();
      console.log(`✅ Successfully updated ${updateCount} items with scheduled release fields`);
    } else {
      console.log('No items needed updating');
    }

  } catch (error) {
    console.error('❌ Error adding scheduled release fields:', error);
  }
}

// Run the migration
addScheduledReleaseFields().then(() => {
  console.log('Migration completed');
  process.exit(0);
}).catch((error) => {
  console.error('Migration failed:', error);
  process.exit(1);
});