#!/bin/bash

# Claude Initialization Settings
# Add this to your Claude settings.json or run manually

export CLAUDE_SESSION=1

# Auto-start IDE keep-alive for RunPod
if [ -f "/workspace/odv-platform/.claude/startup/auto-start.sh" ]; then
    /workspace/odv-platform/.claude/startup/auto-start.sh
fi