const admin = require('firebase-admin');

// Initialize Firebase Admin (using existing credentials)
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
  });
}

const db = admin.firestore();

async function fixScheduledTestItem() {
  try {
    const itemId = '1749838838053';
    
    // First, let's find this item to see how it's actually stored
    console.log('Searching for the item in Firestore...');
    
    // Try to find by querying the items collection for "New Mystery Test Item"
    const snapshot = await db.collection('items').where('name', '==', 'New Mystery Test Item').get();
    
    if (snapshot.empty) {
      console.log('Item not found by name query, searching all items for mystery test item...');
      
      // Get all items to find the mystery test item
      const allItems = await db.collection('items').get();
      console.log('Searching all items for mystery test item...');
      
      let foundItem = null;
      allItems.docs.forEach(doc => {
        const data = doc.data();
        if (data.name && data.name.toLowerCase().includes('mystery')) {
          console.log(`Found potential item - Document ID: ${doc.id}, Item data:`, {
            id: data.id,
            name: data.name,
            status: data.status,
            scheduledReleaseDate: data.scheduledReleaseDate
          });
          foundItem = { doc, data };
        }
      });
      
      if (!foundItem) {
        console.log('No mystery test item found');
        return;
      }
      
      // Use the found item
      const doc = foundItem.doc;
      const docRef = doc.ref;
      
      console.log(`Found mystery item document with ID: ${doc.id}`);
      
      // Create a date for 6:25 PM today in Eastern Time
      const today = new Date();
      const releaseDate = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 18, 25, 0); // 6:25 PM
      
      console.log(`Updating item with scheduled release date: ${releaseDate.toISOString()}`);
      
      // Update the item in Firestore
      await docRef.update({
        status: 'scheduled',
        scheduledReleaseDate: admin.firestore.Timestamp.fromDate(releaseDate)
      });
      
      console.log('✅ Successfully updated scheduled test item with proper release date');
      
      // Verify the update
      const updatedDoc = await docRef.get();
      if (updatedDoc.exists) {
        const data = updatedDoc.data();
        console.log('Updated item data:', {
          id: data.id,
          name: data.name,
          status: data.status,
          scheduledReleaseDate: data.scheduledReleaseDate?.toDate?.() || data.scheduledReleaseDate
        });
      }
      return;
    }
    
    const doc = snapshot.docs[0];
    const docRef = doc.ref;
    
    console.log(`Found item document with ID: ${doc.id}`);
    
    // Create a date for 6:25 PM today in Eastern Time
    const today = new Date();
    const releaseDate = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 18, 25, 0); // 6:25 PM
    
    console.log(`Updating item with scheduled release date: ${releaseDate.toISOString()}`);
    
    // Update the item in Firestore
    await docRef.update({
      status: 'scheduled',
      scheduledReleaseDate: admin.firestore.Timestamp.fromDate(releaseDate)
    });
    
    console.log('✅ Successfully updated scheduled test item with proper release date');
    
    // Verify the update
    const updatedDoc = await docRef.get();
    if (updatedDoc.exists) {
      const data = updatedDoc.data();
      console.log('Updated item data:', {
        id: data.id,
        name: data.name,
        status: data.status,
        scheduledReleaseDate: data.scheduledReleaseDate?.toDate?.() || data.scheduledReleaseDate
      });
    }
    
  } catch (error) {
    console.error('Error updating scheduled test item:', error);
  }
}

// Run the update
fixScheduledTestItem().then(() => {
  console.log('Update complete');
}).catch(console.error);