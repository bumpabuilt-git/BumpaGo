import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Initialize Firebase Admin
initializeApp();
const db = getFirestore();

async function addAnnouncementsPreference() {
  try {
    console.log('🔍 Looking for users without announcements preference...');
    
    // Get all users
    const usersSnapshot = await db.collection('users').get();
    let updatedCount = 0;
    let skippedCount = 0;
    
    for (const doc of usersSnapshot.docs) {
      const userData = doc.data();
      const emailPrefs = userData.emailPreferences;
      
      // Check if user already has announcements preference
      if (!emailPrefs || typeof emailPrefs !== 'object' || emailPrefs.announcements === undefined) {
        console.log(`📝 Updating user ${userData.firstName} ${userData.lastName} (${userData.email})`);
        
        // Prepare updated email preferences
        const updatedPrefs = {
          ...emailPrefs,
          announcements: true // Default to opted in for existing users
        };
        
        // Update the user document
        await doc.ref.update({
          emailPreferences: updatedPrefs
        });
        
        updatedCount++;
      } else {
        console.log(`✅ User ${userData.firstName} ${userData.lastName} already has announcements preference`);
        skippedCount++;
      }
    }
    
    console.log('\n=== MIGRATION COMPLETE ===');
    console.log(`✅ Updated: ${updatedCount} users`);
    console.log(`⏭️  Skipped: ${skippedCount} users (already had preference)`);
    console.log(`📊 Total users processed: ${updatedCount + skippedCount}`);
    
  } catch (error) {
    console.error('❌ Error updating users:', error);
  } finally {
    process.exit(0);
  }
}

// Run the migration
addAnnouncementsPreference();