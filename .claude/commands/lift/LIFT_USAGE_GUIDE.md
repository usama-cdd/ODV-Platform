# 🚀 LIFT System Usage Guide

## Quick Start

The LIFT system is now fully operational and has detected **338 runtime errors** across **10 bricks** in odv-miracles.

### Immediate Actions

```bash
# Check current status
./lift --status

# Start automated fixing (recommended)
./lift

# Focus on highest priority brick  
./lift --brick finance        # 117 errors - highest priority

# Analyze without fixing
./lift --analyze
```

## Current Error Breakdown

Based on latest analysis:

1. **finance**: 117 errors (🚨 Critical - should be 0)
2. **assignments**: 100 errors (🚨 Critical)  
3. **valets**: 35 errors
4. **badges**: 28 errors
5. **clients**: 16 errors
6. **services**: 11 errors
7. **parkology**: 10 errors
8. **notifications**: 8 errors

**Note**: Voice brick excluded (React Native only)

## How LIFT Works

### 1. Error Discovery
- Runs `npm run dev` in odv-miracles
- Captures and parses all runtime errors
- Excludes voice brick automatically
- Categorizes by brick and error type

### 2. Intelligent Prioritization
- Critical bricks first (assignments, valets, clients, finance)
- Higher error counts get priority
- Complex architectural issues flagged

### 3. Systematic Processing
- One brick at a time until completely clean
- File-by-file analysis within each brick
- Quick fixes applied automatically
- Manual tasks created for complex issues

### 4. Validation & Progress
- Real-time error count tracking
- Brick completion certification
- Progress documentation
- State persistence across sessions

## Key Files Created

```
📁 .claude/commands/lift/
├── lift.md                    # System documentation
├── enhance-lift.md           # Claude agent instructions  
├── error-analyzer.js         # Error parsing & categorization
├── status-reporter.js        # Progress reporting
├── brick-selector.js         # Priority selection logic
├── brick-processor.js        # File-by-file processing
├── lift-state.json          # Current session state
├── lift.log                 # Processing logs
├── manual-tasks.md          # Complex fixes requiring intervention
└── LIFT_USAGE_GUIDE.md      # This guide
```

## Integration with Existing Workflow

### Complements PROOF System
- **PROOF**: Static analysis (ESLint, syntax)
- **LIFT**: Runtime error analysis (`npm run dev`)
- Both systems work together for complete coverage

### Claude Session Integration
- LIFT state persists across sessions
- Integrates with pre-task hooks
- Updates NOW.md automatically
- Maintains CLAUDE.md context

## Success Metrics

### Current State
- **338 errors detected** (accurate runtime analysis)
- **10 bricks affected** (focused scope)
- **0 bricks completed** (starting point)

### Target State  
- **0 errors** in `npm run dev`
- **All 10 bricks certified clean**
- **Production-ready codebase**

## Advanced Usage

### Manual Intervention
When LIFT detects complex issues:

```bash
# Check manual tasks
cat .claude/commands/lift/manual-tasks.md

# Get detailed brick info
./lift --status --brick assignments

# Process specific files with Claude Code
# (Use enhance-lift.md agent instructions)
```

### Integration Commands
```bash
# Combine with PROOF system
./lift && ./proof --validate

# Update project documentation
./lift --status >> docs/NOW.md

# Create git checkpoint
git add -A && git commit -m "LIFT: Fix brick errors $(date)"
```

## Error Pattern Recognition

LIFT automatically detects and categorizes:

- **Syntax Errors**: Missing parentheses, semicolons, braces
- **Control Flow**: Malformed try/catch/finally blocks
- **Module Errors**: Import/export issues  
- **Architecture Issues**: Component/hook problems

## Best Practices

### Daily Workflow
1. Start with `./lift --status` 
2. Run `./lift` to process highest priority brick
3. Review manual tasks if any complex issues found
4. Validate with `npm run dev` in odv-miracles
5. Commit clean bricks with descriptive messages

### Crisis Mode (Many Errors)
1. Focus on **one brick at a time** using `./lift --brick <name>`
2. Don't move to next brick until current is 100% clean
3. Document all architectural improvements made
4. Test thoroughly after each brick completion

### Success Validation
The LIFT system achieves success when:
- `npm run dev` runs without errors in odv-miracles
- All targeted bricks marked as completed
- No voice brick interference (correctly excluded)
- Ready for production deployment

---

**🚀 LIFT System: Live Iteration Fix Targeting**  
*Intelligent runtime error resolution for ODV Platform*