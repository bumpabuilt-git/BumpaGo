import { initializeFirebaseAdmin, adminDb } from './server/lib/firestore.js';
import { FirestoreStorage } from './server/lib/firestoreStorage.js';

async function testReferralSystem() {
  try {
    console.log('Testing referral system...');
    
    // Initialize Firebase
    await initializeFirebaseAdmin();
    
    // Create storage instance
    const storage = new FirestoreStorage();
    
    // Test 1: Check if user with referral code exists
    console.log('\n=== Test 1: Finding user by referral code ===');
    const referrer = await storage.getUserByReferralCode('UXSINC');
    console.log('Referrer found:', referrer ? `${referrer.firstName} ${referrer.lastName} (ID: ${referrer.id})` : 'None');
    
    // Test 2: Check existing referrals
    console.log('\n=== Test 2: Checking existing referrals ===');
    const referralsSnapshot = await adminDb.collection('referrals').get();
    console.log('Total referral documents:', referralsSnapshot.size);
    
    if (referralsSnapshot.size > 0) {
      referralsSnapshot.forEach((doc, index) => {
        const data = doc.data();
        console.log(`Referral ${index + 1}:`, {
          id: doc.id,
          referrerUserId: data.referrerUserId,
          referredUserId: data.referredUserId,
          status: data.status,
          createdAt: data.createdAt?.toDate?.() || data.createdAt,
          expiresAt: data.expiresAt?.toDate?.() || data.expiresAt
        });
      });
    }
    
    // Test 3: Test creating a referral manually
    console.log('\n=== Test 3: Testing referral creation ===');
    if (referrer) {
      try {
        const testReferral = {
          referrerUserId: referrer.id,
          referredUserId: 999999, // Test user ID
          status: 'pending',
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
        };
        
        const createdReferral = await storage.createReferral(testReferral);
        console.log('Test referral created successfully:', createdReferral);
        
        // Clean up test referral
        await adminDb.collection('referrals').doc(createdReferral.id.toString()).delete();
        console.log('Test referral cleaned up');
      } catch (error) {
        console.error('Error creating test referral:', error);
      }
    }
    
    console.log('\n=== Referral system test complete ===');
    
  } catch (error) {
    console.error('Error testing referral system:', error);
  }
}

testReferralSystem();