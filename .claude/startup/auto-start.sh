#!/bin/bash

# Claude Auto-Start Script for RunPod
# This runs when Claude session starts

echo "🚀 Claude Session Initializing..."

# 1. Check if we're in RunPod
if [ -n "$RUNPOD_POD_ID" ] || [ -n "$RUNPOD" ] || [ -d "/workspace/runpod" ]; then
    echo "📍 RunPod environment detected"
    
    # 2. Start IDE keep-alive if not already running
    KEEPALIVE_PID_FILE="/tmp/.ide-keepalive.pid"
    if [ -f "$KEEPALIVE_PID_FILE" ]; then
        PID=$(cat "$KEEPALIVE_PID_FILE")
        if ps -p "$PID" > /dev/null 2>&1; then
            echo "✅ IDE keep-alive already running (PID: $PID)"
        else
            echo "🔄 Starting IDE keep-alive..."
            /workspace/odv-platform/.claude/scripts/keep-ide-alive.sh
        fi
    else
        echo "🔄 Starting IDE keep-alive..."
        /workspace/odv-platform/.claude/scripts/keep-ide-alive.sh
    fi
fi

# 3. Load session context
if [ -f "/workspace/odv-platform/CLAUDE.md" ]; then
    echo "📋 Session context loaded from CLAUDE.md"
fi

# 4. Show current status
echo "📊 Current Status:"
echo "  Branch: $(git branch --show-current 2>/dev/null || echo 'unknown')"
echo "  Directory: $(pwd)"
echo "  Time: $(date '+%Y-%m-%d %H:%M:%S')"

echo "✅ Claude session ready!"