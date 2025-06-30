const admin = require('firebase-admin');

// Initialize Firebase Admin for production
const serviceAccount = {
  type: "service-account",
  project_id: process.env.FIREBASE_PROJECT_ID,
  private_key_id: process.env.FIREBASE_PRIVATE_KEY?.split('\\n').join('\n').replace(/"/g, '').split('-----BEGIN PRIVATE KEY-----')[1]?.split('-----END PRIVATE KEY-----')[0]?.replace(/\s/g, '') || 'ea1f5b51',
  private_key: process.env.FIREBASE_PRIVATE_KEY?.split('\\n').join('\n') || '',
  client_email: process.env.FIREBASE_CLIENT_EMAIL,
  client_id: "113241766766875892615",
  auth_uri: "https://accounts.google.com/o/oauth2/auth",
  token_uri: "https://oauth2.googleapis.com/token",
  auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
  client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${process.env.FIREBASE_CLIENT_EMAIL}`
};

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: process.env.FIREBASE_PROJECT_ID
  });
}

const db = admin.firestore();

async function checkProductionHunt() {
  try {
    console.log('Using PRODUCTION Firebase project:', process.env.FIREBASE_PROJECT_ID);
    
    // Get Scoop & Seek hunt
    const huntsSnapshot = await db.collection('hunts').get();
    const hunts = [];
    
    huntsSnapshot.forEach(doc => {
      const data = doc.data();
      hunts.push({
        id: data.id,
        name: data.name,
        startDate: data.startDate?.toDate?.() || data.startDate,
        endDate: data.endDate?.toDate?.() || data.endDate,
        isActive: data.isActive
      });
    });
    
    const scoopSeek = hunts.find(h => h.name === 'Scoop and Seek');
    if (scoopSeek) {
      console.log('\nScoop & Seek Hunt Data:');
      console.log('ID:', scoopSeek.id);
      console.log('Name:', scoopSeek.name);
      console.log('Start Date:', scoopSeek.startDate);
      console.log('End Date:', scoopSeek.endDate);
      console.log('Is Active:', scoopSeek.isActive);
      
      const now = new Date();
      console.log('\nCurrent Time:', now);
      
      if (scoopSeek.endDate) {
        const endDate = new Date(scoopSeek.endDate);
        console.log('End Date as Date object:', endDate);
        console.log('Is end date > now?:', endDate > now);
        console.log('Time difference (hours):', (endDate.getTime() - now.getTime()) / (1000 * 60 * 60));
      }
      
      // Check logic conditions
      console.log('\nLogic Analysis:');
      console.log('Has startDate?:', !!scoopSeek.startDate);
      console.log('Has endDate?:', !!scoopSeek.endDate);
      console.log('startDate && !endDate?:', !!(scoopSeek.startDate && !scoopSeek.endDate));
      
      if (scoopSeek.startDate && !scoopSeek.endDate) {
        console.log('Would show: "Ongoing Collection" (line 573 logic)');
      } else if (scoopSeek.startDate && scoopSeek.endDate) {
        const startDate = new Date(scoopSeek.startDate);
        const endDate = new Date(scoopSeek.endDate);
        if (endDate > now) {
          const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          console.log(`Would show: "${daysLeft === 1 ? 'Last day to collect!' : daysLeft + ' days left to collect!'}" (line 577+ logic)`);
        } else {
          console.log('Would show: "Ended on [date]" (line 577+ logic)');
        }
      }
    } else {
      console.log('Scoop & Seek hunt not found!');
      console.log('Available hunts:', hunts.map(h => h.name));
    }
    
  } catch (error) {
    console.error('Error checking production hunt:', error);
  }
}

checkProductionHunt();