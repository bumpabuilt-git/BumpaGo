// Test environment detection logic before deployment
const isProduction = () => {
  const nodeEnv = process.env.NODE_ENV || '';
  const replUrl = process.env.REPL_URL || '';
  const replId = process.env.REPL_ID || '';
  
  if (nodeEnv === 'production') {
    return true;
  }
  
  if (replId || replUrl.includes('.replit.dev')) {
    return false;
  }
  
  return false;
};

const getProjectConfig = () => {
  const isDev = !isProduction();
  
  console.log('🔍 Environment Detection Test:');
  console.log('NODE_ENV:', process.env.NODE_ENV);
  console.log('REPL_URL:', process.env.REPL_URL);
  console.log('REPL_ID:', process.env.REPL_ID);
  console.log('isProduction():', isProduction());
  console.log('isDev:', isDev);
  
  if (isDev) {
    console.log('✅ DEVELOPMENT - Using bumpago-dev project');
    return {
      projectId: process.env.VITE_FIREBASE_DEV_PROJECT_ID,
      clientEmail: process.env.FIREBASE_DEV_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_DEV_PRIVATE_KEY
    };
  } else {
    console.log('✅ PRODUCTION - Using bumpa-scavenger-hunt project');
    return {
      projectId: process.env.VITE_FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY
    };
  }
};

const config = getProjectConfig();
console.log('\n📊 Selected Configuration:');
console.log('Project ID:', config.projectId);
console.log('Client Email:', config.clientEmail ? '✅ Present' : '❌ Missing');
console.log('Private Key:', config.privateKey ? '✅ Present' : '❌ Missing');

// Test what happens with different NODE_ENV values
console.log('\n🧪 Testing Different Environment Scenarios:');

// Simulate production deployment
const originalNodeEnv = process.env.NODE_ENV;
process.env.NODE_ENV = 'production';
console.log('With NODE_ENV=production:', isProduction() ? 'PRODUCTION' : 'DEVELOPMENT');

// Reset
process.env.NODE_ENV = originalNodeEnv;