import { collections } from './server/lib/firestore.js';

async function createSampleHunt() {
  try {
    // Create a sample hunt
    const huntData = {
      name: "Summer Ice Cream Adventure",
      description: "Discover the best ice cream shops and collect unique items!",
      isActive: true,
      startDate: new Date('2025-06-01'),
      endDate: new Date('2025-08-31'),
      createdAt: new Date()
    };

    const huntRef = await collections.hunts.add(huntData);
    console.log('Sample hunt created with ID:', huntRef.id);
    
    return huntRef.id;
  } catch (error) {
    console.error('Error creating sample hunt:', error);
  }
}

createSampleHunt();