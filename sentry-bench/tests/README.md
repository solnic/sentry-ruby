# Sentry-Bench Tests

This directory contains integration tests for the `sentry-bench` CLI tool.

## Structure

```
tests/
├── fixtures/              # Test configuration files and benchmark scripts
│   ├── benchmarks/       # Fake TypeScript benchmarks for testing
│   │   ├── cpu-intensive.ts    # CPU-intensive workload simulation
│   │   ├── server.ts           # HTTP server for background process testing
│   │   ├── server-test.ts      # Client that tests the server
│   │   └── multi-test.ts       # Multi-command benchmark
│   ├── simple-bench.yml        # Simple benchmark configuration
│   ├── matrix-bench.yml        # Matrix expansion configuration
│   └── multi-command-bench.yml # Multi-command configuration
├── helpers/              # Test helper utilities
│   ├── test-utils.ts           # Common test utilities
│   └── firefox-profile-generator.ts # Generate Firefox profiler JSON files
├── integration/          # Integration tests
│   ├── bench.test.ts           # Core bench command tests
│   ├── bench-execution.test.ts # Benchmark execution tests
│   ├── config-validation.test.ts # Configuration validation tests
│   └── profile-analysis.test.ts # Profile analysis integration tests
├── unit/                 # Unit tests
│   └── firefox-profile-analyzer.test.ts # Firefox profile analyzer tests
└── README.md            # This file
```

## Running Tests

### Run all tests
```bash
npm test
```

### Run tests in watch mode
```bash
npm test
```

### Run tests once (CI mode)
```bash
npm run test:run
```

### Run tests with UI
```bash
npm run test:ui
```

## Test Fixtures

### Benchmark Scripts

The test fixtures include TypeScript-based fake benchmarks that simulate various workloads:

1. **cpu-intensive.ts** - Simulates CPU-intensive work using Fibonacci calculations
2. **server.ts** - A simple HTTP server for testing background processes and health checks
3. **server-test.ts** - A client that makes requests to the test server
4. **multi-test.ts** - Combines CPU and memory workloads for multi-command testing

### Configuration Files

1. **simple-bench.yml** - Basic configuration with a single command
2. **matrix-bench.yml** - Configuration with matrix expansion for testing multiple server configurations
3. **multi-command-bench.yml** - Configuration with multiple profiling commands (CPU and memory)

## Test Coverage

The integration tests cover:

### Configuration Loading
- Loading and validating YAML configuration files
- Handling missing or invalid configuration files
- Validating required fields and structure

### Command Interpolation
- Variable substitution with `${variable}` syntax
- Variable substitution with `{variable}` syntax
- Mixed syntax handling
- Special variables like `PROFILE_OUTPUT_PATH`

### Path Resolution
- Glob pattern expansion
- Single file path resolution
- Relative path handling

### Matrix Expansion
- Single dimension matrix expansion
- Multi-dimension matrix expansion
- Matrix variable interpolation

### Configuration Validation
- Rejecting invalid configurations
- Validating setup structure
- Validating command structure
- Ensuring mutual exclusivity of `command` and `commands`

### Profile Analysis (NEW)
- **Firefox Profile Generation**: Helper utilities to generate valid Firefox profiler JSON files for testing
- **Profile Loading**: Loading and validating Firefox profiler JSON format
- **Execution Metrics**: Analyzing sample counts, duration, and sampling intervals
- **Thread Analysis**: Identifying main and background threads, calculating execution times
- **GC Analysis**: Detecting garbage collection pauses, calculating GC overhead
- **Performance Hotspots**: Identifying top functions by sample count and category breakdown
- **Multi-Profile Analysis**: Batch analysis of multiple profiles from benchmark runs
- **Real-World Scenarios**: Testing with realistic profiles (Rails requests, memory-intensive, CPU-bound)

### Benchmark Execution
- Running simple benchmarks
- Environment variable handling
- Output directory creation
- Multi-command execution

## Test Helpers

### Firefox Profile Generator

The `firefox-profile-generator.ts` helper provides utilities to create valid Firefox profiler JSON files for testing without requiring actual profiling runs:

```typescript
import { generateFirefoxProfile } from '../helpers/firefox-profile-generator';

// Generate a simple profile
await generateFirefoxProfile('/path/to/profile.json', {
  sampleCount: 100,
  intervalMs: 1,
  durationMs: 100,
});

// Generate a profile with GC activity
await generateFirefoxProfile('/path/to/profile.json', {
  sampleCount: 200,
  includeGC: true,
  gcPauseCount: 10,
});

// Generate a multi-threaded profile
await generateFirefoxProfile('/path/to/profile.json', {
  sampleCount: 300,
  includeBackgroundThreads: true,
  backgroundThreadCount: 3,
});

// Generate a profile with custom functions
await generateFirefoxProfile('/path/to/profile.json', {
  sampleCount: 100,
  functions: [
    { name: 'my_function', fileName: 'app.rb', lineNumber: 10, category: 'Ruby', samplePercentage: 60 },
    { name: 'helper', fileName: 'lib.rb', lineNumber: 20, category: 'Ruby', samplePercentage: 40 },
  ],
});
```

## Writing New Tests

When adding new tests:

1. Create test fixtures in `tests/fixtures/` if needed
2. Use the helper functions from `tests/helpers/test-utils.ts`
3. For profile analysis tests, use `firefox-profile-generator.ts` to create test profiles
4. Clean up test workspaces in `afterEach` hooks
5. Use descriptive test names that explain what is being tested
6. Set appropriate timeouts for integration tests (default: 60s)

Example:

```typescript
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs-extra';
import * as path from 'path';
import { createTestWorkspace, cleanupTestWorkspace } from '../helpers/test-utils';

describe('My Feature Tests', () => {
  const testWorkspace = path.join(__dirname, '../tmp/my-test');

  beforeEach(async () => {
    await createTestWorkspace(testWorkspace);
  });

  afterEach(async () => {
    await cleanupTestWorkspace(testWorkspace);
  });

  it('should do something', async () => {
    // Your test here
  });
});
```

## Debugging Tests

To debug a specific test:

```bash
# Run a specific test file
npx vitest run tests/integration/bench.test.ts

# Run tests matching a pattern
npx vitest run -t "Configuration Loading"

# Run with verbose output
npx vitest run --reporter=verbose
```

## CI/CD Integration

The tests are designed to run in CI environments:

- All tests use temporary directories that are cleaned up
- Tests don't require external dependencies (no real git repos)
- Timeouts are set appropriately for CI environments
- Tests are isolated and can run in parallel

## Future Improvements

Potential areas for expansion:

- [ ] End-to-end tests with real SDK repositories
- [ ] Performance regression tests
- [ ] Tests for the web dashboard
- [ ] Tests for the analyze command
- [ ] Tests for background process management
- [ ] Tests for health check functionality
- [ ] Tests for version comparison features

