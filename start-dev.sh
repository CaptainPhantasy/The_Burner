#!/bin/bash
# Floyd Mobile PWA Startup Script
# Ensures the mobile PWA runs on port 8765 for the ngrok tunnel

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "Starting Floyd Mobile PWA..."
echo "Directory: $SCRIPT_DIR"
echo "Port: 8765"
echo "Ngrok tunnel: (configure your own ngrok domain)"
echo ""

# Kill any existing process on port 8765
EXISTING_PID=$(lsof -ti:8765 2>/dev/null || true)
if [ -n "$EXISTING_PID" ]; then
    echo "Killing existing process on port 8765 (PID: $EXISTING_PID)"
    kill "$EXISTING_PID" 2>/dev/null || true
    sleep 1
fi

# Start the dev server
npm run dev
