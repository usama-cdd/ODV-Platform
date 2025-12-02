#!/bin/bash
# Auto-sync NOW.md with CLAUDE.md
# This runs the sync hook automatically

echo "🔄 Starting NOW.md auto-sync..."

# Run the sync immediately
node /workspace/odv-platform/.claude/hooks/now-claude-sync.js

# Watch for changes and sync
while true; do
  # Check if NOW.md was modified in the last 60 seconds
  if find /workspace/odv-platform/docs/NOW.md -mmin -1 2>/dev/null | grep -q NOW.md; then
    echo "📝 NOW.md changed, syncing..."
    node /workspace/odv-platform/.claude/hooks/now-claude-sync.js
  fi

  # Wait 30 seconds before checking again
  sleep 30
done