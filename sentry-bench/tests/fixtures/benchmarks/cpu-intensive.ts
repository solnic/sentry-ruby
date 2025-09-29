#!/usr/bin/env node

/**
 * Fake CPU-intensive benchmark for testing
 * Simulates a workload by performing calculations
 */

function fibonacci(n: number): number {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

function runCPUIntensiveWork() {
  console.log('Starting CPU-intensive benchmark...');
  
  const iterations = 100;
  const results: number[] = [];
  
  for (let i = 0; i < iterations; i++) {
    const result = fibonacci(20);
    results.push(result);
  }
  
  console.log(`Completed ${iterations} iterations`);
  console.log(`Sample result: ${results[0]}`);
  console.log('Benchmark completed successfully');
}

runCPUIntensiveWork();

