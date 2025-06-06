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
    templateName: 'Environment Test Template',
    templateKey: 'environment-test',
    emailTitle: 'Environment Separation Test',
    emailPreheader: 'Testing development environment',
    emailContent: 'This is a test email to validate environment separation. Environment: {{environment}}. This email was sent from the development environment.',
    lastUpdated: new Date().toISOString()
  };

  try {
    await devDb.collection('EmailTemplates').doc('environment-test').set(templateData);
    console.log('   ✅ Test template created in development database');
  } catch (error) {
    console.log(`   ❌ Error creating template: ${error.message}`);
    return;
  }

  // Test 2: Create test email job
  console.log('\n📤 Creating test email job...');
  const jobId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  const jobData = {
    id: jobId,
    templateKey: 'environment-test',
    templateName: 'Environment Test Template',
    status: 'scheduled',
    scheduledAt: new Date(),
    totalUsers: 0,
    sentCount: 0,
    failedCount: 0,
    failedEmails: [],
    testMode: true,
    createdAt: new Date()
  };

  try {
    await devDb.collection('EmailJobs').doc(jobId).set(jobData);
    console.log('   ✅ Test email job created in development database');
    console.log(`   📊 Job ID: ${jobId}`);
    console.log(`   🎯 Test mode: ${jobData.testMode}`);
  } catch (error) {
    console.log(`   ❌ Error creating job: ${error.message}`);
    return;
  }

  // Test 3: Verify email templates exist
  console.log('\n📋 Checking email templates...');
  try {
    const templates = await devDb.collection('EmailTemplates').get();
    console.log(`   📧 Found ${templates.size} email templates in development`);
    
    templates.forEach(doc => {
      const data = doc.data();
      console.log(`     - ${data.templateName} (Key: ${data.templateKey})`);
    });
  } catch (error) {
    console.log(`   ❌ Error checking templates: ${error.message}`);
  }

  // Test 4: Verify email jobs exist
  console.log('\n📬 Checking email jobs...');
  try {
    const jobs = await devDb.collection('EmailJobs').get();
    console.log(`   📤 Found ${jobs.size} email jobs in development`);
    
    jobs.forEach(doc => {
      const data = doc.data();
      console.log(`     - Job ${data.id}: ${data.status} (Test: ${data.testMode})`);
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