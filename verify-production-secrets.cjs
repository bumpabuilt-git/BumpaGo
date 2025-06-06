// Verify all production secrets are correctly configured
console.log('🔍 Production Secrets Verification\n');

const secrets = {
  'VITE_FIREBASE_PROJECT_ID': process.env.VITE_FIREBASE_PROJECT_ID,
  'FIREBASE_CLIENT_EMAIL': process.env.FIREBASE_CLIENT_EMAIL,
  'FIREBASE_PRIVATE_KEY': process.env.FIREBASE_PRIVATE_KEY ? 'Present (length: ' + process.env.FIREBASE_PRIVATE_KEY.length + ')' : 'Missing'
};

console.log('Current production configuration:');
Object.entries(secrets).forEach(([key, value]) => {
  console.log(`${key}: ${value}`);
});

// Check if project ID matches client email domain
const projectId = process.env.VITE_FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;

if (projectId && clientEmail) {
  const expectedDomain = `${projectId}.iam.gserviceaccount.com`;
  const actualDomain = clientEmail.split('@')[1];
  
  console.log(`\nDomain verification:`);
  console.log(`Expected domain: ${expectedDomain}`);
  console.log(`Actual domain: ${actualDomain}`);
  console.log(`Match: ${expectedDomain === actualDomain ? 'YES' : 'NO'}`);
  
  if (expectedDomain !== actualDomain) {
    console.log('\n❌ Project ID and client email domain mismatch!');
    console.log('This could be the authentication issue.');
  }
} else {
  console.log('\n❌ Missing required secrets');
}