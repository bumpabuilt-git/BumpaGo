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

async function checkRaffleEntriesCollection() {
  try {
    console.log("Checking raffle_entries collection...");
    
    // Check the correct collection name
    const snapshot = await db.collection('raffle_entries').get();
    console.log(`Found ${snapshot.size} documents in raffle_entries collection`);
    
    if (snapshot.size > 0) {
      console.log("\nAll raffle entries:");
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        console.log(`${doc.id}: huntId=${data.huntId}, profileId=${data.profileId}, type=${data.entryType}, validated=${data.validated}`);
      });
      
      // Look specifically for Bumpa Box entries (huntId 1750130299679)
      const bumpaBoxEntries = snapshot.docs.filter(doc => {
        const data = doc.data();
        return data.huntId === 1750130299679;
      });
      
      console.log(`\nFound ${bumpaBoxEntries.length} Bumpa Box raffle entries:`);
      if (bumpaBoxEntries.length > 0) {
        console.log("Deleting invalid Bumpa Box raffle entries...");
        
        const batch = db.batch();
        bumpaBoxEntries.forEach(doc => {
          console.log(`Marking for deletion: ${doc.id}`);
          batch.delete(doc.ref);
        });
        
        await batch.commit();
        console.log("Successfully deleted all Bumpa Box raffle entries");
      }
    }
    
  } catch (error) {
    console.error("Error:", error);
  } finally {
    process.exit(0);
  }
}

checkRaffleEntriesCollection();