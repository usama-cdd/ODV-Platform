# Claude Hooks System - Enhanced Task Management

This directory contains hooks that integrate task management, context engineering, and code quality systems for Claude sessions.

## 🚀 Primary Hooks (New System)

### enhanced-pre-task-hook.js (MAIN ORCHESTRATOR)
**Trigger**: On every user prompt submission  
**Purpose**: Unified orchestrator for all pre-task validation

#### Features:
- **Task Management**: Integrates with `prompts/` folder system
- **Active Task Matching**: Matches requests to existing tasks
- **Stale Detection**: Finds stale tasks (>7 days) and stale files
- **AI Strategy Validation**: Ensures alignment with official AI architecture
- **Conflict Prevention**: Detects potential conflicts with parallel work
- **NOW.md Sync**: Automatically updates task status in NOW.md

#### What It Checks:
1. Active tasks in `prompts/active/` (max 5)
2. Blocked tasks waiting on dependencies
3. Stale tasks needing attention
4. Duplicate services and redundant files
5. AI strategy alignment (no "Avengers" naming)
6. Potential conflicts with other active work

### task-management-hook.js
**Purpose**: Manages the systematic task flow through prompts/ folders

#### Features:
- **Task Lifecycle**: active → completed, blocked → active
- **Automatic Sync**: Updates NOW.md with current task status
- **Stale Detection**: Flags tasks older than 7 days
- **Cleanup Tracking**: Identifies files marked for removal in completed tasks
- **Task Suggestions**: Suggests creating new task prompts when needed

#### Folder Structure Managed:
```
prompts/
├── active/          # Current work (max 5 tasks)
├── blocked/         # Waiting on dependencies
├── completed/       # Finished with timestamps
├── backlog/         # Future from ROADMAP
└── templates/       # Reusable templates
```

### now-maintenance-system.js
**Purpose**: Keeps NOW.md current and archives stale content

#### Features:
- Archives sections older than 7 days
- Maintains maximum 10 sections
- Creates timestamped archives
- Updates current development status

## 📋 Configuration

### Hook Setup in `.claude/settings.local.json`:
```json
{
  "UserPromptSubmit": [
    {
      "hooks": [
        {
          "type": "command",
          "command": "node /workspace/odv-platform/.claude/hooks/enhanced-pre-task-hook.js \"$CLAUDE_USER_MESSAGE\"",
          "timeout": 30
        }
      ]
    }
  ]
}
```

## 🔄 Task Flow Integration

### How Tasks Move Through The System:

1. **ROADMAP.md** → Strategic items become backlog prompts
2. **prompts/backlog/** → Move to active when ready
3. **prompts/active/** → Current work (synced with NOW.md)
4. **prompts/completed/** → Archived with completion date
5. **prompts/blocked/** → Waiting, then back to active

### Automatic Updates:
- NOW.md shows current active/blocked tasks
- Completed tasks trigger cleanup of marked files
- Stale tasks get flagged for review
- ROADMAP progress tracked automatically

## 🎯 Benefits of New System

1. **Never Lose Tasks**: Everything tracked from creation to completion
2. **Prevent Stale Code**: Cleanup built into task completion
3. **Automatic Documentation**: NOW.md always current
4. **Conflict Prevention**: Clear dependencies and parallel work tracking
5. **Historical Context**: Completed tasks become documentation
6. **Systematic Progress**: Clear path from strategy to execution

## 🔧 Troubleshooting

### Hook Not Running
- Verify absolute paths in settings.local.json
- Check hook files have execute permissions
- Review timeout settings (30 seconds recommended)

### Tasks Not Syncing
- Ensure prompts/ folder structure exists
- Check write permissions on NOW.md
- Verify task files follow naming convention

### Stale Files Not Detected
- Check stale detection patterns in enhanced-pre-task-hook.js
- Review duplicate service detection logic
- Ensure proper file paths in search

## 📊 Hook Output Example

```
🚀 Enhanced Pre-Task Hook System Active
📋 Task: Create AI agent config files

📋 Checking task management system...
📊 Active Tasks: 2/5
✅ Matched to active task: ai-agent-configs

📋 NOW.md Maintenance System Active
✅ NOW.md synchronized with active tasks

🔍 Checking for stale/redundant files...
   Stale files detected:
   - services/ValetPayoutService.old (old file)
   - bricksOS/ai-agents/AvengersDashboard.jsx (old AI naming)

🤖 Validating AI strategy alignment...
   ✅ Aligns with official AI strategy

================================================================================
📊 PRE-TASK ANALYSIS SUMMARY
================================================================================
📋 Matched Task: ai-agent-configs
✅ Active Tasks: 2/5
⏸️  Blocked Tasks: 1
🗑️  Stale Files: 2

💡 RECOMMENDATIONS:
   - Review and remove redundant files as part of task completion
   - Complete or archive stale tasks before starting new ones

🚦 PROCEED: ✅ YES
================================================================================
```

## 🚀 Getting Started

1. **Create a new task**: Copy template from `prompts/templates/`
2. **Move to active**: Place in `prompts/active/` (max 5)
3. **Work on task**: Hook will match your requests to the task
4. **Complete task**: Move to `prompts/completed/` with date
5. **Clean up**: Remove files marked in completion checklist

The system automatically maintains documentation and prevents technical debt accumulation.