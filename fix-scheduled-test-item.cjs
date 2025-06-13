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
    
    // Create a date for 6:25 PM today in Eastern Time
    const today = new Date();
    const releaseDate = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 18, 25, 0); // 6:25 PM
    
    // Convert to Eastern Time (UTC-5 or UTC-4 depending on DST)
    const easternOffset = -5; // EST offset
    const easternReleaseDate = new Date(releaseDate.getTime() + (easternOffset * 60 * 60 * 1000));
    
    console.log(`Updating item ${itemId} with scheduled release date: ${easternReleaseDate.toISOString()}`);
    
    // Update the item in Firestore
    await db.collection('items').doc(itemId).update({
      status: 'scheduled',
      scheduledReleaseDate: admin.firestore.Timestamp.fromDate(easternReleaseDate)
    });
    
    console.log('✅ Successfully updated scheduled test item with proper release date');
    
    // Verify the update
    const doc = await db.collection('items').doc(itemId).get();
    if (doc.exists) {
      const data = doc.data();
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