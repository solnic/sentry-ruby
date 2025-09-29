# Sentry-Bench: Cross-Platform SDK Performance Profiling Tool

## Executive Summary

This document presents a comprehensive design for **sentry-bench**, a unified SDK performance profiling tool built with TypeScript and SvelteKit. The tool addresses the challenge of measuring performance impact across different Sentry SDKs in a language-agnostic manner, focusing initially on Ruby and JavaScript implementations.

## Architecture Overview

### Core Components

**sentry-bench** consists of three primary components:

1. **CLI Tool** (TypeScript/Node.js) - Command-line interface for running benchmarks
2. **Web Dashboard** (SvelteKit) - Visual interface for analyzing and comparing results
3. **Profiling Engine** - Language-agnostic profiling core with SDK-specific adapters

### Technology Stack

- **CLI Framework**: TypeScript with Commander.js for cross-platform CLI development
- **Web Framework**: SvelteKit for responsive dashboard with real-time data visualization
- **Profiling**: Language-agnostic tools (perf, time) + language-specific profilers
- **Data Format**: Standardized JSON schema for cross-SDK comparison

## Detailed Design

### 1. CLI Tool Architecture

#### Command Structure
```bash
sentry-bench profile <test-path> [options]
sentry-bench compare <result1> <result2> [options]
sentry-bench serve [options]  # Start web dashboard
sentry-bench init <sdk-type>  # Initialize project structure
```

#### Core CLI Implementation
Based on research into TypeScript CLI tools, the implementation follows these patterns:

```typescript
// cli/index.ts
import { Command } from 'commander';
import { ProfileCommand } from './commands/profile';
import { CompareCommand } from './commands/compare';
import { ServeCommand } from './commands/serve';

const program = new Command();

program
  .name('sentry-bench')
  .description('Unified SDK performance profiling tool')
  .version('1.0.0');

program
  .command('profile')
  .description('Run performance profile on SDK tests')
  .argument('<test-path>', 'Path to test file or directory')
  .option('-s, --sdk <type>', 'SDK type (ruby, javascript)', 'auto-detect')
  .option('-v, --version <version>', 'SDK version to test')
  .option('-o, --output <path>', 'Output directory for results')
  .action(ProfileCommand.execute);
```

#### Cross-Platform Compatibility
- Uses Node.js cross-platform APIs for file system operations
- Handles platform-specific executable paths and commands
- Implements proper process spawning for different operating systems

### 2. Language-Agnostic Profiling Strategy

#### System-Level Profiling Tools

Based on extensive research into cross-platform profiling tools, the following approach provides language-agnostic metrics:

**Primary Tools:**
- **`time` command** (Unix/Linux/macOS): Provides basic execution time and memory usage
- **`perf stat`** (Linux): Advanced CPU, memory, and system metrics
- **Process monitoring**: Cross-platform process resource tracking

**Implementation Example:**
```typescript
// core/profilers/system-profiler.ts
export class SystemProfiler {
  async profileCommand(command: string, args: string[]): Promise<SystemMetrics> {
    const startTime = process.hrtime.bigint();

    // Use platform-appropriate time command
    const timeCmd = process.platform === 'darwin' ? 'gtime' : 'time';
    const perfCmd = process.platform === 'linux' ? 'perf' : null;

    const result = await this.executeWithProfiling(command, args, {
      timeCmd,
      perfCmd
    });

    return {
      executionTime: result.executionTime,
      memoryUsage: result.memoryUsage,
      cpuUsage: result.cpuUsage,
      systemMetrics: result.systemMetrics
    };
  }
}
```

#### Language-Specific Profiling Integration

**Ruby Profiling:**
- **stackprof**: Ruby sampling profiler for detailed call stack analysis
- **memory_profiler**: Ruby memory allocation tracking
- **benchmark**: Built-in Ruby benchmarking utilities

**JavaScript/Node.js Profiling:**
- **Node.js built-in profiler** (`--prof` flag): V8 engine profiling
- **clinic.js**: Comprehensive Node.js performance analysis
- **Chrome DevTools integration**: For detailed V8 profiling

### 3. Unified JSON Report Format

#### Schema Design
```json
{
  "meta": {
    "timestamp": "2025-09-26T11:17:00Z",
    "sdk": {
      "name": "sentry-ruby",
      "version": "5.12.0",
      "language": "ruby"
    },
    "test": {
      "name": "error_capture_benchmark",
      "path": "/tests/error_capture.rb",
      "iterations": 1000
    },
    "environment": {
      "os": "linux",
      "arch": "x64",
      "runtime": "ruby-3.1.0"
    }
  },
  "metrics": {
    "execution_time": {
      "total_ms": 1247.5,
      "average_ms": 1.2475,
      "min_ms": 0.8,
      "max_ms": 15.3,
      "std_dev": 0.45
    },
    "memory_usage": {
      "peak_mb": 45.2,
      "average_mb": 38.7,
      "allocations": 12450,
      "gc_collections": 3
    },
    "cpu_usage": {
      "user_percent": 85.2,
      "system_percent": 12.8,
      "cycles": 1250000000,
      "instructions": 2100000000
    }
  },
  "profiling_data": {
    "call_graph": "...",
    "hot_spots": [...],
    "language_specific": {...}
  }
}
```

### 4. SvelteKit Web Dashboard

#### Dashboard Architecture
The web dashboard provides an intuitive interface for analyzing profiling results:

