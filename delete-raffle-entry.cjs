const admin = require('firebase-admin');

// Use development Firebase credentials
const serviceAccount = {
  "type": "service-account",
  "project_id": process.env.FIREBASE_PROJECT_ID_DEV,
  "private_key_id": "ea1f5b51de12345...",
  "private_key": process.env.FIREBASE_PRIVATE_KEY_DEV?.replace(/\\n/g, '\n'),
  "client_email": process.env.FIREBASE_CLIENT_EMAIL_DEV,
};

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();

async function deleteRaffleEntry() {
  try {
    console.log("Searching for all raffle entries...");
    
    // Get all raffle entries
    const snapshot = await db.collection('raffleEntries').get();
    console.log(`Found ${snapshot.size} total raffle entries`);
    
    // Look for entries with huntId 1750130299679 (Bumpa Box)
    const bumpaBoxEntries = [];
    
    snapshot.docs.forEach(doc => {
      const data = doc.data();
      console.log(`Entry ${doc.id}: huntId=${data.huntId}, profileId=${data.profileId}, type=${data.entryType}`);
      
      if (data.huntId === 1750130299679) {
        bumpaBoxEntries.push({
          id: doc.id,
          data: data
        });
      }
    });
    
    console.log(`Found ${bumpaBoxEntries.length} Bumpa Box raffle entries`);
    
    if (bumpaBoxEntries.length > 0) {
      console.log("Deleting Bumpa Box raffle entries (hunt has no grand prize)...");
      
      for (const entry of bumpaBoxEntries) {
        console.log(`Deleting entry ${entry.id}`);
        await db.collection('raffleEntries').doc(entry.id).delete();
        console.log(`Successfully deleted entry ${entry.id}`);
      }
    } else {
      console.log("No Bumpa Box raffle entries found to delete");
    }
    
  } catch (error) {
    console.error("Error:", error);
  } finally {
    process.exit(0);
  }
}

deleteRaffleEntry();