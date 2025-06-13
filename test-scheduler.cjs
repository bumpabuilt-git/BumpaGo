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

async function testScheduledItemProcessor() {
  try {
    const now = new Date();
    console.log(`[${now.toLocaleString('en-US', { timeZone: 'America/New_York' })} ET] Testing scheduled item processor...`);
    
    // Get all items
    const itemsRef = db.collection('items');
    const snapshot = await itemsRef.get();
    
    if (snapshot.empty) {
      console.log('No items found');
      return;
    }

    const items = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      items.push({
        id: data.id,
        name: data.name,
        status: data.status,
        scheduledReleaseDate: data.scheduledReleaseDate
      });
    });

    console.log(`Found ${items.length} total items`);
    
    // Filter scheduled items
    const scheduledItems = items.filter(item => {
      if (item.status !== 'scheduled' || !item.scheduledReleaseDate) {
        return false;
      }
      
      // Handle Firebase Timestamp objects
      let releaseDate;
      if (item.scheduledReleaseDate._seconds) {
        // Firebase Timestamp object
        releaseDate = new Date(item.scheduledReleaseDate._seconds * 1000);
      } else {
        // Regular Date object or ISO string
        releaseDate = new Date(item.scheduledReleaseDate);
      }
      
      const shouldRelease = releaseDate <= now;
      console.log(`Item "${item.name}": Release time ${releaseDate.toISOString()} (${releaseDate.toLocaleString('en-US', { timeZone: 'America/New_York' })} ET), Current: ${now.toISOString()}, Should release: ${shouldRelease}`);
      
      return shouldRelease;
    });

    console.log(`Found ${scheduledItems.length} scheduled items ready for release`);

    if (scheduledItems.length === 0) {
      console.log('No scheduled items ready for release');
      return;
    }

    // Process releases
    const batch = db.batch();
    
    // First, let's find the correct document IDs
    const itemDocUpdates = [];
    
    for (const item of scheduledItems) {
      try {
        // Find the document with matching ID field
        const querySnapshot = await db.collection('items').where('id', '==', item.id).get();
        
        if (querySnapshot.empty) {
          console.error(`❌ No document found for item ${item.name} (ID: ${item.id})`);
          continue;
        }
        
        querySnapshot.forEach(doc => {
          itemDocUpdates.push({
            docId: doc.id,
            itemId: item.id,
            itemName: item.name
          });
        });
        
        console.log(`✅ Prepared to release scheduled item: ${item.name} (ID: ${item.id})`);
      } catch (error) {
        console.error(`❌ Failed to prepare release for item ${item.name} (ID: ${item.id}):`, error);
      }
    }
    
    // Now update the documents using the correct document IDs
    for (const update of itemDocUpdates) {
      try {
        const itemRef = db.collection('items').doc(update.docId);
        batch.update(itemRef, { 
          status: 'active',
          scheduledReleaseDate: null,
          isActive: true
        });
      } catch (error) {
        console.error(`❌ Failed to prepare batch update for item ${update.itemName}:`, error);
      }
    }
    
    // Commit the batch update
    await batch.commit();
    console.log(`✅ Successfully released ${scheduledItems.length} scheduled items!`);
    
  } catch (error) {
    console.error('Error testing scheduled item processor:', error);
  }
}

testScheduledItemProcessor();