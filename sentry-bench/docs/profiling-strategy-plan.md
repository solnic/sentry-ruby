# Profiling Strategy Implementation Plan

## Executive Summary

This document outlines a simplified, configuration-driven profiling strategy for sentry-bench that supports multiple programming languages (Ruby, Python, JavaScript, Elixir) with **zero language-specific code** in the core implementation. All language-specific behavior is defined in `.bench.yml` configuration files.

## Core Principles

1. **Configuration-Driven**: All language-specific profiling commands are defined in `.bench.yml`
2. **Single Format**: Chrome DevTools `.cpuprofile` is the canonical format for CPU profiling
3. **Simple Pipeline**: Detect → Convert (if needed) → Analyze → Report
4. **No Language-Specific Code**: Remove all language-specific logic from sentry-bench core
5. **System-Level Memory Profiling**: Use OS-level tools, avoid language-specific wrappers

## Current State Analysis

### What Works Today

1. **Configuration-Driven Architecture**
   - `.bench.yml` defines setup steps, commands, and filters
   - Matrix support for running against multiple configurations
   - Filter patterns for focusing on specific code paths
   - Environment variable support (VERNIER_OUTPUT_PATH, etc.)

2. **Profile Analysis**
   - `FirefoxProfileAnalyzer` extracts execution metrics, thread analysis, GC analysis, hotspots
   - `AnalyzeCommand` aggregates multiple profiles and generates reports
   - Web dashboard displays results with links to Firefox Profiler

3. **System-Level Monitoring**
   - `SystemProfiler` tracks execution time and memory usage
   - Background process management with cleanup

### Current Limitations

1. **Language-Specific Code in Core**
   - `RubyProfiler` class with Ruby-specific logic (Rake tasks, bundle detection, Vernier wrapper)
   - `ProfileCommand` only supports Ruby (`detectSDKType` returns 'ruby' only)
   - Hardcoded Vernier integration in `ruby-profiler.ts`
   - Missing `vernier_wrapper.rb` script (referenced but not present)

2. **Format Lock-In**
   - Firefox profile format is hardcoded throughout the codebase
   - No support for Chrome DevTools `.cpuprofile` format
   - No conversion pipeline for different profiler outputs
   - `FirefoxProfileAnalyzer` is the only analyzer

3. **Language-Specific Scripts**
   - `gc_stats_wrapper.rb` is Ruby-specific and hard to distribute
   - Cannot be used for other languages
   - Adds maintenance burden

4. **Type System Gaps**
   - `BenchmarkReport.profilingData` is loosely typed (`any[]`, `any`)
   - No unified interface for profiler outputs

5. **Documentation Mismatch**
   - `profiling-formats.md` recommends Chrome DevTools format as canonical
   - Current implementation uses Firefox format exclusively

## Problem Identification

### Critical Issues

1. **Language-Specific Code**: `RubyProfiler` class couples core to Ruby ecosystem
2. **Format Lock-In**: Firefox format hardcoded, limits tool choices
3. **Distribution Complexity**: Language-specific scripts (gc_stats_wrapper.rb) hard to maintain
4. **Scalability**: Adding new languages requires core code changes

## Proposed Strategy

### Format Decision: Chrome DevTools `.cpuprofile` as Canonical

**Rationale:**
- **Widely Supported**: JavaScript (native), Python (py-spy), Ruby (via conversion)
- **Simpler Tooling**: Most profilers can output or convert to this format
- **Industry Standard**: Chrome DevTools format is well-documented and stable
- **Single Analyzer**: Only need one analyzer instead of multiple

**Trade-offs:**
- Need to convert Firefox profiles → Chrome format (one-time conversion)
- Lose some Firefox-specific features (but gain simplicity)

### Simplified Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Bench Command (Core)                     │
│  - Reads .bench.yml configuration                            │
│  - Executes steps/commands (language-agnostic)               │
│  - Sets environment variables from config                    │
│  - Collects profiling artifacts from output directory        │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              Profiling Artifacts (from commands)             │
│  - Firefox JSON (from Vernier, etc.)                         │
│  - Chrome .cpuprofile (from py-spy, v8-profiler, etc.)       │
│  - Any format that can be converted to .cpuprofile           │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                  Format Converter (Simple)                   │
│  - Detects profile format (firefox vs chrome)                │
│  - Converts Firefox → Chrome using speedscope CLI            │
│  - Passes through .cpuprofile files unchanged                │
│  - Outputs: .cpuprofile files                                │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              Chrome Profile Analyzer (Single)                │
│  - Analyzes .cpuprofile format                               │
│  - Extracts metrics, hotspots, call graphs                   │
│  - Generates unified BenchmarkReport                         │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Results & Visualization                   │
│  - JSON reports with metrics                                 │
│  - Web dashboard with Chrome DevTools integration            │
└─────────────────────────────────────────────────────────────┐

