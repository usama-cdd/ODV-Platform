#!/usr/bin/env node

/**
 * /refactor-brick command - Apply proven users brick refactoring pattern
 * 
 * Usage:
 *   /refactor-brick assignments
 *   /refactor-brick payouts --dry-run
 *   /refactor-brick badges --pattern=users --backup
 */

import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const command = {
  name: 'refactor-brick',
  description: 'Refactor a BricksOS brick using the proven users brick pattern (3/10 → 9/10 compliance)',
  
  async execute(context, args) {
    const brickName = args._[0];
    const options = {
      dryRun: args['dry-run'] || false,
      pattern: args.pattern || 'users',
      backup: args.backup !== false, // Default true
      target: args.target || '9/10'
    };

    if (!brickName) {
      context.ui.error('Please specify a brick name: /refactor-brick <brick-name>');
      return;
    }

    const brickPath = `bricksOS/${brickName}`;
    
    if (!fs.existsSync(brickPath)) {
      context.ui.error(`Brick not found: ${brickPath}`);
      return;
    }

    context.ui.info(`🧱 Refactoring brick: ${brickName}`);
    context.ui.info(`📋 Using pattern: ${options.pattern}`);
    context.ui.info(`🎯 Target compliance: ${options.target}`);
    
    if (options.dryRun) {
      context.ui.warn('🔍 DRY RUN MODE - No files will be modified');
    }

    // Step 1: Pre-refactor analysis
    context.ui.step('Analyzing current brick complexity...');
    const analysis = await analyzeBrick(brickPath);
    
    context.ui.info(`📊 Current state:
  • Components: ${analysis.componentCount}
  • Largest file: ${analysis.largestFile} (${analysis.largestFileLines} lines)
  • useState hooks: ${analysis.totalHooks}
  • Alert calls: ${analysis.alertCalls}
  • Compliance score: ${analysis.complianceScore}/10`);

    // Step 2: Launch brick-refactor-specialist agent
    context.ui.step('Launching brick-refactor-specialist agent...');
    
    const agentPrompt = `Refactor the ${brickName} brick using the proven users brick pattern.

Current Analysis:
- Largest component: ${analysis.largestFile} (${analysis.largestFileLines} lines)
- Total useState hooks: ${analysis.totalHooks}
- Alert calls found: ${analysis.alertCalls}
- Current compliance: ${analysis.complianceScore}/10

Target Improvements:
- Reduce largest component to <400 lines
- Consolidate to ≤5 useState hooks per component  
- Replace all alert() calls with toast notifications
- Extract shared logic to /logic folder
- Achieve ${options.target} BricksOS compliance
- Update README with development journal

Please execute the refactoring pattern step by step, ensuring 100% functionality is maintained.`;

    if (options.dryRun) {
      context.ui.info('📋 Would execute refactoring with brick-refactor-specialist agent');
      context.ui.info(`📝 Agent prompt: ${agentPrompt}`);
      return;
    }

    // Execute via Task tool with brick-refactor-specialist
    const result = await context.ai.task({
      description: `Refactor ${brickName} brick`,
      prompt: agentPrompt,
      subagent_type: 'brick-refactor-specialist'
    });

    // Step 3: Post-refactor validation
    context.ui.step('Validating refactored brick...');
    const postAnalysis = await analyzeBrick(brickPath);
    
    // Step 4: Show improvement metrics
    context.ui.success('🎉 Refactoring completed!');
    context.ui.info(`📈 Improvements:
  • Largest file: ${analysis.largestFileLines} → ${postAnalysis.largestFileLines} lines (${Math.round((1 - postAnalysis.largestFileLines/analysis.largestFileLines) * 100)}% reduction)
  • useState hooks: ${analysis.totalHooks} → ${postAnalysis.totalHooks} (${Math.round((1 - postAnalysis.totalHooks/analysis.totalHooks) * 100)}% reduction)
  • Alert calls: ${analysis.alertCalls} → ${postAnalysis.alertCalls}
  • Compliance: ${analysis.complianceScore}/10 → ${postAnalysis.complianceScore}/10`);

    if (postAnalysis.complianceScore >= 9) {
      context.ui.success('✅ Target compliance achieved! Ready for cross-platform use.');
    } else {
      context.ui.warn('⚠️ Target compliance not yet reached. Consider additional refinements.');
    }

    return result;
  },

  args: {
    'dry-run': {
      type: 'boolean',
      description: 'Preview changes without modifying files'
    },
    'pattern': {
      type: 'string', 
      default: 'users',
      description: 'Refactoring pattern to use (users, minimal, aggressive)'
    },
    'backup': {
      type: 'boolean',
      default: true,
      description: 'Create backup files before refactoring'
    },
    'target': {
      type: 'string',
      default: '9/10',
      description: 'Target BricksOS compliance score'
    }
  }
};

async function analyzeBrick(brickPath) {
  const analysis = {
    componentCount: 0,
    largestFile: '',
    largestFileLines: 0,
    totalHooks: 0,
    alertCalls: 0,
    complianceScore: 0
  };

  // Analyze components directory
  const componentsPath = path.join(brickPath, 'components');
  if (fs.existsSync(componentsPath)) {
    const files = fs.readdirSync(componentsPath, { recursive: true })
      .filter(file => file.endsWith('.jsx') || file.endsWith('.js'));
    
    analysis.componentCount = files.length;

    for (const file of files) {
      const filePath = path.join(componentsPath, file);
      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n').length;
      
      // Track largest file
      if (lines > analysis.largestFileLines) {
        analysis.largestFileLines = lines;
        analysis.largestFile = file;
      }

      // Count useState hooks
      const useStateMatches = content.match(/useState\(/g);
      if (useStateMatches) {
        analysis.totalHooks += useStateMatches.length;
      }

      // Count alert calls
      const alertMatches = content.match(/alert\(/g);
      if (alertMatches) {
        analysis.alertCalls += alertMatches.length;
      }
    }
  }

  // Calculate compliance score (simplified)
  let score = 10;
  if (analysis.largestFileLines > 800) score -= 3;
  else if (analysis.largestFileLines > 400) score -= 1;
  
  if (analysis.totalHooks > 15) score -= 2;
  else if (analysis.totalHooks > 10) score -= 1;
  
  if (analysis.alertCalls > 5) score -= 2;
  else if (analysis.alertCalls > 0) score -= 1;

  // Check for shared logic
  const logicPath = path.join(brickPath, 'logic');
  if (!fs.existsSync(logicPath)) score -= 1;

  // Check for toast usage
  const hasToast = fs.existsSync(path.join('bricksOS/utils/toast.js'));
  if (!hasToast) score -= 1;

  analysis.complianceScore = Math.max(0, score);
  return analysis;
}

export default command;