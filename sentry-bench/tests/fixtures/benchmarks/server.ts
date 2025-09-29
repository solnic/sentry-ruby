#!/usr/bin/env node

/**
 * Fake HTTP server for testing background processes and health checks
 */

import * as http from 'http';

const port = parseInt(process.env.PORT || '3000');

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', timestamp: Date.now() }));
  } else {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Test server running');
  }
});

server.listen(port, () => {
  console.log(`Test server listening on port ${port}`);
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('Received SIGTERM, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('Received SIGINT, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