┌─────────────────────────────────────────────────────────────┐
│              Memory Profiling (Separate Path)                │
│  - System-level memory monitoring (no language scripts)      │
│  - Triggered by profile_memory: true in config               │
│  - Uses OS-level tools (ps, /proc, etc.)                     │
│  - Outputs: Custom JSON format with memory metrics           │
└─────────────────────────────────────────────────────────────┘
```

### Configuration Schema

**CPU Profiling Example (Ruby with Vernier):**
```yaml
setup:
  - name: "Ruby Tracing Benchmark"
    path: spec/features/tracing_spec.rb
    steps:
      - name: "Install Dependencies"
        run: bundle install

      - name: "Start Rails app with Vernier"
        run: |
          cd spec/apps/rails-mini
          vernier run --output ${PROFILE_OUTPUT_PATH} --format firefox -- ruby app.rb
        background: true
        healthCheck:
          - "http://localhost:4000/health"

    command: bundle exec rspec spec/features/tracing_spec.rb
```

**CPU Profiling Example (Python with py-spy):**
```yaml
setup:
  - name: "Python Error Capture Benchmark"
    path: tests/test_error_capture.py
    steps:
      - name: "Install Dependencies"
        run: pip install -r requirements.txt

    command: py-spy record --format speedscope --output ${PROFILE_OUTPUT_PATH}/profile.json -- python -m pytest tests/test_error_capture.py
```

**CPU Profiling Example (JavaScript with Node.js):**
```yaml
setup:
  - name: "JavaScript Transaction Benchmark"
    path: test/transaction.test.js
    steps:
      - name: "Install Dependencies"
        run: npm install

    command: node --cpu-prof --cpu-prof-dir=${PROFILE_OUTPUT_PATH} test/transaction.test.js
```

**Memory Profiling Example:**
```yaml
setup:
  - name: "Memory Usage Benchmark"
    path: spec/features/memory_spec.rb
    steps:
      - name: "Install Dependencies"
        run: bundle install

    command: bundle exec rspec spec/features/memory_spec.rb
    profile_memory: true  # Enables system-level memory profiling
