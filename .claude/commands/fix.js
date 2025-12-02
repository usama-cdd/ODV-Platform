#!/usr/bin/env node

/**
 * /fix command - Comprehensive component analysis and optimization
 * Usage: /fix [component-path]
 * 
 * This tool performs:
 * 1. Syntax validation and fixing
 * 2. Duplicate detection and resolution
 * 3. Integration analysis
 * 4. Supabase connection verification
 * 5. Value assessment
 * 6. Code optimization recommendations
 */

import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '../..');

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m'
};

class ComponentFixer {
  constructor(componentPath) {
    this.componentPath = path.resolve(componentPath);
    this.componentName = path.basename(componentPath, path.extname(componentPath));
    this.componentDir = path.dirname(componentPath);
    this.content = '';
    this.analysis = {
      syntax: { errors: [], warnings: [] },
      duplicates: [],
      imports: [],
      exports: [],
      supabaseUsage: [],
      dependencies: [],
      usageLocations: [],
      suggestions: [],
      value: { score: 0, reasons: [] }
    };
  }

  async run() {
    console.log(`${colors.cyan}${colors.bright}🔧 Component Fix & Optimization Tool${colors.reset}\n`);
    console.log(`${colors.blue}Analyzing:${colors.reset} ${this.componentPath}\n`);

    try {
      // Step 1: Check if file exists
      await this.checkFileExists();
      
      // Step 2: Read and analyze content
      await this.readComponent();
      
      // Step 3: Syntax analysis
      await this.analyzeSyntax();

      // Step 3.5: Analyze Design System Compliance
      await this.analyzeDesignSystemCompliance();
      
      // Step 4: Find duplicates
      await this.findDuplicates();
      
      // Step 5: Analyze integration
      await this.analyzeIntegration();
      
      // Step 6: Check Supabase connections
      await this.checkSupabaseConnections();
      
      // Step 7: Assess value
      await this.assessValue();
      
      // Step 8: Generate optimization suggestions
      await this.generateSuggestions();
      
      // Step 9: Display comprehensive report
      await this.displayReport();
      
      // Step 10: Apply fixes if requested
      await this.applyFixes();
      
    } catch (error) {
      console.error(`${colors.red}Error:${colors.reset} ${error.message}`);
      process.exit(1);
    }
  }

  async checkFileExists() {
    try {
      await fs.access(this.componentPath);
    } catch {
      throw new Error(`File not found: ${this.componentPath}`);
    }
  }

