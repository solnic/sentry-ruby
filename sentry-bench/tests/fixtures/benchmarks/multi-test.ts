#!/usr/bin/env node

/**
 * Fake benchmark for multi-command testing
 * Simulates both CPU and memory workloads
 */

function allocateMemory() {
  const arrays: number[][] = [];
  for (let i = 0; i < 100; i++) {
    arrays.push(new Array(1000).fill(Math.random()));
  }
  return arrays;
}

function cpuWork() {
  let sum = 0;
  for (let i = 0; i < 1000000; i++) {
    sum += Math.sqrt(i);
  }
  return sum;
}

function runMultiTest() {
  console.log('Starting multi-test benchmark...');
  
  // Allocate some memory
  const data = allocateMemory();
  console.log(`Allocated ${data.length} arrays`);
  
  // Do some CPU work
  const result = cpuWork();
  console.log(`CPU work result: ${result}`);
  
  console.log('Multi-test benchmark completed successfully');
}

runMultiTest();

