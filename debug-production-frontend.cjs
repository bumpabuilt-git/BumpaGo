// Debug script to test the exact frontend logic used in production
const testHunt = {
  id: 1748225726194,
  name: 'Scoop and Seek',
  startDate: '2025-06-01T00:00:00.000Z',
  endDate: '2025-07-01T03:59:59.000Z',
  isActive: true
};

console.log('Testing Frontend Logic for Scoop & Seek:');
console.log('Hunt data:', testHunt);

const now = new Date();
console.log('Current time:', now);

// Simulate the exact frontend logic from NewDashboard.tsx
function simulateFrontendLogic(currentHunt) {
  console.log('\n=== Frontend Logic Simulation ===');
  
  // Handle hunts without dates - show "Ongoing Collection"
  if (!currentHunt.startDate && !currentHunt.endDate) {
    console.log('Condition 1: No start AND no end date');
    return "Ongoing Collection";
  }
  
  // Handle hunts with only start date or only end date
  if (!currentHunt.startDate && currentHunt.endDate) {
    console.log('Condition 2: No start date BUT has end date');
    const endDate = new Date(currentHunt.endDate);
    if (endDate > now) {
      const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (daysLeft === 1) {
        return "Last day to collect!";
      } else {
        return `${daysLeft} days left to collect!`;
      }
    } else {
      return `Ended on ${endDate.toLocaleDateString('en-US', { 
        timeZone: 'America/New_York',
        month: 'long', 
        day: 'numeric', 
        year: 'numeric' 
      })}`;
    }
  }
  
  if (currentHunt.startDate && !currentHunt.endDate) {
    console.log('Condition 3: Has start date BUT no end date');
    console.log('startDate:', currentHunt.startDate);
    console.log('endDate:', currentHunt.endDate);
    console.log('!currentHunt.endDate:', !currentHunt.endDate);
    
    const startDate = new Date(currentHunt.startDate);
    if (startDate > now) {
      return `Starts on ${startDate.toLocaleDateString('en-US', { 
        timeZone: 'America/New_York',
        month: 'long', 
        day: 'numeric', 
        year: 'numeric' 
      })}`;
    } else {
      return "Ongoing Collection"; // THIS IS THE PROBLEMATIC LINE
    }
  }
  
  // Handle hunts with both start and end dates
  console.log('Condition 4: Has both start and end dates');
  const startDate = new Date(currentHunt.startDate);
  const endDate = new Date(currentHunt.endDate);
  
  console.log('Start date:', startDate);
  console.log('End date:', endDate);
  console.log('End date > now?:', endDate > now);

  if (startDate > now) {
    // Not started yet
    return `Starts on ${startDate.toLocaleDateString('en-US', { 
      timeZone: 'America/New_York',
      month: 'long', 
      day: 'numeric', 
      year: 'numeric' 
    })}`;
  } else if (endDate > now) {
    // Active - show days left
    const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (daysLeft === 1) {
      return "Last day to collect!";
    } else {
      return `${daysLeft} days left to collect!`;
    }
  } else {
    // Ended
    return `Ended on ${endDate.toLocaleDateString('en-US', { 
      timeZone: 'America/New_York',
      month: 'long', 
      day: 'numeric', 
      year: 'numeric' 
    })}`;
  }
}

// Test with the actual hunt data
const result = simulateFrontendLogic(testHunt);
console.log('\nResult:', result);

// Check for edge case issues
console.log('\n=== Edge Case Analysis ===');
console.log('typeof startDate:', typeof testHunt.startDate);
console.log('typeof endDate:', typeof testHunt.endDate);
console.log('startDate truthy?:', !!testHunt.startDate);
console.log('endDate truthy?:', !!testHunt.endDate);
console.log('startDate === null?:', testHunt.startDate === null);
console.log('endDate === null?:', testHunt.endDate === null);
console.log('startDate === undefined?:', testHunt.startDate === undefined);
console.log('endDate === undefined?:', testHunt.endDate === undefined);

// Test the specific problematic condition
console.log('\n=== Problematic Condition Test ===');
console.log('currentHunt.startDate:', testHunt.startDate);
console.log('!currentHunt.endDate:', !testHunt.endDate);
console.log('currentHunt.startDate && !currentHunt.endDate:', !!(testHunt.startDate && !testHunt.endDate));