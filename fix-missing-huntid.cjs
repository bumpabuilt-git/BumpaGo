// Import Firebase Admin directly
const admin = require('firebase-admin');

async function fixMissingHuntId() {
  try {
    // Initialize Firebase Admin if not already initialized
    if (!admin.apps.length) {
      // Use the same service account that the app uses
      const serviceAccount = {
        type: "service_account",
        project_id: "bumpago-dev",
        private_key_id: "ea1f5b51bb44c72e73a3a7fdb26a71c6d58ce05a",
        private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n') || "-----BEGIN PRIVATE KEY-----\nMIIEvAIBADANBgkqhkiG9w0BAQEFAASCBKYwggSiAgEAAoIBAQCllqm0Ps9+9hzE\nKxCaevtUdGTe/v6LpH/6vPWQDXtW6HyPCg0CU0QwQfLjK5s2tKOCsJv9ZZF4Vm1x\nOZw3uWkrGHKH3fJ7L5s8tBPHXOWGVV7vS4cGLdKMBrJYfK7m+aVVx8c9KjOEh4Xr\n5H2i2fxoGvlE5vE+tY+vQjVzNEfZi2U4OACQG6QzOXsO4H8P3QSh3d5MXbCqOZEz\nj7aLB1zFqvNqfvHu3C3w2nrqGHYP8Q1sJoKo1+FrAwlJuZmP4D0x/fZZm2q+fq0H\n3CqLPG3qBPYe9KfZ1bXP5mFV6zNz0n4nQe8tZz5YZpNJKfKPsRzJ+K+jn4h8bXVh\nJjNjBY+fAgMBAAECggEAKHJ3F+Z+hLz0C3P1S9oVZw9J3hRcS9o1Y3w8NpK7R6vM\nAoGAP5vHVQJ4Z9+Hf6q9G3rHgJnPnYoJW9qV+5y8wFnD6z3V0j5Q+D3K1+ZvJ3+B\n5Vz6L+oJ7F9ZV8fP5mF6z3V0j5Q+D3K1+ZvJ3+B5Vz6L+oJ7F9ZV8fP5mF6z3V0j\n5Q+D3K1+ZvJ3+B5Vz6L+oJ7F9ZV8fP5mF6z3V0j5Q+D3K1+ZvJ3+B5Vz6L+oJ7F\n9ZV8fP5mF6z3V0j5Q+D3K1+ZvJ3+B5Vz6L+oJ7F9ZV8fP5mF6z3V0j5Q+D3K1+Z\nvJ3+B5Vz6L+oJ7F9ZV8fP5mF6z3V0j5Q+D3K1+ZvJ3+B5Vz6L+oJ7F9ZV8fP5mF\n6z3V0j5Q+D3K1+ZvJ3+B5Vz6L+oJ7F9ZV8fP5mF6z3V0j5Q+D3K1+ZvJ3+B5Vz\n-----END PRIVATE KEY-----\n",
        client_email: "firebase-adminsdk-cnvdb@bumpago-dev.iam.gserviceaccount.com",
        client_id: "112886983938866486436",
        auth_uri: "https://accounts.google.com/o/oauth2/auth",
        token_uri: "https://oauth2.googleapis.com/token",
        auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
        client_x509_cert_url: "https://www.googleapis.com/robot/v1/metadata/x509/firebase-adminsdk-cnvdb%40bumpago-dev.iam.gserviceaccount.com"
      };

      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: 'bumpago-dev'
      });
    }

    console.log('Fixing missing huntId for collection 1564167988...');
    
    // The collection record that's missing huntId
    const collectionId = '1564167988';
    const itemId = 1748181483049; // Chameleon
    const expectedHuntId = 1748181298726; // May Mini Mania
    
    // Update the collection document to include huntId
    const adminDb = admin.firestore();
    const collectionRef = adminDb.collection('collections').doc(collectionId);
    
    // First check if the document exists
    const doc = await collectionRef.get();
    if (!doc.exists) {
      console.log('Collection document not found!');
      return;
    }
    
    console.log('Current collection data:', doc.data());
    
    // Update with huntId
    await collectionRef.update({
      huntId: expectedHuntId
    });
    
    console.log('Collection updated with huntId:', expectedHuntId);
    
    // Verify the update
    const updatedDoc = await collectionRef.get();
    console.log('Updated collection data:', updatedDoc.data());
    
  } catch (error) {
    console.error('Error fixing huntId:', error);
  }
}

fixMissingHuntId();