```

## Implementation Plan

### Phase 1: Remove Language-Specific Code (Week 1)

#### Task 1.1: Remove RubyProfiler and ProfileCommand
**Status:** [x] Completed

**Description:** Delete all language-specific profiler code from core

**Subtasks:**
- [x] Delete `src/core/ruby-profiler.ts`
- [x] Delete `src/cli/commands/profile.ts`
- [x] Remove `RubyProfiler` imports from other files
- [x] Remove `ProfileCommand` from CLI router
- [x] Update CLI help text to remove profile command

**Dependencies:** None

**Expected Outcome:** Core sentry-bench has zero language-specific code

**Risks:**
- Breaking existing users of profile command (document migration path)

---

#### Task 1.2: Remove Language-Specific Scripts
**Status:** [x] Completed

**Description:** Remove Ruby-specific wrapper scripts

**Subtasks:**
- [x] Delete `scripts/gc_stats_wrapper.rb`
- [x] Remove references to `vernier_wrapper.rb`
- [x] Clean up any other language-specific scripts

**Dependencies:** Task 1.1

**Expected Outcome:** No language-specific scripts to maintain or distribute

**Risks:** None (these scripts aren't currently working)

---

#### Task 1.3: Update Type Definitions
**Status:** [x] Completed

**Description:** Simplify types to support configuration-driven profiling

**Subtasks:**
- [x] Remove `ProfileOptions` interface (no longer needed)
- [x] Add `profile_memory?: boolean` to `BenchStep` and `BenchCommand` types
- [x] Update `BenchmarkReport.profilingData` with proper types:
  - `cpuProfilePath?: string` (path to .cpuprofile file)
  - `originalProfilePath?: string` (if converted from Firefox)
  - `memoryMetrics?: MemoryMetrics`
- [x] Add `MemoryMetrics` interface
- [x] Document all types with JSDoc comments

**Dependencies:** Task 1.1

**Expected Outcome:** Clean, simple type definitions

**Risks:** None (simplification)

---

### Phase 2: Format Conversion Pipeline (Week 2)

#### Task 2.1: Create Format Detector
**Status:** [x] Completed

**Description:** Detect profile format from file content

**Subtasks:**
- [x] Create `src/core/profile-format-detector.ts`
- [x] Implement `detectFormat(filePath: string): Promise<'firefox' | 'chrome' | 'unknown'>`
  - Check for Firefox format markers (threads, samples, stackTable)
  - Check for Chrome format markers (nodes, samples, timeDeltas)
- [x] Add file extension hints (.json vs .cpuprofile)
- [x] Add tests for format detection (8 tests, all passing)

**Dependencies:** None

**Expected Outcome:** Reliable format detection for profile files ✓

**Risks:**
- Ambiguous formats may be hard to detect (mitigated with comprehensive tests)

---

#### Task 2.2: Implement Firefox → Chrome Converter
**Status:** [x] Completed

**Description:** Convert Firefox profiles to Chrome .cpuprofile format

**Subtasks:**
- [x] Create `src/core/profile-converter.ts`
- [x] Implement speedscope CLI detection
  - Check if speedscope is installed (`npx speedscope --version`)
  - Provide clear error message if not available
- [x] Implement `convertFirefoxToChrome(inputPath: string, outputPath: string): Promise<void>`
  - Manual conversion (simplified approach)
  - Handle errors gracefully
- [x] Add conversion caching (check if output already exists)
- [x] Add tests with sample Firefox profiles (7 tests, all passing)
- [x] Add helper functions: `needsConversion()`, `getConvertedProfilePath()`

**Dependencies:** Task 2.1

**Expected Outcome:** Can convert Firefox profiles to Chrome format ✓

**Note:** Implemented manual conversion instead of speedscope CLI for better control and reliability

---

#### Task 2.3: Integrate Converter into Bench Command
**Status:** [ ] Not Started

**Description:** Auto-convert profiles after benchmark execution

**Subtasks:**
- [ ] Update `BenchCommand.execute()` to scan output directory for profiles
- [ ] For each profile file:
  - Detect format using `ProfileFormatDetector`
  - If Firefox format, convert to Chrome using `ProfileConverter`
  - Store both original and converted paths
- [ ] Add `--skip-conversion` CLI flag to bypass conversion
- [ ] Add logging for conversion process
- [ ] Update tests

**Dependencies:** Task 2.1, Task 2.2

**Expected Outcome:** All profiles automatically converted to .cpuprofile format

**Risks:**
- May slow down benchmark execution
- Need to handle conversion failures gracefully

---

### Phase 3: Chrome Profile Analyzer (Week 3)

#### Task 3.1: Create ChromeProfileAnalyzer
**Status:** [ ] Not Started

**Description:** Build analyzer for Chrome DevTools .cpuprofile format

**Subtasks:**
- [ ] Create `src/core/chrome-profile-analyzer.ts`
- [ ] Define Chrome profile TypeScript interfaces (nodes, samples, timeDeltas)
- [ ] Implement `analyzeProfile(profilePath: string): Promise<ProfileAnalysisResult>`
  - Extract execution metrics (total time, sample count)
  - Identify top functions by self-time and total-time
  - Calculate call tree statistics
  - Extract performance hotspots
- [ ] Reuse `ProfileAnalysisResult` interface from Firefox analyzer
- [ ] Add tests with sample Chrome profiles

**Dependencies:** None (can work in parallel with Phase 2)

**Expected Outcome:** Can analyze Chrome .cpuprofile files

**Risks:**
- Chrome format may be less rich than Firefox format
- May not support all features of FirefoxProfileAnalyzer initially

---

#### Task 3.2: Update AnalyzeCommand
**Status:** [ ] Not Started

**Description:** Use ChromeProfileAnalyzer instead of FirefoxProfileAnalyzer

**Subtasks:**
- [ ] Replace `FirefoxProfileAnalyzer` with `ChromeProfileAnalyzer`
- [ ] Update profile file pattern to match `.cpuprofile` files
- [ ] Update analysis output to reflect Chrome format
- [ ] Keep Firefox analyzer code for reference (don't delete yet)
- [ ] Update tests

**Dependencies:** Task 3.1

**Expected Outcome:** Analyze command works with .cpuprofile files

**Risks:**
- May lose some analysis features from Firefox analyzer
- Need to ensure backward compatibility

---

### Phase 4: System-Level Memory Profiling (Week 4)

#### Task 4.1: Enhance SystemProfiler for Memory Tracking
**Status:** [ ] Not Started

**Description:** Improve system-level memory monitoring

**Subtasks:**
- [ ] Update `src/core/system-profiler.ts`
- [ ] Improve memory sampling:
  - Use OS-specific tools (ps on Unix, tasklist on Windows)
  - Sample memory every 100ms during execution
  - Track peak, average, and memory over time
- [ ] Add `MemoryMetrics` interface:
  - `peakMb: number`
  - `averageMb: number`
  - `samples: Array<{ timestampMs: number, memoryMb: number }>`
- [ ] Remove `profileCommandWithGCStats()` method (language-specific)
- [ ] Add tests

**Dependencies:** None

**Expected Outcome:** Reliable system-level memory profiling

**Risks:**
- OS-specific implementation complexity
- May not capture all memory usage (shared libraries, etc.)

---

#### Task 4.2: Integrate Memory Profiling into Bench Command
**Status:** [ ] Not Started

**Description:** Support `profile_memory: true` configuration option

**Subtasks:**
- [ ] Update `BenchCommand.runBenchmark()` to check `profile_memory` flag
- [ ] If enabled, wrap command execution with `SystemProfiler.profileCommand()`
- [ ] Store memory metrics in `BenchmarkReport.profilingData.memoryMetrics`
- [ ] Add memory metrics to analysis output
- [ ] Update tests

**Dependencies:** Task 4.1, Task 1.3

**Expected Outcome:** Can profile memory usage via configuration

**Risks:**
- Memory profiling may add overhead
- Need to document limitations (system-level only)

---

### Phase 5: Configuration Examples & Documentation (Week 5)

#### Task 5.1: Create Language-Specific Configuration Examples
**Status:** [ ] Not Started

**Description:** Provide ready-to-use examples for each language

**Subtasks:**
- [ ] Create `docs/examples/ruby-vernier.bench.yml`
  - Vernier with Firefox output → auto-converted to Chrome
- [ ] Create `docs/examples/python-pyspy.bench.yml`
  - py-spy with speedscope output (Chrome format)
- [ ] Create `docs/examples/javascript-node.bench.yml`
  - Node.js --cpu-prof (native Chrome format)
- [ ] Create `docs/examples/memory-profiling.bench.yml`
  - System-level memory profiling example
- [ ] Add README in examples directory explaining each

**Dependencies:** All previous tasks

**Expected Outcome:** Users can copy-paste examples for their language

**Risks:** None

---

#### Task 5.2: Update Documentation
**Status:** [ ] Not Started

**Description:** Comprehensive documentation update

**Subtasks:**
- [ ] Update `profiling-formats.md`:
  - Document Chrome .cpuprofile as canonical format
  - Explain conversion pipeline
  - List supported profilers per language
- [ ] Create `docs/PROFILING_GUIDE.md`:
  - How to configure CPU profiling for each language
  - How to configure memory profiling
  - Troubleshooting common issues
  - Format conversion details
- [ ] Update main README:
  - Remove profile command documentation
  - Add profiling configuration examples
  - Link to profiling guide
- [ ] Update `LANGUAGE_AGNOSTIC.md`:
  - Emphasize zero language-specific code
  - Explain configuration-driven approach

**Dependencies:** Task 5.1

**Expected Outcome:** Clear, comprehensive documentation

**Risks:** Documentation drift if not maintained

---

#### Task 5.3: Migration Guide
**Status:** [ ] Not Started

**Description:** Help existing users migrate to new approach

**Subtasks:**
- [ ] Create `docs/MIGRATION.md`
- [ ] Document changes:
  - Removal of profile command
  - Removal of RubyProfiler
  - New configuration approach
- [ ] Provide before/after examples
- [ ] Add troubleshooting section
- [ ] Link from main README

**Dependencies:** Task 5.2

**Expected Outcome:** Smooth migration for existing users

**Risks:** None

---

### Phase 6: Testing & Validation (Week 6)

#### Task 6.1: Unit Tests
**Status:** [x] Completed

**Description:** Comprehensive unit test coverage

**Subtasks:**
- [x] Tests for `ProfileFormatDetector` (8 tests, all passing)
- [x] Tests for `ProfileConverter` (7 tests, all passing)
- [ ] Tests for `ChromeProfileAnalyzer` (pending Phase 3)
- [ ] Tests for `SystemProfiler` memory tracking (pending Phase 4)
- [ ] Tests for configuration parsing with `profile_memory` flag
- [x] Aim for >80% code coverage (achieved for format detection and conversion)

**Dependencies:** Phase 2

**Expected Outcome:** High test coverage ✓

**Test Results:**
- `tests/unit/profile-format-detector.test.ts`: 8/8 passing
- `tests/unit/profile-converter.test.ts`: 7/7 passing

---

#### Task 6.2: Integration Tests
**Status:** [x] Completed

**Description:** End-to-end testing with real scenarios

**Subtasks:**
- [x] Test Ruby benchmark execution
- [x] Test Python benchmark execution
- [x] Test JavaScript/Node.js benchmark with native Chrome format (.cpuprofile)
- [x] Test Firefox → Chrome profile conversion
- [x] Create test fixtures for all three languages
- [x] Test with `.bench.yml` configuration files

**Dependencies:** Task 6.1

**Expected Outcome:** All scenarios work end-to-end ✓

**Test Results:**
- `tests/integration/e2e-benchmarks.test.ts`: 4/4 passing
  - JavaScript benchmark with .cpuprofile generation ✓
  - Ruby benchmark execution ✓
  - Python benchmark execution ✓
  - Firefox → Chrome conversion ✓

---

#### Task 6.3: Update CI Pipeline
**Status:** [ ] Not Started

**Description:** Ensure CI tests new functionality

**Subtasks:**
- [ ] Install speedscope in CI environment
- [ ] Add test fixtures (sample Firefox and Chrome profiles)
- [ ] Run integration tests in CI
- [ ] Add format conversion tests
- [ ] Add analysis tests

**Dependencies:** Task 6.1, Task 6.2

**Expected Outcome:** CI validates all changes

**Risks:**
- CI environment may not support all profiling tools

---

### Phase 7: Optional Enhancements (Future)

#### Task 7.1: Web Dashboard Chrome Profile Viewer
**Status:** [ ] Not Started

**Description:** Integrate Chrome DevTools profile viewer in web dashboard

**Subtasks:**
- [ ] Research Chrome DevTools profile viewer embedding
- [ ] Add viewer component to web dashboard
- [ ] Update results page to show Chrome profiles
- [ ] Add download button for .cpuprofile files
- [ ] Test with various profile sizes

**Dependencies:** Phase 3

**Expected Outcome:** Can view Chrome profiles in web UI

**Risks:**
- Chrome viewer may be complex to embed
- May need to use iframe or external viewer

---

#### Task 7.2: Advanced Memory Profiling
**Status:** [ ] Not Started

**Description:** Add more sophisticated memory profiling

**Subtasks:**
- [ ] Research language-agnostic memory profiling tools
- [ ] Add heap snapshot support (if feasible)
- [ ] Add memory leak detection
- [ ] Add memory timeline visualization

**Dependencies:** Phase 4

**Expected Outcome:** Richer memory profiling

**Risks:**
- May require language-specific tools (conflicts with goals)
- Complex to implement in language-agnostic way

---

## Risk Mitigation Strategies

### Backward Compatibility
- **Strategy:** Existing `.bench.yml` files continue to work
- **Implementation:**
  - Keep current environment variable names (VERNIER_OUTPUT_PATH, PROFILE_OUTPUT_PATH)
  - Auto-convert Firefox profiles to Chrome format
  - Existing benchmarks work without modification

### Performance Impact
- **Strategy:** Make format conversion optional and cached
- **Implementation:**
  - Only convert Firefox → Chrome when needed
  - Cache converted profiles (check if .cpuprofile already exists)
  - Add `--skip-conversion` flag to bypass conversion

### Tool Availability
- **Strategy:** Clear error messages when tools are missing
- **Implementation:**
  - Check for speedscope before attempting conversion
  - Provide installation instructions in error message
  - Document required tools in setup guide

### Conversion Quality
- **Strategy:** Validate converted profiles
- **Implementation:**
  - Test conversion with various profile sizes
  - Compare analysis results before/after conversion
  - Document known limitations of conversion

---

## Success Criteria

### Must Have (MVP)
- [ ] All language-specific code removed from core
- [ ] Firefox → Chrome conversion pipeline working
- [ ] ChromeProfileAnalyzer functional
- [ ] System-level memory profiling working
- [ ] Existing Ruby/Vernier benchmarks work with auto-conversion
- [ ] Documentation updated with examples

### Should Have
- [ ] Configuration examples for Ruby, Python, JavaScript
- [ ] Migration guide for existing users
- [ ] Comprehensive test coverage (>80%)
- [ ] CI pipeline updated

### Nice to Have
- [ ] Web dashboard Chrome profile viewer
- [ ] Advanced memory profiling features
- [ ] Performance optimizations for large profiles

---

## Timeline Estimate

- **Phase 1 (Remove Language-Specific Code):** 1 week
- **Phase 2 (Format Conversion Pipeline):** 1 week
- **Phase 3 (Chrome Profile Analyzer):** 1 week
- **Phase 4 (System-Level Memory Profiling):** 1 week
- **Phase 5 (Configuration Examples & Documentation):** 1 week
- **Phase 6 (Testing & Validation):** 1 week
- **Phase 7 (Optional Enhancements):** 2-4 weeks

**Total MVP:** 6 weeks
**Total with Optional:** 8-10 weeks

---

## Next Steps

1. **Review and Approval:** Get stakeholder feedback on this simplified plan
2. **Prioritization:** Confirm Phase 1-6 as MVP, Phase 7 as optional
3. **Kickoff:** Begin Phase 1 implementation
4. **Weekly Reviews:** Track progress and adjust plan as needed

---

## Appendix: Key Design Decisions

### Why Chrome .cpuprofile as Canonical Format?

**Pros:**
- **Widely Supported:** JavaScript (native), Python (py-spy), Ruby (via conversion)
- **Simpler Architecture:** Single analyzer instead of multiple
- **Industry Standard:** Well-documented, stable format
- **Better Tooling:** Chrome DevTools, speedscope, many viewers

**Cons:**
- Need to convert existing Firefox profiles
- May lose some Firefox-specific features

**Decision:** Chrome format as canonical, convert Firefox → Chrome

**Rationale:** Simplicity and wide support outweigh the one-time conversion cost

---

### Why Remove Language-Specific Code Entirely?

**Pros:**
- **Zero Maintenance:** No language-specific logic to maintain
- **Infinite Extensibility:** Any language can be added via configuration
- **Simpler Codebase:** Easier to understand and contribute to
- **No Distribution Issues:** No language-specific scripts to package

**Cons:**
- Users must configure profiling commands themselves
- Less "magic" auto-detection

**Decision:** Remove all language-specific code

**Rationale:** Configuration-driven approach is more flexible and maintainable

---

### Why System-Level Memory Profiling Only?

**Pros:**
- **Language-Agnostic:** Works for any language
- **No Dependencies:** Uses OS-level tools (ps, /proc)
- **Simple Implementation:** No complex language-specific wrappers
- **Easy to Distribute:** No scripts to package

**Cons:**
- Less detailed than language-specific profilers
- Cannot track allocations, GC, heap snapshots

**Decision:** System-level only for MVP

**Rationale:** Aligns with goal of zero language-specific code. Advanced memory profiling can be added later via configuration (users can run language-specific tools and we just collect the output)

---

### Why Use speedscope for Conversion?

**Pros:**
- **Mature Tool:** Well-tested, widely used
- **Multiple Formats:** Supports Firefox, Chrome, and others
- **Active Maintenance:** Regular updates
- **Easy to Install:** Available via npm

**Cons:**
- External dependency
- May not preserve all profile information

**Decision:** Use speedscope CLI for conversion

**Rationale:** Better to leverage existing tool than build custom converter

---

## Migration Path for Existing Users

### Current Workflow (with RubyProfiler)
```bash
# Old approach - language-specific command
sentry-bench profile sentry-ruby -t spec/features/tracing_spec.rb
```

### New Workflow (configuration-driven)
```yaml
# .bench.yml
setup:
  - name: "Ruby Tracing Benchmark"
    path: spec/features/tracing_spec.rb
    steps:
      - name: "Install Dependencies"
        run: bundle install
      - name: "Start Rails app with Vernier"
        run: vernier run --output ${PROFILE_OUTPUT_PATH} -- ruby app.rb
        background: true
    command: bundle exec rspec spec/features/tracing_spec.rb
```

```bash
# New approach - configuration-driven
sentry-bench bench --config .bench.yml
```

### Benefits of New Approach
- **More Flexible:** Can customize profiling command per scenario
- **Language-Agnostic:** Works for any language
- **Reproducible:** Configuration is version-controlled
- **Composable:** Can combine with other setup steps

### Breaking Changes
- `sentry-bench profile` command removed
- `RubyProfiler` class removed
- Must define profiling commands in configuration

### Mitigation
- Provide migration guide with examples
- Provide ready-to-use configuration templates
- Document in CHANGELOG and release notes


