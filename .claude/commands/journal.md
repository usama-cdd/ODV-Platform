---
name: journal
description: Create a timestamped journal entry from current session work
---

You are helping document the current development session into a structured journal entry.

## Task
Create a new journal entry in `/docs/journal/` with today's date and work summary.

## Instructions

1. **Analyze this session** - Review the conversation and identify:
   - What was accomplished
   - Key decisions made
   - Problems solved
   - Code changes made
   - Configuration updates
   - Next steps identified

2. **Generate filename** - Format: `YYYY-MM-DD-brief-topic-description.md`
   - Example: `2025-10-10-cloudflare-tunnel-gseat-setup.md`

3. **Create structured journal entry** with these sections:

```markdown
# [DATE]: [Title - What Was Accomplished]

**Date:** [Full date]
**Session Focus:** [1-2 sentence summary]
**Branch:** [Current git branch]
**Duration:** [Approximate time]

---

## 🎯 Objectives
- [ ] Objective 1
- [ ] Objective 2

## ✅ Completed
- Accomplishment 1
- Accomplishment 2

## 🔧 Technical Changes

### Files Modified
- `path/to/file.js` - Description of changes
- `path/to/config.yml` - What was configured

### Commands Run
```bash
command 1
command 2
```

### Configuration Updates
- Setting 1: value
- Setting 2: value

## 🐛 Issues Resolved
1. **Problem:** Description
   **Solution:** How it was fixed

2. **Problem:** Description
   **Solution:** How it was fixed

## 💡 Key Learnings
- Learning 1
- Learning 2

## 📊 Results
- Metric 1: value
- Metric 2: value

## 🚀 Next Steps
- [ ] Task 1
- [ ] Task 2

---

**Status:** [Complete/In Progress/Blocked]
**Follow-up Required:** [Yes/No - What needs attention]
```

4. **Write the file** using the Write tool to `/docs/journal/[generated-filename].md`

5. **Confirm creation** - Tell the user:
   - Where the journal was saved
   - Suggest they can edit it for any additional context
   - Highlight any follow-up tasks that should be tracked

## Guidelines
- Be concise but comprehensive
- Focus on "what" and "why", not just "how"
- Include specific file paths, URLs, and commands
- Note any blockers or follow-up items
- If this session solved a previous session's blocker, reference that journal entry
