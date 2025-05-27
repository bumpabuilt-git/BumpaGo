const admin = require('firebase-admin');

// Initialize Firebase Admin if not already done
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId: 'bumpa-scavenger-hunt'
  });
}

const db = admin.firestore();

async function forceEmailValidationUpdate() {
  try {
    // Find Adam's user document
    const userQuery = await db.collection('users')
      .where('firebaseUid', '==', 'dOQtde91Z7SStyMGZSfnb8ndWyI3')
      .limit(1)
      .get();
    
    if (userQuery.empty) {
      console.log('User not found');
      return;
    }
    
    const userDoc = userQuery.docs[0];
    const userData = userDoc.data();
    
    console.log('Current user data:', userData);
    console.log('Current emailValidated:', userData.emailValidated);
    
    // Force update the email validation fields
    await userDoc.ref.update({
      emailValidated: false,
      emailValidationCode: null,
      emailValidationExpiry: null
    });
    
    console.log('Successfully updated user email validation fields');
    
    // Verify the update
    const updatedDoc = await userDoc.ref.get();
    const updatedData = updatedDoc.data();
    console.log('Updated emailValidated:', updatedData.emailValidated);
    
  } catch (error) {
    console.error('Error updating user:', error);
  }
}

forceEmailValidationUpdate();