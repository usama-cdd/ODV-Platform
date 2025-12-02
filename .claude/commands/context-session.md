# Load Full Session Context

**Purpose:** Quickly understand where we left off and what's next

## Context Loading Sequence

1. **Current Focus** - Read `/docs/NOW.md` (current work, recently updated)
2. **MVP Requirements** - Read `/docs/MVP.md` (assignment lifecycle, 80% complete)
3. **Business Context** - Read `/docs/ROADMAP.md` (priorities, $105k/year savings)
4. **Knowledge Graph** - Query Memory MCP for recent decisions and patterns
5. **Recent Work** - Check latest journal in `/docs/journal/` for session summary

## Memory MCP Queries

Run these to get project knowledge:
```
mcp__memory__search_nodes("Assignment Lifecycle")
mcp__memory__search_nodes("migration")
mcp__memory__search_nodes("Business Critical Path")
```

## Output Format

Provide a concise summary:
- **Where we left off:** [Last completed milestone]
- **Current blockers:** [What's preventing progress]
- **Next action:** [Single highest priority task]
- **Context window:** [Current token usage vs budget]

## Usage

Type `/context-session` at start of any Claude Code session to get oriented.
