const { initializeFirebase, collections } = require('./server/lib/firestore.ts');

async function clearWinners() {
  try {
    await initializeFirebase();
    
    const snapshot = await collections.grandPrizeWinners.get();
    console.log('Found', snapshot.size, 'winners to delete');
    
    const batch = collections.grandPrizeWinners.firestore.batch();
    snapshot.docs.forEach(doc => {
      console.log('Deleting winner:', doc.data());
      batch.delete(doc.ref);
    });
    
    if (snapshot.size > 0) {
      await batch.commit();
      console.log('All winners cleared successfully');
    } else {
      console.log('No winners found to clear');
    }
  } catch (error) {
    console.error('Error clearing winners:', error);
  }
}

clearWinners().then(() => {
  console.log('Operation complete');
  process.exit(0);
});