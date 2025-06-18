const admin = require('firebase-admin');

// Use development Firebase credentials
const serviceAccount = {
  "type": "service-account",
  "project_id": process.env.FIREBASE_PROJECT_ID_DEV,
  "private_key_id": "ea1f5b51de12345...", // truncated for security
  "private_key": process.env.FIREBASE_PRIVATE_KEY_DEV?.replace(/\\n/g, '\n'),
  "client_email": process.env.FIREBASE_CLIENT_EMAIL_DEV,
};

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();

async function cleanupInvalidRaffleEntries() {
  try {
    console.log("Starting cleanup of invalid raffle entries...");
    
    // Get all hunts
    const huntsSnapshot = await db.collection('hunts').get();
    const huntsWithoutGrandPrize = [];
    
    huntsSnapshot.docs.forEach(doc => {
      const huntData = doc.data();
      if (!huntData.hasGrandPrize) {
        huntsWithoutGrandPrize.push({
          id: huntData.id,
          name: huntData.name,
          hasGrandPrize: huntData.hasGrandPrize
        });
      }
    });
    
    console.log("Hunts without grand prizes:", huntsWithoutGrandPrize);
    
    // Get all raffle entries for hunts that don't have grand prizes
    const batch = db.batch();
    let totalDeleted = 0;
    
    for (const hunt of huntsWithoutGrandPrize) {
      console.log(`Checking raffle entries for hunt: ${hunt.name} (ID: ${hunt.id})`);
      
      const raffleEntriesSnapshot = await db.collection('raffleEntries')
        .where('huntId', '==', hunt.id)
        .get();
      
      console.log(`Found ${raffleEntriesSnapshot.size} raffle entries for hunt ${hunt.name}`);
      
      raffleEntriesSnapshot.docs.forEach(doc => {
        const entryData = doc.data();
        console.log(`Deleting raffle entry: ${doc.id} (Type: ${entryData.entryType}, Profile: ${entryData.profileId})`);
        batch.delete(doc.ref);
        totalDeleted++;
      });
    }
    
    if (totalDeleted > 0) {
      await batch.commit();
      console.log(`Successfully deleted ${totalDeleted} invalid raffle entries`);
    } else {
      console.log("No invalid raffle entries found to delete");
    }
    
  } catch (error) {
    console.error("Error during cleanup:", error);
  } finally {
    process.exit(0);
  }
}

cleanupInvalidRaffleEntries();