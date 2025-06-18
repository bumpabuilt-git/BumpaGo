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

async function findSpecificRaffleEntry() {
  try {
    console.log("Searching for specific raffle entry...");
    
    // Look for the specific entry ID mentioned in browser logs
    const specificEntryId = "kji6zsD693QFHnnTnj06";
    
    console.log(`Looking for raffle entry with ID: ${specificEntryId}`);
    const specificDoc = await db.collection('raffleEntries').doc(specificEntryId).get();
    
    if (specificDoc.exists) {
      const data = specificDoc.data();
      console.log("Found specific raffle entry:", data);
      
      // Check if this entry should be deleted (hunt has no grand prize)
      if (data.huntId === 1750130299679) {
        console.log("This entry is for Bumpa Box hunt - checking if hunt has grand prizes...");
        
        const huntDoc = await db.collection('hunts').doc(data.huntId.toString()).get();
        const huntData = huntDoc.data();
        
        console.log("Hunt data:", {
          id: huntData.id,
          name: huntData.name,
          hasGrandPrize: huntData.hasGrandPrize
        });
        
        if (!huntData.hasGrandPrize) {
          console.log("Hunt has no grand prize - DELETING invalid raffle entry");
          await db.collection('raffleEntries').doc(specificEntryId).delete();
          console.log("Successfully deleted invalid raffle entry");
        } else {
          console.log("Hunt has grand prize enabled - entry is valid");
        }
      }
    } else {
      console.log("Specific raffle entry not found");
    }
    
    // Also search for all raffle entries for Bumpa Box hunt
    console.log("\nSearching for all Bumpa Box raffle entries...");
    const bumpaBoxEntries = await db.collection('raffleEntries')
      .where('huntId', '==', 1750130299679)
      .get();
    
    console.log(`Found ${bumpaBoxEntries.size} raffle entries for Bumpa Box hunt`);
    
    bumpaBoxEntries.docs.forEach(doc => {
      const data = doc.data();
      console.log(`Entry ${doc.id}:`, {
        huntId: data.huntId,
        profileId: data.profileId,
        entryType: data.entryType,
        validated: data.validated
      });
    });
    
  } catch (error) {
    console.error("Error during search:", error);
  } finally {
    process.exit(0);
  }
}

findSpecificRaffleEntry();