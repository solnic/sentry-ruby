#!/bin/bash
# Wrapper script to run sentry-bench CLI commands directly from TypeScript source
# No compilation needed - uses tsx to execute TypeScript on the fly

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Save the original working directory
ORIGINAL_CWD="$(pwd)"
export ORIGINAL_CWD

# Default workspace to parent directory
WORKSPACE="${WORKSPACE:-/workspace/sentry}"

# Export workspace for the CLI
export WORKSPACE

# Run the CLI with tsx from node_modules, passing all arguments
# Change to script directory to find node_modules, but pass original CWD via env var
cd "$SCRIPT_DIR" && npx tsx src/cli/index.ts "$@"