**Key Features:**
- Real-time result visualization
- Comparative analysis between SDK versions
- Interactive charts and graphs
- Export capabilities for reports

**Implementation Structure:**
```
web/
├── src/
│   ├── routes/
│   │   ├── +layout.svelte          # Main layout
│   │   ├── +page.svelte            # Dashboard home
│   │   ├── profile/
│   │   │   ├── [id]/+page.svelte   # Individual profile view
│   │   │   └── compare/+page.svelte # Comparison view
│   │   └── api/
│   │       ├── profiles/+server.ts # Profile data API
│   │       └── compare/+server.ts  # Comparison API
│   ├── lib/
│   │   ├── components/
│   │   │   ├── Chart.svelte        # Chart components
│   │   │   ├── MetricsTable.svelte # Data tables
│   │   │   └── ProfileCard.svelte  # Profile summaries
│   │   ├── stores/
│   │   │   └── profiles.ts         # Data stores
│   │   └── utils/
│   │       └── formatters.ts       # Data formatting
│   └── app.html
```

#### Visualization Components
- **Performance Charts**: Line charts for execution time trends
- **Memory Usage Graphs**: Memory allocation and GC patterns
- **CPU Utilization**: Real-time CPU usage visualization
- **Comparison Tables**: Side-by-side metric comparisons

### 5. SDK Integration Protocol

#### Convention-Based Integration
Each SDK follows a standardized script convention:

```bash
# Ruby SDK
scripts/profile path/to/test
# Outputs: tmp/profile/test_name_profile_results_5.12.0.json

# JavaScript SDK
scripts/profile path/to/test
# Outputs: tmp/profile/test_name_profile_results_7.45.0.json
```

#### Profile Script Implementation

**Ruby Example:**
```ruby
#!/usr/bin/env ruby
# scripts/profile

require 'stackprof'
require 'memory_profiler'
require 'benchmark'

test_path = ARGV[0]
sdk_version = Gem.loaded_specs['sentry-ruby'].version.to_s

# System-level profiling wrapper
def profile_with_system_metrics(test_path)
  # Execute test with system profiling
  system_cmd = "time -v ruby #{test_path}"
  system_output = `#{system_cmd} 2>&1`

  # Parse system metrics
  parse_system_output(system_output)
end

# Language-specific profiling
StackProf.run(mode: :cpu, out: 'tmp/stackprof.dump') do
  load(test_path)
end

# Generate unified report
generate_report(system_metrics, stackprof_data, memory_data)
```

**JavaScript Example:**
```javascript
#!/usr/bin/env node
// scripts/profile

const { spawn } = require('child_process');
const clinic = require('clinic');
const path = require('path');

async function profileWithSystemMetrics(testPath) {
  // System-level profiling
  const timeCmd = process.platform === 'darwin' ? 'gtime' : 'time';
  const result = await executeWithTime(timeCmd, ['node', testPath]);

  return parseSystemOutput(result);
}

// Node.js specific profiling
async function profileWithNodeProfiler(testPath) {
  return new Promise((resolve, reject) => {
    const child = spawn('node', ['--prof', testPath]);
    // Process V8 profiling output
    // ...
  });
}

// Generate unified report
generateReport(systemMetrics, nodeProfileData);
```

### 6. Implementation Roadmap

#### Phase 1: Core Infrastructure (Weeks 1-2)
- Set up TypeScript CLI framework with Commander.js
- Implement basic system-level profiling (time, perf stat)
- Define JSON schema for unified reports
- Create SvelteKit project structure

#### Phase 2: Language-Specific Profilers (Weeks 3-4)
- Implement Ruby profiling integration (stackprof, memory_profiler)
- Implement Node.js profiling integration (built-in profiler, clinic.js)
- Develop report generation and standardization logic
- Create SDK integration script templates

#### Phase 3: Web Dashboard (Weeks 5-6)
- Build SvelteKit dashboard with data visualization
- Implement profile comparison functionality
- Add export capabilities and report generation
- Create responsive UI for cross-device compatibility

#### Phase 4: Testing and Optimization (Weeks 7-8)
- Comprehensive testing across platforms (Linux, macOS, Windows)
- Performance optimization of profiling overhead
- Documentation and usage examples
- CI/CD integration templates

### 7. Advanced Features

#### Automated Regression Detection
- Baseline performance tracking
- Automatic alert generation for performance degradation
- Historical trend analysis

#### CI/CD Integration
- GitHub Actions workflow templates
- Automated performance reporting in PRs
- Performance budgets and thresholds

#### Extended Language Support
- Modular architecture for adding new language profilers
- Plugin system for custom profiling logic
- Community-contributed language adapters

## Benefits and Impact

### Cross-Language Consistency
- Unified metrics across all Sentry SDKs
- Standardized performance evaluation methodology
- Fair comparison framework for different language implementations

### Developer Experience
- Simple, consistent CLI interface
- Rich visual feedback through web dashboard
- Minimal setup requirements for SDK teams

### Performance Culture
- Continuous performance monitoring
- Data-driven optimization decisions
- Early detection of performance regressions

## Conclusion

**sentry-bench** provides a comprehensive solution for SDK performance profiling that addresses the unique challenges of multi-language SDK development. By combining language-agnostic system profiling with language-specific detailed analysis, and presenting results through a unified JSON format and intuitive web interface, the tool enables Sentry's SDK teams to maintain high performance standards across all supported languages.

The modular architecture ensures extensibility for future languages and profiling techniques, while the standardized approach promotes consistency and comparability across the entire SDK ecosystem.
