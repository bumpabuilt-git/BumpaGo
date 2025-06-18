const admin = require('firebase-admin');

console.log("Checking environment variables...");
console.log("FIREBASE_PROJECT_ID_DEV:", process.env.FIREBASE_PROJECT_ID_DEV);
console.log("FIREBASE_PROJECT_ID (production):", process.env.FIREBASE_PROJECT_ID);
console.log("FIREBASE_CLIENT_EMAIL_DEV:", process.env.FIREBASE_CLIENT_EMAIL_DEV);
console.log("FIREBASE_CLIENT_EMAIL (production):", process.env.FIREBASE_CLIENT_EMAIL);

// Use development Firebase credentials
const serviceAccount = {
  "type": "service-account",
  "project_id": process.env.FIREBASE_PROJECT_ID_DEV,
  "private_key_id": "ea1f5b51de12345...",
  "private_key": process.env.FIREBASE_PRIVATE_KEY_DEV?.replace(/\\n/g, '\n'),
  "client_email": process.env.FIREBASE_CLIENT_EMAIL_DEV,
};

console.log("\nService account being used:");
console.log("Project ID:", serviceAccount.project_id);
console.log("Client Email:", serviceAccount.client_email);

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();

async function verifyDatabaseConnection() {
  try {
    console.log("\nTesting database connection...");
    
    // Try to read a test document to verify which database we're connected to
    const testDoc = await db.collection('_test').doc('connection-test').get();
    console.log("Connection test document exists:", testDoc.exists);
    
    // Get project info from the database
    console.log("\nDatabase project info:");
    console.log("App name:", admin.app().name);
    console.log("Options:", JSON.stringify(admin.app().options, null, 2));
    
    // List a few collections to see what's available
    console.log("\nAvailable collections:");
    const collections = await db.listCollections();
    collections.forEach(collection => {
      console.log(`- ${collection.id}`);
    });
    
    // Check if we can find a document that would help identify the environment
    console.log("\nChecking for environment-specific data...");
    const huntsSnapshot = await db.collection('hunts').limit(1).get();
    if (!huntsSnapshot.empty) {
      const huntDoc = huntsSnapshot.docs[0];
      const huntData = huntDoc.data();
      console.log("Sample hunt:", {
        id: huntData.id,
        name: huntData.name,
        created: huntData.createdAt
      });
    }
    
  } catch (error) {
    console.error("Error:", error);
  } finally {
    process.exit(0);
  }
}

verifyDatabaseConnection();