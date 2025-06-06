// Debug Firebase private key formatting
const { cert } = require("firebase-admin/app");

function debugPrivateKey() {
  console.log('🔍 Firebase Private Key Diagnostic\n');
  
  const rawKey = process.env.FIREBASE_PRIVATE_KEY;
  
  if (!rawKey) {
    console.log('❌ FIREBASE_PRIVATE_KEY not found');
    return;
  }
  
  console.log('Key length:', rawKey.length);
  console.log('First 50 characters:', rawKey.substring(0, 50));
  console.log('Last 50 characters:', rawKey.substring(rawKey.length - 50));
  console.log('Contains \\n sequences:', rawKey.includes('\\n'));
  console.log('Contains actual newlines:', rawKey.includes('\n'));
  
  // Test different formatting approaches
  const formats = [
    { name: 'Raw key', key: rawKey },
    { name: 'Replace \\n with newlines', key: rawKey.replace(/\\n/g, '\n') },
    { name: 'Replace \\\\n with newlines', key: rawKey.replace(/\\\\n/g, '\n') },
    { name: 'Remove quotes and replace \\n', key: rawKey.replace(/^"|"$/g, '').replace(/\\n/g, '\n') }
  ];
  
  formats.forEach((format, index) => {
    console.log(`\n--- Format ${index + 1}: ${format.name} ---`);
    
    try {
      // Test if the key can be parsed by Firebase
      const testCred = cert({
        projectId: 'test-project',
        clientEmail: 'test@test.com',
        privateKey: format.key
      });
      console.log('✅ Firebase cert creation successful');
      
      // Check if it starts and ends correctly
      const startsCorrect = format.key.includes('-----BEGIN PRIVATE KEY-----');
      const endsCorrect = format.key.includes('-----END PRIVATE KEY-----');
      console.log(`Starts correctly: ${startsCorrect}`);
      console.log(`Ends correctly: ${endsCorrect}`);
      
    } catch (error) {
      console.log('❌ Failed:', error.message.substring(0, 100));
    }
  });
  
  console.log('\n📋 Expected format example:');
  console.log('"-----BEGIN PRIVATE KEY-----\\nMIIEvQIBADANBgkqhkiG...\\n-----END PRIVATE KEY-----\\n"');
  console.log('\nNote: The \\n should be literal backslash-n characters, not actual newlines');
}

debugPrivateKey();