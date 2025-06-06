// Start the server in production test mode
const { spawn } = require('child_process');

console.log('🚀 Starting server in production test mode...');
console.log('This will connect to your live production database for testing\n');

// Set production environment
const env = {
  ...process.env,
  NODE_ENV: 'production',
  PRODUCTION_TEST_MODE: 'true'
};

// Start the server with production environment
const server = spawn('tsx', ['server/index.ts'], {
  env,
  stdio: 'inherit'
});

server.on('close', (code) => {
  console.log(`\nProduction test server exited with code ${code}`);
});

server.on('error', (error) => {
  console.error('Failed to start production test server:', error);
});

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\nStopping production test server...');
  server.kill('SIGINT');
});

process.on('SIGTERM', () => {
  server.kill('SIGTERM');
});