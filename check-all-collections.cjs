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

async function checkAllCollections() {
  try {
    console.log("Listing all collections in the database...");
    
    const collections = await db.listCollections();
    console.log("Available collections:");
    
    for (const collection of collections) {
      console.log(`- ${collection.id}`);
      
      // Check if this might be a raffle-related collection
      if (collection.id.toLowerCase().includes('raffle') || collection.id.toLowerCase().includes('entry')) {
        console.log(`  Checking collection: ${collection.id}`);
        const snapshot = await collection.get();
        console.log(`  Documents count: ${snapshot.size}`);
        
        if (snapshot.size > 0) {
          console.log(`  Sample documents:`);
          snapshot.docs.slice(0, 3).forEach(doc => {
            const data = doc.data();
            console.log(`    ${doc.id}: ${JSON.stringify(data, null, 2)}`);
          });
        }
      }
    }
    
    // Also specifically check for any documents with huntId 1750130299679
    console.log("\nSearching for any documents with huntId 1750130299679...");
    
    for (const collection of collections) {
      try {
        const snapshot = await collection.where('huntId', '==', 1750130299679).get();
        if (snapshot.size > 0) {
          console.log(`Found ${snapshot.size} documents in ${collection.id} with huntId 1750130299679:`);
          snapshot.docs.forEach(doc => {
            console.log(`  ${doc.id}: ${JSON.stringify(doc.data(), null, 2)}`);
          });
        }
      } catch (error) {
        // Ignore collections that don't have huntId field
      }
    }
    
  } catch (error) {
    console.error("Error:", error);
  } finally {
    process.exit(0);
  }
}

checkAllCollections();