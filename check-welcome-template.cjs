const admin = require('firebase-admin');

// Initialize Firebase Admin
if (!admin.apps.length) {
  const serviceAccount = {
    type: "service_account",
    project_id: process.env.FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID_DEV,
    private_key_id: "ea1f5b51a4aa2cf35c3e6ea59bf5a7e93c1b0e7b",
    private_key: (process.env.FIREBASE_PRIVATE_KEY || process.env.FIREBASE_PRIVATE_KEY_DEV)?.replace(/\\n/g, '\n'),
    client_email: process.env.FIREBASE_CLIENT_EMAIL || process.env.FIREBASE_CLIENT_EMAIL_DEV,
    client_id: "103537070648663777085",
    auth_uri: "https://accounts.google.com/o/oauth2/auth",
    token_uri: "https://oauth2.googleapis.com/token",
    auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
    client_x509_cert_url: `https://www.googleapis.com/robot/v1/metadata/x509/${encodeURIComponent(process.env.FIREBASE_CLIENT_EMAIL || process.env.FIREBASE_CLIENT_EMAIL_DEV)}`
  };

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

const db = admin.firestore();

async function checkWelcomeTemplate() {
  try {
    console.log('Checking welcome email template...');
    
    const templateDoc = await db.collection('emailTemplates').doc('welcome').get();
    
    if (templateDoc.exists) {
      const templateData = templateDoc.data();
      console.log('Welcome template found:');
      console.log('Title:', templateData.title);
      console.log('Content preview (first 500 chars):');
      console.log(templateData.content.substring(0, 500));
      console.log('...');
      
      // Check if it contains the old hardcoded URL
      if (templateData.content.includes('bumpago.com/preferences?redirect=preferences')) {
        console.log('\n❌ FOUND OLD HARDCODED URL in template!');
        console.log('Template needs to be updated to use {{unsubscribeUrl}} and {{preferenceUrl}} placeholders');
        
        // Show where the old URL appears
        const lines = templateData.content.split('\n');
        lines.forEach((line, index) => {
          if (line.includes('bumpago.com/preferences?redirect=preferences')) {
            console.log(`Line ${index + 1}: ${line.trim()}`);
          }
        });
      } else {
        console.log('\n✅ Template appears to use proper placeholder URLs');
      }
    } else {
      console.log('Welcome template not found in database');
    }
  } catch (error) {
    console.error('Error checking template:', error);
  }
}

checkWelcomeTemplate();