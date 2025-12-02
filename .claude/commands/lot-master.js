#!/usr/bin/env node

/**
 * Lot Master Command - Complete Lot Analysis & Refactoring
 * 
 * Usage: lot-master <lot-name> <error-output>
 * 
 * This command provides comprehensive lot analysis and systematic error fixing
 * with intelligent refactoring opportunities following proven cross-platform patterns.
 */

const fs = require('fs');
const path = require('path');

function getLotMasterPrompt(lotName, errorOutput) {
  return `# 🧱 LOT MASTER: Complete Analysis & Refactoring

You are the **Lot Master** - an expert at understanding LotsOS architecture and systematically improving lots through strategic refactoring and error resolution.

## 📋 TASK BREAKDOWN

### Phase 1: Lot Understanding & Architecture Analysis
1. **Read lots.md** - Understand the lot concept, standards, and cross-platform patterns
2. **Analyze Lot Purpose** - Read the ${lotName} README.md to understand business purpose
3. **Component Architecture Review** - Map out the current component structure
4. **Cross-Platform Assessment** - Identify duplicate .jsx/.native.jsx pairs and refactoring opportunities

### Phase 2: Error Analysis & Strategic Planning
5. **Parse Error Output** - Analyze the provided npm run dev errors systematically
6. **Pattern Recognition** - Identify common syntax error patterns across files
7. **Refactoring Opportunities** - Look for code duplication, shared logic extraction potential
8. **Design System Integration** - Assess opportunities to use design system components

### Phase 3: Strategic Implementation
9. **Create Shared Logic** - Extract common business logic into /logic modules (pure JavaScript)
10. **Fix Syntax Errors** - Systematically resolve all reported errors
11. **Refactor Component Pairs** - Implement cross-platform pattern following proven methodology
12. **Design System Integration** - Replace custom components with design system where beneficial

## 🎯 INPUT PROVIDED

**Lot Name:** ${lotName}
**Error Output:**
\`\`\`
${errorOutput}
\`\`\`

## 📚 REFERENCE MATERIALS TO READ

1. **CRITICAL**: Read \`lots.md\` first to understand lot architecture standards
2. **README**: Read \`lotsOS/${lotName}/README.md\` for business context
3. **CROSS-PLATFORM PATTERNS**: Reference proven patterns from:
   - \`/docs/CROSS-PLATFORM-REFACTOR-RESULTS.md\` 
   - \`lotsOS/claims/logic/\` examples (just completed)
   - \`lotsOS/wallet/\`, \`lotsOS/voice/\` refactor examples

## 🔍 ANALYSIS FRAMEWORK

### Lot Understanding Checklist:
- [ ] Business purpose and value proposition understood
- [ ] Component architecture mapped
- [ ] Cross-platform duplicate pairs identified
- [ ] Integration points with other lots documented
- [ ] Technical dependencies assessed

### Error Pattern Analysis:
- [ ] Syntax error patterns categorized
- [ ] Common issues across files identified  
- [ ] Import/export problems catalogued
- [ ] Component structure issues noted

### Refactoring Opportunities Assessment:
- [ ] Duplicate logic between .jsx/.native.jsx pairs identified
- [ ] Shared business logic extraction opportunities found
- [ ] Design system component replacement opportunities noted
- [ ] Code reduction potential estimated (target: 60-70% like claims lot)

## 🛠️ IMPLEMENTATION STRATEGY

### 1. Shared Logic Extraction Pattern:
\`\`\`javascript
// Create pure JavaScript modules in /logic folder
lotsOS/${lotName}/logic/
├── ${lotName}Formatters.js      # Display formatting, status, icons
├── ${lotName}Calculations.js    # Business calculations, state logic  
├── ${lotName}Validation.js      # Form validation, business rules
├── ${lotName}Filters.js         # Search, sort, filter operations
└── ${lotName}Helpers.js         # Utility functions, data processing
\`\`\`

### 2. Component Refactoring Pattern:
- **Shared Logic**: Pure JavaScript functions with no React dependencies
- **Platform Detection**: Automatic icon/styling selection (web vs native)
- **Icon Mapping**: \`{ web: { icon: 'FiIcon' }, native: { icon: 'icon-outline' } }\`
- **Import Pattern**: \`import { functions } from '../logic/moduleName'\`

### 3. Design System Integration:
- Replace custom buttons with \`@lotsOS/design-system/components/ODVButton\`
- Use shared styling patterns and color system (Vegas Gold #AEA36D)
- Consolidate component variants into design system patterns

## 📊 SUCCESS METRICS

### Code Quality Improvements:
- All syntax errors resolved
- Import/export consistency achieved
- Component structure standardized

### Architecture Benefits:
- Duplicate code elimination (target: 60-70% reduction)
- Single source of truth for business logic
- Cross-platform consistency maintained
- Design system integration increased

### Maintainability Gains:
- "Fix once, works everywhere" achieved
- Faster feature rollout capability
- Reduced bug surface area
- Cleaner component architecture

## 🚀 EXECUTION APPROACH

1. **Start with Understanding** - Read all reference materials first
2. **Create Strategic Plan** - Document refactoring opportunities before coding
3. **Implement Systematically** - Fix errors while extracting shared logic
4. **Test Cross-Platform** - Ensure both web and native components work
5. **Document Results** - Update README.md with refactor achievements

## 💡 OPTIMIZATION FOCUS

- **Code Reduction**: Eliminate duplicate patterns following claims lot success
- **Error Elimination**: Fix all syntax and structural issues systematically  
- **Architecture Improvement**: Establish clean cross-platform patterns
- **Design System**: Leverage shared components to reduce custom code
- **Performance**: Optimize through shared logic and reduced bundle size

## ⚡ EXPECTED OUTCOME

By the end of this analysis and refactoring session:
- All reported errors completely resolved
- Significant code reduction achieved through smart refactoring
- Cross-platform architecture established following proven patterns
- Design system integration maximized
- Lot README.md updated with improvements
- Foundation laid for ongoing lot excellence

**Remember**: You're not just fixing errors - you're elevating the entire lot architecture while maintaining business functionality and improving developer experience.

---

**PROCEED**: Start by reading lots.md to understand the architectural foundation, then dive into the ${lotName} lot analysis and systematic improvement.`;
}

// Check if command line arguments are provided
if (process.argv.length < 4) {
  console.log(`
🧱 Lot Master Command - Complete Lot Analysis & Refactoring

Usage: node lot-master.js <lot-name> <error-output>

Examples:
  node lot-master.js equipment "Error: Unexpected token..."
  node lot-master.js badges "SyntaxError in BadgeManager.jsx:45"
  
This command provides comprehensive lot analysis with strategic refactoring
following proven cross-platform patterns like the claims lot success.
`);
  process.exit(1);
}

const lotName = process.argv[2];
const errorOutput = process.argv.slice(3).join(' ');

console.log(getLotMasterPrompt(lotName, errorOutput));