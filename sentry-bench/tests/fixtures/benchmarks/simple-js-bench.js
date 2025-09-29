// Simple JavaScript benchmark for testing
// This simulates a CPU-intensive operation

function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

function processData(iterations) {
  const results = [];
  for (let i = 0; i < iterations; i++) {
    results.push(fibonacci(20));
  }
  return results;
}

// Run the benchmark
console.log('Starting JavaScript benchmark...');
const start = Date.now();
const results = processData(100);
const duration = Date.now() - start;
console.log(`Completed in ${duration}ms`);
console.log(`Processed ${results.length} items`);

