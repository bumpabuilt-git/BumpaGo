import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Initialize Firebase Admin
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY || '{}');

initializeApp({
  credential: cert(serviceAccount),
  projectId: 'bumpa-scavenger-hunt'
});

const db = getFirestore();

async function updateLocationContact() {
  try {
    console.log('Updating Mario\'s Pizza location with contact information...');
    
    // Find Mario's Pizza location
    const locationsRef = db.collection('locations');
    const snapshot = await locationsRef.where('name', '==', 'Mario\'s Pizza').get();
    
    if (snapshot.empty) {
      console.log('Mario\'s Pizza location not found');
      return;
    }
    
    // Update the first matching location
    const doc = snapshot.docs[0];
    console.log('Found location:', doc.id);
    
    await doc.ref.update({
      phoneNumber: '(860) 749-2112',
      website: 'https://www.mariospizzasomers.com'
    });
    
    console.log('Successfully updated Mario\'s Pizza with:');
    console.log('  Phone: (860) 749-2112');
    console.log('  Website: https://www.mariospizzasomers.com');
    
  } catch (error) {
    console.error('Error updating location:', error);
  }
}

updateLocationContact();