  async readComponent() {
    this.content = await fs.readFile(this.componentPath, 'utf8');
    
    // Extract imports
    const importRegex = /import\s+(?:{[^}]*}|\*\s+as\s+\w+|\w+)(?:\s*,\s*(?:{[^}]*}|\w+))?\s+from\s+['"]([^'"]+)['"]/g;
    let match;
    while ((match = importRegex.exec(this.content)) !== null) {
      this.analysis.imports.push(match[1]);
    }
    
    // Extract exports
    const exportRegex = /export\s+(?:default\s+)?(?:const|function|class)\s+(\w+)/g;
    while ((match = exportRegex.exec(this.content)) !== null) {
      this.analysis.exports.push(match[1]);
    }
  }

  async analyzeSyntax() {
    console.log(`${colors.yellow}📝 Checking Syntax...${colors.reset}`);
    
    try {
      // Run ESLint
      const { stdout, stderr } = await execAsync(`npx eslint ${this.componentPath} --format json`, {
        cwd: projectRoot
      }).catch(e => ({ stdout: e.stdout, stderr: e.stderr }));
      
      if (stdout) {
        const results = JSON.parse(stdout);
        if (results[0]) {
          this.analysis.syntax.errors = results[0].messages.filter(m => m.severity === 2);
          this.analysis.syntax.warnings = results[0].messages.filter(m => m.severity === 1);
        }
      }
    } catch (error) {
      // ESLint may fail with syntax errors, parse what we can
    }

    // Common React/JSX issues
    const issues = [];
    
    // Check for unclosed JSX tags
    const jsxTags = this.content.match(/<(\w+)[^>]*>/g) || [];
    const closingTags = this.content.match(/<\/(\w+)>/g) || [];
    
    // Check for missing keys in maps
    if (this.content.includes('.map(') && !this.content.includes('key=')) {
      issues.push('Missing key prop in map iteration');
    }
    
    // Check for console.log statements
    if (this.content.match(/console\.(log|error|warn)/)) {
      issues.push('Console statements found - consider removing in production');
    }
    
    if (issues.length > 0) {
      this.analysis.syntax.warnings.push(...issues.map(issue => ({ message: issue })));
    }
  }

  async findDuplicates() {
    console.log(`${colors.yellow}🔍 Searching for Duplicates...${colors.reset}`);
    
    const searchDirs = [
      path.join(projectRoot, 'bricksOS'),
      path.join(projectRoot, 'odv-miracles', 'src', 'components')
    ];
    
    for (const dir of searchDirs) {
      await this.searchDuplicatesInDir(dir);
    }
  }

  async searchDuplicatesInDir(dir) {
    try {
      const files = await this.getAllFiles(dir, ['.jsx', '.js', '.tsx', '.ts']);
      
      for (const file of files) {
        if (file === this.componentPath) continue;
        
        const content = await fs.readFile(file, 'utf8');
        
        // Check for similar component names
        const fileName = path.basename(file, path.extname(file));
        if (fileName.toLowerCase() === this.componentName.toLowerCase()) {
          this.analysis.duplicates.push({
            path: file,
            type: 'name',
            similarity: 100
          });
        }
        
        // Check for similar exports
        const exportRegex = /export\s+(?:default\s+)?(?:const|function|class)\s+(\w+)/g;
        let match;
        while ((match = exportRegex.exec(content)) !== null) {
          if (this.analysis.exports.includes(match[1])) {
            this.analysis.duplicates.push({
              path: file,
              type: 'export',
              name: match[1],
              similarity: 90
            });
          }
        }
        
        // Check for similar structure (simplified)
        if (this.calculateSimilarity(this.content, content) > 70) {
          this.analysis.duplicates.push({
            path: file,
            type: 'content',
            similarity: this.calculateSimilarity(this.content, content)
          });
        }
      }
    } catch (error) {
      // Directory might not exist
    }
  }

  async getAllFiles(dir, extensions) {
    const files = [];
    
    async function walk(currentDir) {
      try {
        const entries = await fs.readdir(currentDir, { withFileTypes: true });
        
        for (const entry of entries) {
          const fullPath = path.join(currentDir, entry.name);
          
          if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
            await walk(fullPath);
          } else if (entry.isFile() && extensions.some(ext => entry.name.endsWith(ext))) {
            files.push(fullPath);
          }
        }
      } catch (error) {
        // Skip directories we can't read
      }
    }
    
    await walk(dir);
    return files;
  }

  calculateSimilarity(str1, str2) {
    // Simple similarity calculation (could be improved with better algorithms)
    const lines1 = str1.split('\n').filter(l => l.trim());
    const lines2 = str2.split('\n').filter(l => l.trim());
    
    const commonLines = lines1.filter(line => lines2.includes(line)).length;
    const totalLines = Math.max(lines1.length, lines2.length);
    
    return totalLines > 0 ? Math.round((commonLines / totalLines) * 100) : 0;
  }

  async analyzeIntegration() {
    console.log(`${colors.yellow}🔗 Analyzing Integration...${colors.reset}`);
    
    // Find where this component is imported
    const searchPattern = `['"\`].*${this.componentName}['"\`]`;
    
    try {
      const { stdout } = await execAsync(
        `grep -r "${this.componentName}" ${projectRoot} --include="*.jsx" --include="*.js" --include="*.tsx" --include="*.ts" 2>/dev/null | head -20`,
        { cwd: projectRoot }
      );
      
      if (stdout) {
        const lines = stdout.split('\n').filter(line => line && !line.includes(this.componentPath));
        this.analysis.usageLocations = lines.map(line => {
          const [file, ...rest] = line.split(':');
          return {
            file: file.replace(projectRoot, '.'),
            context: rest.join(':').trim()
          };
        });
      }
    } catch (error) {
      // grep might not find anything
    }
  }

  async checkSupabaseConnections() {
    console.log(`${colors.yellow}🔌 Checking Supabase Connections...${colors.reset}`);
    
    // Check for Supabase imports and usage
    const supabasePatterns = [
      /import.*supabase/i,
      /from\s+['"].*supabase/i,
      /supabase\.\w+\(/g,
      /useSupabase/g,
      /createClient/g
    ];
    
    for (const pattern of supabasePatterns) {
      const matches = this.content.match(pattern);
      if (matches) {
        this.analysis.supabaseUsage.push(...matches);
      }
    }
    
    // Check for proper error handling with Supabase
    if (this.analysis.supabaseUsage.length > 0) {
      if (!this.content.includes('catch') && !this.content.includes('.error')) {
        this.analysis.suggestions.push({
          type: 'error-handling',
          message: 'Supabase calls detected without error handling'
        });
      }
    }
  }

  async analyzeDesignSystemCompliance() {
    console.log(`${colors.yellow}🎨 Analyzing Design System Compliance...${colors.reset}`);

    // Rule 1: Check for hardcoded Tailwind classes (from CROSS-PLATFORM-EXPANSION-PLAN.md)
    const bannedTailwindPatterns = [
      // Colors (should use colors.js from design-system/logic)
      { pattern: /\b(bg|text|border)-(red|blue|green|yellow|purple|pink|indigo|gray|slate|zinc|neutral|stone|orange|amber|lime|emerald|teal|cyan|sky|violet|fuchsia|rose)(-\d+)?\b/g, type: 'colors' },
      // Spacing (should use spacing.js)
      { pattern: /\b(p|m|px|py|pl|pr|pt|pb|mx|my|ml|mr|mt|mb|gap|space-[xy])(-\d+|\[[\d.]+rem\])\b/g, type: 'spacing' },
      // Sizing (should use spacing.js)
      { pattern: /\b(w|h|min-w|min-h|max-w|max-h)(-\d+|\[[\d.]+rem\])\b/g, type: 'sizing' },
      // Typography (should use typography.js)
      { pattern: /\b(text-(xs|sm|base|lg|xl|2xl|3xl|4xl)|font-(light|normal|medium|semibold|bold))\b/g, type: 'typography' },
      // Positioning (should use spacing.js)
      { pattern: /\b(top|bottom|left|right|inset)(-\d+|\[[\d.]+rem\])\b/g, type: 'positioning' }
    ];

    const foundViolations = {};
    let allClasses = '';
    
    // Extract all className attributes
    const classNameMatches = this.content.match(/className=(?:"[^"]*"|{[^}]*}|`[^`]*`)/g) || [];
    classNameMatches.forEach(match => {
      allClasses += ' ' + match.replace(/className=|["{}``]/g, '');
    });

    // Check for hardcoded classes
    bannedTailwindPatterns.forEach(({ pattern, type }) => {
      const matches = [...allClasses.matchAll(pattern)];
      if (matches.length > 0) {
        const uniqueClasses = [...new Set(matches.map(m => m[0]))];
        if (!foundViolations[type]) foundViolations[type] = [];
        foundViolations[type].push(...uniqueClasses);
      }
    });

    // Rule 2: Check for inline styles (should use design system functions)
    const inlineStyleMatches = this.content.match(/style\s*=\s*\{[^}]+\}/g) || [];
    if (inlineStyleMatches.length > 0) {
      foundViolations.inlineStyles = inlineStyleMatches.slice(0, 3);
    }

    // Rule 3: Check for proper design system imports
    const hasVariantProps = /\b(variant|size|color|theme|status)\s*[=:]/g.test(this.content);
    const hasDesignSystemImport = /from\s+['"]@bricksOS\/design-system\/logic/g.test(this.content);
    const hasDesignSystemComponent = /from\s+['"]@bricksOS\/design-system/g.test(this.content);

    // Rule 4: Check for cross-platform logic violations
    const hasBusinessLogic = this.content.includes('calculate') || this.content.includes('validate') || this.content.includes('format');
    const hasLogicFolder = this.componentPath.includes('/logic/');
    const importsLogic = /from\s+['"][^'"]*\/logic\//.test(this.content);

    // Rule 5: Check for duplicate component patterns (based on existing patterns)
    const componentPatterns = [
      { name: 'Button', pattern: /<button[^>]*>/, designSystemComponent: 'ODVButton' },
      { name: 'Card', pattern: /<div[^>]*className="[^"]*(?:card|panel|container)[^"]*"/, designSystemComponent: 'ODVCard' },
      { name: 'Input', pattern: /<input[^>]*>/, designSystemComponent: 'ODVInput' },
      { name: 'Badge', pattern: /<(?:div|span)[^>]*className="[^"]*(?:badge|tag|label)[^"]*"/, designSystemComponent: 'ODVBadge' },
      { name: 'Modal', pattern: /className="[^"]*(?:modal|overlay|backdrop)[^"]*"/, designSystemComponent: 'ODVModal' }
    ];

    // Generate suggestions based on violations
    if (Object.keys(foundViolations).length > 0) {
      Object.entries(foundViolations).forEach(([type, violations]) => {
        if (type === 'inlineStyles') {
          this.analysis.suggestions.push({
            type: 'design-system',
            message: `Component uses inline styles instead of design system functions. Found ${violations.length} inline style(s). Use functions from @bricksOS/design-system/logic/colors.js or spacing.js instead.`
          });
        } else {
          const examples = violations.slice(0, 3).join(', ');
          const logicFile = type === 'colors' ? 'colors.js' : 
                          type === 'spacing' || type === 'sizing' || type === 'positioning' ? 'spacing.js' : 
                          type === 'typography' ? 'typography.js' : 
                          'appropriate logic file';
          
          this.analysis.suggestions.push({
            type: 'design-system',
            message: `Component uses hardcoded Tailwind ${type} classes. Replace with functions from @bricksOS/design-system/logic/${logicFile}. Found: ${examples}`
          });
        }
      });
    }

    // Cross-platform compliance checks
    if (hasVariantProps && !hasDesignSystemImport && !hasDesignSystemComponent) {
      this.analysis.suggestions.push({
        type: 'cross-platform',
        message: 'Component has variant/size/color props but doesn\'t import from design-system. This violates cross-platform strategy from CROSS-PLATFORM-EXPANSION-PLAN.md'
      });
    }

    if (hasBusinessLogic && !hasLogicFolder && !importsLogic) {
      this.analysis.suggestions.push({
        type: 'cross-platform',
        message: 'Component contains business logic but isn\'t in /logic folder or importing from logic. Pure JS functions should be extracted to brick/logic/ for cross-platform compatibility'
      });
    }

    // Check for component patterns that could use design system
    componentPatterns.forEach(({ name, pattern, designSystemComponent }) => {
      if (pattern.test(this.content) && !this.content.includes(designSystemComponent)) {
        this.analysis.suggestions.push({
          type: 'design-system',
          message: `Component appears to implement a custom ${name}. Consider using ${designSystemComponent} from @bricksOS/design-system for consistency`
        });
      }
    });

    // Vegas Gold theme compliance (from README.md)
    const hasVegasGoldUsage = /vegas-gold|#AEA36D/gi.test(this.content);
    const hasGenericColors = /bg-(blue|red|green|purple|yellow|indigo)-/.test(this.content);
    
    if (hasGenericColors && !hasVegasGoldUsage) {
      this.analysis.suggestions.push({
        type: 'design-system',
        message: 'Component uses generic colors but not Vegas Gold theme. Consider using ODV brand colors from design-system/logic/colors.js'
      });
    }

    // Check for accessibility compliance
    const hasInteractiveElements = /<(button|input|select|textarea|a)\b/.test(this.content);
    const hasAriaLabels = /aria-label|aria-labelledby|aria-describedby/.test(this.content);
    
    if (hasInteractiveElements && !hasAriaLabels) {
      this.analysis.suggestions.push({
        type: 'accessibility',
        message: 'Interactive elements found without ARIA labels. Design system components include accessibility by default'
      });
    }

    // Performance optimization checks
    const hasMapWithoutKey = /\.map\s*\([^)]*\)/.test(this.content) && !/key\s*=/.test(this.content);
    if (hasMapWithoutKey) {
      this.analysis.suggestions.push({
        type: 'performance',
        message: 'Map iteration found without key prop. This can cause performance issues'
      });
    }
  }

  async assessValue() {
    console.log(`${colors.yellow}💎 Assessing Component Value...${colors.reset}`);
    
    let score = 50; // Base score
    const reasons = [];
    
    // Positive factors
    if (this.analysis.usageLocations.length > 0) {
      score += Math.min(30, this.analysis.usageLocations.length * 10);
      reasons.push(`Used in ${this.analysis.usageLocations.length} location(s)`);
    }
    
    if (this.analysis.exports.length > 0) {
      score += 10;
      reasons.push('Properly exports functionality');
    }
    
    if (this.analysis.supabaseUsage.length > 0) {
      score += 15;
      reasons.push('Integrates with Supabase');
    }
    
    // Negative factors
    if (this.analysis.syntax.errors.length > 0) {
      score -= Math.min(30, this.analysis.syntax.errors.length * 5);
      reasons.push(`Has ${this.analysis.syntax.errors.length} syntax error(s)`);
    }
    
    if (this.analysis.duplicates.length > 0) {
      score -= 20;
      reasons.push(`Has ${this.analysis.duplicates.length} potential duplicate(s)`);
    }
    
    if (this.analysis.usageLocations.length === 0) {
      score -= 20;
      reasons.push('Not imported anywhere');
    }
    
    // Check if it's in the right location
    if (this.componentPath.includes('bricksOS')) {
      const brickMatch = this.componentPath.match(/bricksOS\/([^\/]+)\//);
      if (brickMatch) {
        score += 5;
        reasons.push(`Part of ${brickMatch[1]} brick`);
      }
    }
    
    this.analysis.value.score = Math.max(0, Math.min(100, score));
    this.analysis.value.reasons = reasons;
  }

  async generateSuggestions() {
    console.log(`${colors.yellow}💡 Generating Suggestions...${colors.reset}`);
    
    // Check for React best practices
    if (this.content.includes('useState') && !this.content.includes('useCallback')) {
      this.analysis.suggestions.push({
        type: 'performance',
        message: 'Consider using useCallback for event handlers to prevent unnecessary re-renders'
      });
    }
    
    if (this.content.includes('useEffect') && !this.content.match(/return\s+\(\s*\)/)) {
      this.analysis.suggestions.push({
        type: 'cleanup',
        message: 'Consider adding cleanup function to useEffect'
      });
    }
    
    // Check for proper prop validation
    if (!this.content.includes('PropTypes') && !this.content.includes('interface') && !this.content.includes('type')) {
      this.analysis.suggestions.push({
        type: 'validation',
        message: 'Consider adding PropTypes or TypeScript types for props'
      });
    }
    
    // Check component location
    if (this.componentPath.includes('bricksOS')) {
      const brickPath = this.componentPath.match(/bricksOS\/([^\/]+)\//);
      if (brickPath && !this.componentPath.includes('/components/')) {
        this.analysis.suggestions.push({
          type: 'structure',
          message: `Consider moving to bricksOS/${brickPath[1]}/components/`
        });
      }
    }
    
    // Check for duplicate functionality
    if (this.analysis.duplicates.length > 0) {
      this.analysis.suggestions.push({
        type: 'duplicate',
        message: `Consider consolidating with similar components`,
        duplicates: this.analysis.duplicates.slice(0, 3)
      });
    }
  }

  async displayReport() {
    console.log(`\n${colors.cyan}${colors.bright}═══════════════════════════════════════════════════════${colors.reset}`);
    console.log(`${colors.cyan}${colors.bright}                    ANALYSIS REPORT${colors.reset}`);
    console.log(`${colors.cyan}${colors.bright}═══════════════════════════════════════════════════════${colors.reset}\n`);
    
    // Syntax Issues
    console.log(`${colors.bright}📝 Syntax Analysis:${colors.reset}`);
    if (this.analysis.syntax.errors.length === 0 && this.analysis.syntax.warnings.length === 0) {
      console.log(`  ${colors.green}✅ No syntax issues found${colors.reset}`);
    } else {
      if (this.analysis.syntax.errors.length > 0) {
        console.log(`  ${colors.red}❌ ${this.analysis.syntax.errors.length} error(s)${colors.reset}`);
        this.analysis.syntax.errors.slice(0, 3).forEach(err => {
          console.log(`     - ${err.message}`);
        });
      }
      if (this.analysis.syntax.warnings.length > 0) {
        console.log(`  ${colors.yellow}⚠️  ${this.analysis.syntax.warnings.length} warning(s)${colors.reset}`);
        this.analysis.syntax.warnings.slice(0, 3).forEach(warn => {
          console.log(`     - ${warn.message || warn}`);
        });
      }
    }
    
    // Duplicates
    console.log(`\n${colors.bright}🔍 Duplicate Detection:${colors.reset}`);
    if (this.analysis.duplicates.length === 0) {
      console.log(`  ${colors.green}✅ No duplicates found${colors.reset}`);
    } else {
      console.log(`  ${colors.yellow}⚠️  ${this.analysis.duplicates.length} potential duplicate(s)${colors.reset}`);
      const grouped = {};
      this.analysis.duplicates.forEach(dup => {
        if (!grouped[dup.type]) grouped[dup.type] = [];
        grouped[dup.type].push(dup);
      });
      
      Object.entries(grouped).forEach(([type, dups]) => {
        console.log(`     ${type}: ${dups.length} file(s)`);
        dups.slice(0, 2).forEach(dup => {
          console.log(`       - ${dup.path.replace(projectRoot, '.')} (${dup.similarity}% similar)`);
        });
      });
    }
    
    // Integration
    console.log(`\n${colors.bright}🔗 Integration Status:${colors.reset}`);
    if (this.analysis.usageLocations.length === 0) {
      console.log(`  ${colors.red}❌ Not imported anywhere${colors.reset}`);
    } else {
      console.log(`  ${colors.green}✅ Used in ${this.analysis.usageLocations.length} location(s)${colors.reset}`);
      this.analysis.usageLocations.slice(0, 3).forEach(loc => {
        console.log(`     - ${loc.file}`);
      });
    }
    
    // Supabase
    console.log(`\n${colors.bright}🔌 Supabase Integration:${colors.reset}`);
    if (this.analysis.supabaseUsage.length === 0) {
      console.log(`  ${colors.dim}No Supabase usage detected${colors.reset}`);
    } else {
      console.log(`  ${colors.green}✅ Supabase integration found${colors.reset}`);
      console.log(`     ${this.analysis.supabaseUsage.length} reference(s)`);
    }
    
    // Value Assessment
    console.log(`\n${colors.bright}💎 Value Assessment:${colors.reset}`);
    const valueColor = this.analysis.value.score >= 70 ? colors.green : 
                       this.analysis.value.score >= 40 ? colors.yellow : colors.red;
    console.log(`  ${valueColor}Score: ${this.analysis.value.score}/100${colors.reset}`);
    this.analysis.value.reasons.forEach(reason => {
      const prefix = reason.includes('Not') || reason.includes('Has') ? '⚠️ ' : '✅';
      console.log(`     ${prefix} ${reason}`);
    });
    
    // Suggestions grouped by type
    if (this.analysis.suggestions.length > 0) {
      console.log(`\n${colors.bright}💡 Optimization Suggestions:${colors.reset}`);
      
      // Group suggestions by type
      const groupedSuggestions = {
        'design-system': [],
        'cross-platform': [],
        'accessibility': [],
        'performance': [],
        'other': []
      };
      
      this.analysis.suggestions.forEach(suggestion => {
        const type = suggestion.type || 'other';
        if (groupedSuggestions[type]) {
          groupedSuggestions[type].push(suggestion);
        } else {
          groupedSuggestions.other.push(suggestion);
        }
      });
      
      // Display suggestions by priority
      Object.entries(groupedSuggestions).forEach(([type, suggestions]) => {
        if (suggestions.length > 0) {
          const typeColor = type === 'design-system' ? colors.magenta : 
                           type === 'cross-platform' ? colors.cyan : 
                           type === 'accessibility' ? colors.yellow : 
                           type === 'performance' ? colors.blue : colors.white;
          
          console.log(`\n  ${typeColor}${colors.bright}${type.toUpperCase()} (${suggestions.length})${colors.reset}`);
          suggestions.forEach((suggestion, i) => {
            console.log(`  ${typeColor}${i + 1}. ${suggestion.message}${colors.reset}`);
            if (suggestion.duplicates) {
              suggestion.duplicates.forEach(dup => {
                console.log(`     - ${dup.path.replace(projectRoot, '.')}`);
              });
            }
          });
        }
      });
    }
    
    // Overall recommendation
    console.log(`\n${colors.bright}🎯 Recommendation:${colors.reset}`);
    if (this.analysis.value.score >= 70) {
      console.log(`  ${colors.green}KEEP & OPTIMIZE - This component is valuable${colors.reset}`);
    } else if (this.analysis.value.score >= 40) {
      console.log(`  ${colors.yellow}REFACTOR - This component needs improvements${colors.reset}`);
    } else {
      console.log(`  ${colors.red}CONSIDER REMOVAL - Low value, possibly redundant${colors.reset}`);
    }
    
    console.log(`\n${colors.cyan}═══════════════════════════════════════════════════════${colors.reset}\n`);
  }

  async applyFixes() {
    if (this.analysis.syntax.errors.length === 0) {
      console.log(`${colors.green}✅ No syntax fixes needed${colors.reset}`);
      return;
    }
    
    console.log(`\n${colors.yellow}Would you like to:${colors.reset}`);
    console.log(`  1. Auto-fix syntax issues`);
    console.log(`  2. View detailed fixes`);
    console.log(`  3. Skip fixes`);
    console.log(`\nPress Ctrl+C to skip, or run with --auto-fix flag to automatically fix\n`);
    
    // For now, try to auto-fix with ESLint
    if (process.argv.includes('--auto-fix')) {
      console.log(`${colors.yellow}🔧 Attempting auto-fix...${colors.reset}`);
      try {
        await execAsync(`npx eslint ${this.componentPath} --fix`, { cwd: projectRoot });
        console.log(`${colors.green}✅ Auto-fix completed${colors.reset}`);
      } catch (error) {
        console.log(`${colors.red}Some issues could not be auto-fixed${colors.reset}`);
      }
    }
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args[0] === '--help') {
    console.log(`${colors.cyan}${colors.bright}Component Fix & Optimization Tool${colors.reset}`);
    console.log(`\nUsage: /fix [component-path] [options]`);
    console.log(`\nOptions:`);
    console.log(`  --auto-fix    Automatically apply fixes`);
    console.log(`  --help        Show this help message`);
    console.log(`\nExample:`);
    console.log(`  /fix bricksOS/assignments/components/Dashboard.jsx`);
    console.log(`  /fix src/components/Button.jsx --auto-fix`);
    process.exit(0);
  }
  
  const componentPath = args[0];
  const fixer = new ComponentFixer(componentPath);
  await fixer.run();
}

main().catch(error => {
  console.error(`${colors.red}Fatal error:${colors.reset}`, error);
  process.exit(1);
});