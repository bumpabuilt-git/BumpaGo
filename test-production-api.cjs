const https = require('https');

function makeRequest(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve(data);
        }
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
}

async function testProductionAPI() {
  try {
    console.log('Testing production API at: https://bumpago.replit.app/api/admin/hunts');
    
    const hunts = await makeRequest('https://bumpago.replit.app/api/admin/hunts');
    
    console.log('Production API response type:', typeof hunts);
    console.log('Is array?:', Array.isArray(hunts));
    
    if (Array.isArray(hunts)) {
      console.log('Total hunts returned:', hunts.length);
      
      const scoopSeek = hunts.find(h => h.name === 'Scoop and Seek');
      
      if (scoopSeek) {
        console.log('\n=== Scoop & Seek from Production API ===');
        console.log('ID:', scoopSeek.id);
        console.log('Name:', scoopSeek.name);
        console.log('Start Date:', scoopSeek.startDate);
        console.log('End Date:', scoopSeek.endDate);
        console.log('Is Active:', scoopSeek.isActive);
        
        console.log('\n=== Type Analysis ===');
        console.log('typeof startDate:', typeof scoopSeek.startDate);
        console.log('typeof endDate:', typeof scoopSeek.endDate);
        console.log('startDate truthy?:', !!scoopSeek.startDate);
        console.log('endDate truthy?:', !!scoopSeek.endDate);
        console.log('startDate === null?:', scoopSeek.startDate === null);
        console.log('endDate === null?:', scoopSeek.endDate === null);
        
        console.log('\n=== Logic Test ===');
        console.log('currentHunt.startDate && !currentHunt.endDate:', !!(scoopSeek.startDate && !scoopSeek.endDate));
        
        if (scoopSeek.startDate && !scoopSeek.endDate) {
          console.log('❌ PROBLEM: Would show "Ongoing Collection" (condition 3)');
        } else if (scoopSeek.startDate && scoopSeek.endDate) {
          const now = new Date();
          const endDate = new Date(scoopSeek.endDate);
          const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          console.log('✅ CORRECT: Would show "' + (daysLeft === 1 ? 'Last day to collect!' : daysLeft + ' days left to collect!') + '"');
        }
        
      } else {
        console.log('❌ Scoop & Seek hunt not found in production API');
        console.log('Available hunts:', hunts.map(h => ({ id: h.id, name: h.name })));
      }
    } else {
      console.log('❌ Production API did not return an array');
      console.log('Response:', hunts);
    }
    
  } catch (error) {
    console.error('❌ Error testing production API:', error.message);
  }
}

testProductionAPI();