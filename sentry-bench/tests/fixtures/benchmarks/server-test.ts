#!/usr/bin/env node

/**
 * Fake benchmark that tests a running server
 */

import * as http from 'http';

async function makeRequest(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        console.log(`Response from ${url}: ${res.statusCode}`);
        resolve();
      });
    }).on('error', reject);
  });
}

async function runServerTest() {
  console.log('Starting server test benchmark...');
  
  const iterations = 10;
  const serverUrl = 'http://localhost:3000/health';
  
  for (let i = 0; i < iterations; i++) {
    await makeRequest(serverUrl);
  }
  
  console.log(`Completed ${iterations} requests`);
  console.log('Server test benchmark completed successfully');
}

runServerTest().catch(console.error);

