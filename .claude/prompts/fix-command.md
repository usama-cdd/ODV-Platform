# /fix Command Pattern

## Usage
- `/fix {filename}` - Fix specific file with cross-platform patterns
- `/fix` - Auto-mode: analyze errors, focus on brick, go file by file

## Implementation Template

When user types `/fix {filename}`:

```
I'll fix this file using cross-platform patterns and extract logic when appropriate.

Steps:
1. 🔍 Use IDE diagnostics to analyze syntax errors
2. 📖 Read and understand the file structure  
3. 🔧 Extract any business logic to /logic folders (pure JS)
4. ⚡ Reconstruct with proper syntax, imports, and cross-platform patterns
5. ✅ Verify 0 syntax errors with IDE diagnostics
6. 📊 Report before/after error counts

File: {filename}
```

When user types `/fix` (auto-mode):

```
🚀 Auto-mode: Analyzing errors and fixing systematically...

Steps:
1. 📊 Run npm run dev in background to capture errors
2. 🎯 Parse and categorize errors by brick  
3. 🏆 Focus on highest error density brick (likely badges based on current analysis)
4. 📁 Get file list for target brick
5. 🔧 Go file by file with syntax-fixer approach
6. 📈 Report progress and completion

Starting analysis...
```

## Fix Pattern Template

For each file fix:

```javascript
// 1. Get diagnostics
mcp__ide__getDiagnostics(file)

// 2. Read corrupted file  
Read(file)

// 3. Extract logic (if business logic found)
// Create: /logic/calculations.js, /logic/validation.js, /logic/formatters.js

// 4. Reconstruct with MultiEdit or Write
// - Fix JSX syntax (>, ;, }, ), etc.)
// - Fix try-catch-finally blocks
// - Fix import/export statements  
// - Apply cross-platform patterns
// - Use design-system components when available

// 5. Verify fix
mcp__ide__getDiagnostics(file)

// 6. Report
"✅ {filename}: {original_errors} → 0 errors"
```

## Cross-Platform Integration

During each fix, always consider:

```javascript
// Extract business logic to pure JS
// BEFORE (mixed in component):
const calculateBadgeProgress = (earned, total) => (earned / total) * 100;

// AFTER (extracted to logic):
// /logic/badgeCalculations.js
export const calculateBadgeProgress = (earned, total) => {
  if (!total || total === 0) return 0;
  return Math.round((earned / total) * 100);
};

// Component imports:
import { calculateBadgeProgress } from '../logic/badgeCalculations.js';
```

## Error Priority Patterns

1. **JSX Syntax**: `Expected ">" but found ";"` → Fix JSX attributes
2. **Structure**: `Expected "}" but found ")"` → Fix object/function nesting  
3. **Blocks**: `Expected "finally" but found "}"` → Reconstruct try-catch-finally
4. **Imports**: `Expected "as" but found "{"` → Fix import syntax
5. **Exports**: `Unexpected "export"` → Fix export placement

## Design System Integration

Use working design-system components:

```javascript
// Replace broken imports:
import { ODVBadge } from '@bricksOS/design-system/components/core/ODVBadge';
// With working alternatives if needed:
import { Badge } from '@/components/shared/Badge';
```

## Success Metrics

- ✅ Syntax errors: X → 0
- ✅ Logic extracted: Yes/No  
- ✅ Cross-platform applied: Yes/No
- ✅ Design system used: Yes/No
- ✅ Build restored: Yes/No

## File Priority Order

Based on npm dev error analysis:

1. **badges** brick (15+ files, highest density)
2. **claims** brick (20+ files, structural issues)  
3. **clients** brick (15+ files, JSX issues)
4. **contracts** brick (20+ files, complex async issues)
5. **equipment** brick (15+ files, service issues)