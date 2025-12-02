#!/bin/bash

# Keep IDE Connection Alive on RunPod
# This script prevents the IDE connection from dropping due to inactivity

echo "🔄 Starting IDE keep-alive service..."

# Function to send keep-alive signal
keep_alive() {
    while true; do
        # Touch a timestamp file every 5 minutes
        touch /tmp/.ide-keepalive
        
        # Send a small request to VS Code server if running
        if pgrep -x "code-server" > /dev/null; then
            curl -s http://localhost:8080/healthz > /dev/null 2>&1
        fi
        
        # Log activity
        echo "[$(date '+%Y-%m-%d %H:%M:%S')] Keep-alive signal sent"
        
        # Wait 5 minutes before next ping
        sleep 300
    done
}

# Run in background
keep_alive &
KEEPALIVE_PID=$!

echo "✅ Keep-alive started (PID: $KEEPALIVE_PID)"
echo "To stop: kill $KEEPALIVE_PID"

# Save PID for later termination
echo $KEEPALIVE_PID > /tmp/.ide-keepalive.pid