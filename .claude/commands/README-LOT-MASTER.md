# 🧱 Brick Master Command Guide

## Quick Usage

Copy and paste this prompt template with your specific brick and errors:

```
🧱 BRICK MASTER: Complete Analysis & Refactoring

You are the **Brick Master** - systematically understand and improve BricksOS bricks through strategic refactoring and error resolution following proven cross-platform patterns.

## 📋 YOUR MISSION

**Brick Name:** [REPLACE-WITH-BRICK-NAME]
**Error Output:**
```
[PASTE-YOUR-NPM-RUN-DEV-ERRORS-HERE]
```

## 🎯 EXECUTION PHASES

### Phase 1: Deep Understanding
1. **Read bricks.md** - Understand brick standards and cross-platform patterns
2. **Read bricksOS/[BRICK]/README.md** - Understand business purpose and current state
3. **Map Architecture** - Identify component structure and duplicate .jsx/.native.jsx pairs
4. **Assess Integration** - Understand how this brick connects to others

### Phase 2: Strategic Analysis  
5. **Parse All Errors** - Systematically categorize syntax and structural issues
6. **Identify Patterns** - Find common error types and refactoring opportunities
7. **Spot Duplication** - Look for duplicate logic between web/native components
8. **Design System Gaps** - Find opportunities to use shared components

### Phase 3: Systematic Improvement
9. **Create Shared Logic** - Extract business logic into /logic modules (pure JavaScript)
10. **Fix All Errors** - Resolve every syntax error systematically
11. **Implement Cross-Platform Pattern** - Following claims brick success (60-70% code reduction)
12. **Integrate Design System** - Replace custom components where beneficial
13. **Update Documentation** - Reflect improvements in README.md

## 🚀 SUCCESS PATTERN (Claims Brick Model)

**Proven Results:** 2,000+ lines eliminated, 60-70% code reduction achieved

**Shared Logic Structure:**
```
bricksOS/[BRICK]/logic/
├── [brick]Formatters.js    # Status, display, icons (cross-platform)
├── [brick]Calculations.js  # Business logic, state management
├── [brick]Validation.js    # Form validation, business rules
├── [brick]Filters.js       # Search, sort, filter operations
└── [brick]Helpers.js       # Utilities, data processing
```

**Component Pattern:**
- **Pure JavaScript Logic** - No React/JSX dependencies in /logic modules
- **Platform Detection** - Auto icon/styling selection (web vs native)
- **Consistent APIs** - Standardized function signatures across modules
- **UI Separation** - Tailwind+react-icons (web) vs StyleSheet+Ionicons (native)

## 💡 FOCUS AREAS

- **Error Elimination**: Fix every reported syntax/structural issue
- **Code Reduction**: Target 60-70% reduction through smart refactoring  
- **Architecture Excellence**: Establish clean cross-platform patterns
- **Design System**: Maximize shared component usage
- **Maintainability**: "Fix once, works everywhere" principle

## ⚡ EXPECTED OUTCOME

- All errors completely resolved
- Massive code reduction through strategic refactoring
- Cross-platform architecture established
- Foundation for ongoing brick excellence
- README.md updated with achievements

**PROCEED:** Start with bricks.md understanding, then systematic brick mastery!
```

## Command Line Usage

```bash
# Using the executable command
node .claude/commands/lot-master.js equipment "SyntaxError: Unexpected token '}' at line 45..."

# This will generate the complete prompt with your specific brick and errors
```

## Copy-Paste Template

For quick usage, just copy this and fill in the placeholders:

```
🧱 BRICK MASTER: [YOUR-BRICK-NAME]

Error Output:
```
[PASTE-ERRORS-HERE]
```

Following proven claims brick patterns (60-70% code reduction), analyze and refactor this brick systematically. Start by reading bricks.md for architectural understanding, then apply strategic cross-platform refactoring while fixing all errors.
```