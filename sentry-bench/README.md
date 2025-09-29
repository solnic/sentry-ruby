# Sentry Bench

**Language-agnostic** performance profiling and benchmarking tool for Sentry SDKs with CLI and web dashboard.

## Features

- **Language-Agnostic**: Works with any SDK/language through configuration-driven commands
- **CPU Profiling**: Support for any profiling tool (Vernier, perf, etc.) via Firefox profile format
- **Memory Measurement**: Configurable memory tracking and GC stats collection
- **Multi-Version Benchmarking**: Compare performance across SDK versions
- **Web Dashboard**: Visualize and compare benchmark results
- **Flexible Configuration**: Define benchmarks using simple YAML configuration

## Documentation

- **[Language-Agnostic Design](./LANGUAGE_AGNOSTIC.md)** - How sentry-bench works with any language/SDK
- **[Memory Profiling](./MEMORY_PROFILING.md)** - Detailed memory measurement documentation
- **[Quick Start](./QUICKSTART.md)** - Get started quickly with development mode

## Quick Start

### Development Mode (Recommended)

**Web Dashboard (with hot reload):**
```bash
# Using the helper script (sets workspace automatically)
./dev.sh

# Or manually with custom workspace
WORKSPACE=/path/to/workspace npm run dev:web
```

The web app will be available at:
- **Local:** http://localhost:3000
- **Network:** http://192.168.x.x:3000 (shown in terminal)

**CLI Development:**
```bash
# Watch mode - auto-compiles TypeScript on changes
npm run dev

# In another terminal, run CLI commands
node dist/cli/index.js bench
```

### Running CLI Commands (No Build Required!)

**Option 1: Using the wrapper script (Easiest)**
```bash
# Run benchmarks directly from TypeScript source
./bench.sh bench --workspace /workspace/sentry

# Run specific versions
./bench.sh bench --versions "5.27.1 5.26.0"

# Custom output directory
./bench.sh bench --output ./custom-results

# Any other command
./bench.sh profile <repo> -t <test>
./bench.sh serve --port 3000
```

**Option 2: Using npm scripts**
```bash
# Run benchmarks
npm run bench -- --workspace /workspace/sentry

# Run profile command
npm run profile -- <repo> -t <test>

# Run serve command
npm run serve -- --port 3000
```

**Option 3: Using tsx directly**
```bash
npx tsx src/cli/index.ts bench --workspace /workspace/sentry
```

**Option 4: Using compiled version (requires build)**
```bash
npm run build:cli
node dist/cli/index.js bench --workspace /workspace/sentry
```

### Building for Production

```bash
# Build everything (CLI + Web)
npm run build

# Build only CLI
npm run build:cli

# Build only Web
npm run build:web
```

## Configuration

### .bench.yml

Create a `.bench.yml` file to define your benchmarks. Sentry-bench is **language-agnostic** - it works with any SDK by running the commands you specify.

```yaml
repository: https://github.com/your-org/your-sdk.git

sdk:
  name: "your-sdk-name"      # Used in reports and analysis
  language: "your-language"  # Optional metadata

setup:
  - path: path/to/benchmark/script
    filter: "YourSDK::"  # Optional: Filter profile results to show only matching functions
    steps:
      - name: "Install Dependencies"
        run: npm install  # Or bundle install, pip install, etc.

      - name: "Start Application with Profiler"
        run: your-profiler --output-dir ${PROFILE_OUTPUT_PATH} -- your-app
        background: true
        healthCheck:
          - "http://localhost:4000/health"

    command: "your-test-command {path}"
```

### Environment Variables

**Available in your commands:**
- `PROFILE_OUTPUT_PATH` - Where profiling tools should write output files
- `SDK_PATH` - Path to the SDK repository (relative to workspace)
- `SENTRY_BENCH_ROOT` - Path to sentry-bench installation

**Configuration:**
- `WORKSPACE` - Path to workspace directory (default: current directory)
  - Results are read from `$WORKSPACE/results/`
  - SDKs are cloned to `$WORKSPACE/sdks/`

## Features

### Filter Support

The `filter` option in `.bench.yml` works at two levels:

1. **Profile Level:** Removes profiles that don't contain any matching functions
2. **Function Level:** Shows only functions matching the filter in results

