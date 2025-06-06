// Test email environment setup for production deployment
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

async function testEmailEnvironment() {
  console.log('Testing Email System Environment Setup\n');
  
  // Test development environment (current working setup)
  console.log('=== DEVELOPMENT ENVIRONMENT ===');
  try {
    const devApp = initializeApp({
      credential: cert({
        projectId: process.env.VITE_FIREBASE_DEV_PROJECT_ID,
        clientEmail: process.env.FIREBASE_DEV_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_DEV_PRIVATE_KEY?.replace(/\\n/g, '\n')
      }),
      projectId: process.env.VITE_FIREBASE_DEV_PROJECT_ID
    }, 'dev-test');
    
    const devDb = getFirestore(devApp);
    const devTemplates = await devDb.collection('EmailTemplates').get();
    console.log(`✅ Development: ${devTemplates.size} email templates available`);
    
    // List template keys
    const templateKeys = [];
    devTemplates.forEach(doc => {
      templateKeys.push(doc.id);
    });
    console.log(`Templates: ${templateKeys.join(', ')}`);
    
  } catch (error) {
    console.log(`❌ Development test failed: ${error.message}`);
  }
  
  console.log('\n=== PRODUCTION ENVIRONMENT ===');
  
  // Test different private key formatting approaches
  const privateKeyVariations = [
    process.env.FIREBASE_PRIVATE_KEY,
    process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    process.env.FIREBASE_PRIVATE_KEY?.replace(/\\\\n/g, '\n'),
  ];
  
  for (let i = 0; i < privateKeyVariations.length; i++) {
    console.log(`Attempting private key format ${i + 1}...`);
    
    try {
      const prodApp = initializeApp({
        credential: cert({
          projectId: process.env.VITE_FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: privateKeyVariations[i]
        }),
        projectId: process.env.VITE_FIREBASE_PROJECT_ID
      }, `prod-test-${i}`);
      
      const prodDb = getFirestore(prodApp);
      const prodUsers = await prodDb.collection('Users').limit(1).get();
      console.log(`✅ Production format ${i + 1}: Connected - ${prodUsers.size} users found`);
      
      // Check for email templates in production
      const prodTemplates = await prodDb.collection('EmailTemplates').get();
      console.log(`✅ Production templates: ${prodTemplates.size} found`);
      
      if (prodTemplates.size === 0) {
        console.log('⚠️  No email templates in production - migration needed');
      }
      
      break; // Success, exit loop
      
    } catch (error) {
      console.log(`❌ Format ${i + 1} failed: ${error.message.substring(0, 100)}...`);
    }
  }
  
  // Test email configuration
  console.log('\n=== EMAIL CONFIGURATION ===');
  const emailSecrets = ['SENDGRID_API_KEY', 'FROM_EMAIL', 'FROM_NAME'];
  emailSecrets.forEach(secret => {
    const exists = !!process.env[secret];
    console.log(`${exists ? '✅' : '❌'} ${secret}: ${exists ? 'Present' : 'Missing'}`);
  });
}

testEmailEnvironment().catch(console.error);