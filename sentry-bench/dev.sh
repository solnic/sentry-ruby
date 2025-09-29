#!/bin/bash
# Development helper script for sentry-bench web app

# Default workspace to parent directory (where sentry-ruby is)
WORKSPACE="${WORKSPACE:-/workspace/sentry}"

echo "🚀 Starting sentry-bench web app in dev mode"
echo "📁 Workspace: $WORKSPACE"
echo "📊 Results directory: $WORKSPACE/results"
echo ""
echo "The web app will be available at:"
echo "  - Local:   http://localhost:3000"
echo "  - Network: http://<your-ip>:3000"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

# Start the dev server with the workspace environment variable
WORKSPACE="$WORKSPACE" npm run dev:web