Example: `filter: "Sentry::Rails"` will show only Sentry::Rails-related functions in the dashboard.

### Dashboard Features

- ✅ View aggregated metrics across all profiles
- ✅ Filter results by function/module names
- ✅ Compare multiple SDK versions
- ✅ Detailed Firefox profiler analysis
- ✅ GC pause analysis
- ✅ Thread activity metrics
- ✅ Performance hotspots

## Architecture

```
sentry-bench/
├── src/
│   ├── cli/           # CLI commands (TypeScript)
│   ├── core/          # Profiling engines
│   ├── types/         # Type definitions
│   ├── utils/         # Utilities
│   ├── routes/        # SvelteKit routes (web app)
│   └── lib/           # Svelte components
├── dist/              # Compiled output
├── .bench.yml         # Benchmark configuration
└── dev.sh             # Development helper script
```

## Docker Usage

The web app is configured to work in Docker containers with `--host` enabled by default.

Access from host machine:
```bash
# The network URL will be shown in terminal
http://192.168.x.x:3000
```

## Troubleshooting

### "No results found"

Make sure:
1. You've run benchmarks: `node dist/cli/index.js bench`
2. Results are in `$WORKSPACE/results/`
3. The `WORKSPACE` environment variable is set correctly

### "undefined" values in dashboard

This was fixed in the latest version. Make sure you:
1. Rebuild: `npm run build:cli`
2. Re-run benchmarks to generate new analysis files

### Filter not working

The filter now works on profile content, not filenames. It filters:
- Function names (e.g., `Sentry::Rails::Engine`)
- File names (e.g., `sentry-rails/lib/sentry/rails.rb`)

## Development Workflow

### **Web App Development**

1. **Start web app in dev mode:**
   ```bash
   ./dev.sh
   ```

2. **Make changes to Svelte components** in `src/routes/` or `src/lib/`
   - Changes auto-reload in browser
   - No build step needed!

3. **View results** at http://localhost:3000

### **CLI Development**

**No build required!** Use `tsx` to run TypeScript directly:

1. **Make changes** to files in `src/cli/` or `src/core/`

2. **Test immediately:**
   ```bash
   ./bench.sh bench
   ```

3. **See changes instantly** - no compilation needed!

### **Full Development Setup**

Run both web app and CLI in dev mode:

```bash
# Terminal 1: Web app with hot reload
./dev.sh

# Terminal 2: Run CLI commands directly from source
./bench.sh bench

# Make changes to any file and test immediately!
```

## Commands Reference

### **Development Commands (No Build Required)**

| Command | Description |
|---------|-------------|
| `./bench.sh <command>` | Run any CLI command from TypeScript source |
| `./bench.sh bench` | Run benchmarks directly from source |
| `./dev.sh` | Start web app in dev mode with workspace |
| `npm run bench` | Run benchmarks via npm |
| `npm run dev:web` | Start web app in dev mode with hot reload |

### **Build Commands**

| Command | Description |
|---------|-------------|
| `npm run build` | Build everything (CLI + Web) |
| `npm run build:cli` | Build only CLI to `dist/` |
| `npm run build:web` | Build only web app |
| `npm run preview` | Preview production build |
| `npm run clean` | Clean build artifacts |

### **Testing Commands**

| Command | Description |
|---------|-------------|
| `npm test` | Run tests in watch mode |
| `npm run test:run` | Run tests once (CI mode) |
| `npm run test:ui` | Run tests with UI |

See [tests/README.md](./tests/README.md) for more information about the test suite.

### **Other Commands**

| Command | Description |
|---------|-------------|
| `npm run dev` | Watch TypeScript files (for manual compilation) |

## Testing

Sentry-bench includes a comprehensive test suite using Vitest. The tests cover:

- Configuration loading and validation
- Command interpolation and variable substitution
- Path resolution (glob patterns, dual-location support)
- Matrix expansion
- Benchmark execution
- Environment variable handling

**Run tests:**
```bash
# Watch mode (recommended for development)
npm test

# Run once (CI mode)
npm run test:run

# With UI
npm run test:ui
```

See [tests/README.md](./tests/README.md) for detailed testing documentation.

## License

MIT

