# Unified Profiling Format Strategy for Sentry Bench Tool

## Goal
Design a low-maintenance, unified strategy for collecting, storing, and comparing performance and memory profiling results across Ruby, Python, Elixir, and JavaScript SDKs. Prioritize real profiler outputs and minimize custom code/conversions in the bench tool itself.

## Current Landscape
- **Ruby/Python:** Tools (Vernier, py-spy, vmprof) can natively generate [Firefox profiler JSON format].
- **JavaScript:** Ecosystem primarily uses [Chrome DevTools .cpuprofile format] for CPU profiling.
- **Elixir:** Profiling ecosystem is limited, but most tools are oriented toward Erlang's built-in tools or outputs not native to Firefox/Chrome formats.
- **Memory Profiling:** Each language has unique tools and formats, few are unified or compatible with browser profiling UIs.

## Core Recommendations
### 1. **Canonical Format: Chrome DevTools .cpuprofile**
- **Adopt Chrome DevTools .cpuprofile format as the canonical profiling format.**
    - Well supported in JavaScript, decent ecosystem for conversion/viewing in Python (py-spy, speedscope), potential for conversion in Ruby.
    - Less conversion work is required compared to forcing Firefox profiler format on all languages.
    - Most community tooling and flame graph viewers (e.g. speedscope, Chrome DevTools) support .cpuprofile directly or via minor conversion.

### 2. **Profiling Data Pipeline**
- **Each SDK should produce its profiler output in its native format.**
- **For CPU profiling:**
    - **JavaScript:** Use Node.js v8-profiler / Inspector API to generate .cpuprofile.
    - **Python:** Use py-spy, speedscope, or similar with speedscope (can convert to .cpuprofile via speedscope).
    - **Ruby:** Use Vernier or stackprof; convert Firefox format to .cpuprofile via speedscope if necessary (using speedscope's import/export).
    - **Elixir:** Use Erlang's observer_cli, eprof, or similar; consider conversions via speedscope if relevant.
- **For memory profiling:**
    - Use language-native formats; record summary metrics (peak, average, allocation counts) in a simple JSON schema for bench tool aggregation.

### 3. **Format Conversion (If Needed, Keep Minimal)**
- **Minimize conversions in the bench tool itself:**
    - Rely on external tools (like speedscope CLI) for any required conversions.
    - Document best practices for converting Firefox profiler JSON to .cpuprofile using speedscope CLI.
    - Make .cpuprofile the "exchange format" for all canonical comparisons and UI visualization.
- **Optional:** Provide example scripts for teams to automate conversion from Firefox to .cpuprofile using speedscope:
```bash
speedscope import firefox-profile.json --out cpu-profile.cpuprofile
```

### 4. **Unified JSON Aggregation Format for Metrics**
- For comparison/reporting, define a simple schema for memory and performance metrics:
```json
{
  "sdk": "python",
  "version": "x.y.z",
  "test": "error_capture",
  "cpu_profile": "/path/to/cpuprofile.json",
  "memory_stats": {
    "peak_mb": 45.2,
    "average_mb": 38.7,
    "allocations": 12345,
    "gc_cycles": 3
  }
}
```

## Tooling and Automation
- Make speedscope CLI a required external dependency for format conversion (where needed), not embedded maintenance code.
- Bench tool should only need to:
    - Discover profiler output and run external conversion, if required (documented, not re-implemented).
    - Aggregate results in above unified report schema.
    - Visualize/report .cpuprofile/flamegraph data using speedscope/Chrome DevTools UI integrations and memory stats in-table/chart.

## Summary Table
| SDK         | Native Profiler | Canonical Output | Notes                |
|-------------|-----------------|------------------|----------------------|
| Ruby        | Vernier/Stackprof | Firefox JSON → .cpuprofile | Use speedscope for conversion |
| Python      | py-spy/speedscope | speedscope(.cpuprofile) | Natively supported |
| JavaScript  | v8-profiler/Inspector | .cpuprofile      | Native format |
| Elixir      | eprof/observer_cli | Speedscope/cpuprofile?    | Conversion may require speedscope |

## Memory Profiling Caveats
- Memory profiling outputs are less standardized. For these, aggregate key summary stats in unified JSON, and store original profiler output for deeper analysis.
- For SDKs: document which memory profiler to run and how to collect summary metrics for bench tool ingestion.

## Benefits
- **Minimal code in bench tool, no custom converters maintained.**
- **Clear process for SDK owners: native profiler output, optional conversion via speedscope, unified schema for memory metrics.**
- **Future extensibility:** Easy to add new languages as long as they can output .cpuprofile or convert via speedscope ecosystem.

## Action Items
- Document conversion process for each SDK where necessary.
- Make speedscope CLI a documented dependency.
- Update the bench tool to expect unified schema and to visually integrate with flamegraph viewers using cpuprofile format.
