# Claude Session Continuity System

## 🎯 Purpose
Ensures Claude Code CLI always knows the current project state across sessions.

## 📁 Key Files

### 1. `/workspace/odv-platform/CLAUDE.md` 
**Primary AI Context File** - Read this FIRST at session start
- Current focus and active work items
- Key project information
- Session notes
- Auto-loading instructions

### 2. `/workspace/odv-platform/docs/NOW.md`
**Human-Readable Development Focus**
- Strategic priorities
- Success metrics  
- Current achievements
- Maintained by pre-task hooks

### 3. `.claude/session/last-state.json`
**Technical Session State**
- Timestamp and git info
- Active/completed/pending tasks
- Project state metrics
- Recent file access

### 4. `.claude/hooks/`
**Automatic Context Loading**
- `pre-task-hook.js` - Runs before each task
- `now-maintenance-system.js` - Keeps NOW.md current
- `session-context-loader.js` - Loads context at startup

## 🚀 How It Works

### At Session Start:
1. Claude reads `CLAUDE.md` for immediate context
2. Pre-task hooks load additional context
3. Session state is checked for recent work
4. Git status is verified

### During Work:
1. Use `TodoWrite` tool to track tasks
2. Session state auto-updates
3. NOW.md maintained by hooks
4. Context stays current

### At Session End:
1. Update `CLAUDE.md` with session notes
2. Session state saves automatically
3. Important changes documented

## 💡 Best Practices

### For Humans:
- Keep `CLAUDE.md` updated with major changes
- Review `docs/NOW.md` weekly
- Commit session state changes

### For Claude:
- **ALWAYS** read `CLAUDE.md` first
- Use `TodoWrite` proactively
- Update session notes before ending
- Check git status regularly

## 🔧 Manual Commands

```bash
# ⭐ START EACH SESSION WITH THIS:
bash /workspace/odv-platform/.claude/hooks/auto-sync.sh &

# Check session state
cat .claude/session/last-state.json | jq '.'

# Update NOW.md manually
node .claude/hooks/now-maintenance-system.js

# Sync NOW.md to CLAUDE.md manually
node .claude/hooks/now-claude-sync.js

# Load context manually
node .claude/hooks/session-context-loader.js

# View current context
cat CLAUDE.md
```

## 🚀 Session Startup - PM2 AUTOMATED! ✅

**NOW.md sync is now managed by PM2 and persists across sessions!**

### Check PM2 Status:
```bash
# Check if NOW sync is running:
pm2 status now-watcher

# If not running, resurrect saved processes:
pm2 resurrect
```

### Manual PM2 Commands:
```bash
# Start the sync processes
pm2 start /workspace/odv-platform/.claude/hooks/ecosystem.config.js

# Stop sync
pm2 stop now-watcher now-sync

# Restart sync
pm2 restart now-watcher

# View logs
pm2 logs now-watcher --lines 10
```

### How It Works:
1. **now-watcher** - Monitors NOW.md for changes (checks every 30 seconds)
2. **now-sync** - Runs sync every minute via cron
3. **PM2 persists** - Saved config survives restarts
4. **Auto-restart** - PM2 will restart processes if they crash

## 📊 System Components

```
Session Continuity System
├── Context Files
│   ├── CLAUDE.md (AI instructions)
│   ├── docs/NOW.md (dev focus)
│   └── .claude/session/*.json (state)
├── Hooks (automatic)
│   ├── pre-task-hook.js
│   ├── now-maintenance-system.js
│   └── session-context-loader.js
└── Services
    ├── MCP Servers (ruv-swarm, etc)
    └── Serena (code intelligence)
```

## 🎯 Key Innovation

This system ensures:
- **No lost context** between sessions
- **Automatic state tracking** 
- **Clear priorities** always visible
- **Seamless handoffs** between sessions

---
*System implemented: 2025-08-26*