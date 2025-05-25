import admin from 'firebase-admin';

// Initialize Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId: 'bumpa-scavenger-hunt'
  });
}

const db = admin.firestore();

async function fixExclusiveItem() {
  try {
    console.log("Updating Golden Beardie item to be exclusive...");
    
    // Update the Golden Beardie item
    const itemRef = db.collection('items').doc('1748212776845');
    await itemRef.update({
      isExclusive: true,
      quantityAvailable: 10
    });
    
    console.log("Successfully updated Golden Beardie to be exclusive!");
    
    // Verify the update
    const doc = await itemRef.get();
    const data = doc.data();
    console.log("Updated item data:", JSON.stringify(data, null, 2));
    
  } catch (error) {
    console.error("Error updating item:", error);
  }
  
  process.exit(0);
}

fixExclusiveItem();