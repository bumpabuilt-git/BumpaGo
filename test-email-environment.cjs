const admin = require('firebase-admin');

// Helper function to format private key
function formatPrivateKey(key) {
  if (!key) return null;
  let formattedKey = key.replace(/\\n/g, '\n');
  if (!formattedKey.startsWith('-----BEGIN PRIVATE KEY-----')) {
    formattedKey = `-----BEGIN PRIVATE KEY-----\n${formattedKey}\n-----END PRIVATE KEY-----`;
  }
  return formattedKey;
}

// Initialize Firebase Admin for DEVELOPMENT
const devServiceAccount = {
  projectId: process.env.VITE_FIREBASE_DEV_PROJECT_ID,
  clientEmail: process.env.FIREBASE_DEV_CLIENT_EMAIL,
  privateKey: formatPrivateKey(process.env.FIREBASE_DEV_PRIVATE_KEY)
};

const devApp = admin.initializeApp({
  credential: admin.credential.cert(devServiceAccount),
  projectId: process.env.VITE_FIREBASE_DEV_PROJECT_ID
}, 'development');

const devDb = admin.firestore(devApp);

async function testEmailEnvironment() {
  console.log('📧 EMAIL SYSTEM ENVIRONMENT TEST');
  console.log('================================\n');

  // Test 1: Create test email template
  console.log('📝 Creating test email template...');
  const templateData = {
    id: 'test-template',
    name: 'Test Template',
    subject: 'Environment Test Email',
    body: 'This is a test email to validate environment separation. Environment: {{environment}}',
    variables: ['environment'],
    isActive: true,
    createdAt: new Date()
  };

  try {
    await devDb.collection('emailTemplates').doc('test-template').set(templateData);
    console.log('   ✅ Test template created in development database');
  } catch (error) {
    console.log(`   ❌ Error creating template: ${error.message}`);
    return;
  }

  // Test 2: Create test email job
  console.log('\n📤 Creating test email job...');
  const jobData = {
    id: Date.now(),
    templateId: 'test-template',
    recipientEmail: 'test@example.com',
    variables: {
      environment: 'DEVELOPMENT'
    },
    status: 'pending',
    isTestMode: true,
    createdAt: new Date(),
    scheduledFor: new Date(),
    attempts: 0,
    lastAttempt: null,
    errorMessage: null
  };

  try {
    await devDb.collection('emailJobs').doc(jobData.id.toString()).set(jobData);
    console.log('   ✅ Test email job created in development database');
    console.log(`   📊 Job ID: ${jobData.id}`);
    console.log(`   🎯 Test mode: ${jobData.isTestMode}`);
  } catch (error) {
    console.log(`   ❌ Error creating job: ${error.message}`);
    return;
  }

  // Test 3: Verify email templates exist
  console.log('\n📋 Checking email templates...');
  try {
    const templates = await devDb.collection('emailTemplates').get();
    console.log(`   📧 Found ${templates.size} email templates in development`);
    
    templates.forEach(doc => {
      const data = doc.data();
      console.log(`     - ${data.name} (ID: ${data.id})`);
    });
  } catch (error) {
    console.log(`   ❌ Error checking templates: ${error.message}`);
  }

  // Test 4: Verify email jobs exist
  console.log('\n📬 Checking email jobs...');
  try {
    const jobs = await devDb.collection('emailJobs').get();
    console.log(`   📤 Found ${jobs.size} email jobs in development`);
    
    jobs.forEach(doc => {
      const data = doc.data();
      console.log(`     - Job ${data.id}: ${data.status} (Test: ${data.isTestMode})`);
    });
  } catch (error) {
    console.log(`   ❌ Error checking jobs: ${error.message}`);
  }

  console.log('\n✅ EMAIL ENVIRONMENT TEST COMPLETE');
  console.log('==================================');
  console.log('Next steps:');
  console.log('1. Test email sending through admin interface');
  console.log('2. Verify test mode prevents real email delivery');
  console.log('3. Check email job processing in development');
}

testEmailEnvironment().catch(console.error);