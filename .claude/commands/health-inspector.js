#!/usr/bin/env node

/**
 * /health-inspector - Autonomous BricksOS health inspection system
 * 
 * Checks production-critical concerns:
 * - Supabase connection & queries
 * - Cross-platform setup (web/mobile/native)
 * - Design system utilization
 * - Syntax errors & broken imports
 * - Performance issues
 * 
 * Usage:
 *   /health-inspector --autonomous        # Run full inspection, update bricks.json
 *   /health-inspector --brick assignments # Inspect specific brick
 *   /health-inspector --quick             # Quick syntax/import check only
 *   /health-inspector --report            # Generate dashboard report
 */

import fs from 'fs';
import path from 'path';
import { spawn, exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const command = {
  name: 'health-inspector',
  description: 'Autonomous health inspection for BricksOS ecosystem - Supabase, cross-platform, design system, errors',
  
  async execute(context, args) {
    const options = {
      autonomous: args.autonomous || false,
      brick: args.brick || null,
      quick: args.quick || false,
      report: args.report || false,
      fix: args.fix || false
    };

    context.ui.header('🏥 BricksOS Health Inspector');
    
    if (options.report) {
      return await generateHealthReport(context);
    }

    const startTime = Date.now();
    const inspection = new HealthInspection(context, options);
    
    if (options.brick) {
      await inspection.inspectBrick(options.brick);
    } else {
      await inspection.inspectEcosystem();
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(1);
    context.ui.success(`🎯 Health inspection completed in ${duration}s`);
    
    if (options.autonomous) {
      await inspection.updateMatrix();
      context.ui.info('📊 Health matrix updated: bricks.json');
    }
  }
};

class HealthInspection {
  constructor(context, options) {
    this.context = context;
    this.options = options;
    this.results = {
      timestamp: new Date().toISOString(),
      bricks: {},
      ecosystem: {
        totalBricks: 0,
        healthyBricks: 0,
        criticalIssues: [],
        warnings: []
      }
    };
  }

  async inspectEcosystem() {
    this.context.ui.step('🔍 Scanning BricksOS ecosystem...');
    
    const brickDirs = fs.readdirSync('bricksOS', { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name);

    this.results.ecosystem.totalBricks = brickDirs.length;
    
    for (const brickName of brickDirs) {
      await this.inspectBrick(brickName, false);
    }

    this.results.ecosystem.healthyBricks = Object.values(this.results.bricks)
      .filter(brick => brick.healthScore >= 80).length;

    this.generateSummary();
  }

  async inspectBrick(brickName, verbose = true) {
    if (verbose) {
      this.context.ui.step(`🧱 Inspecting ${brickName} brick...`);
    }

    const brickPath = `bricksOS/${brickName}`;
    if (!fs.existsSync(brickPath)) {
      this.context.ui.error(`Brick not found: ${brickPath}`);
      return;
    }

    const brickHealth = {
      name: brickName,
      path: brickPath,
      healthScore: 0,
      issues: [],
      warnings: [],
      checks: {
        supabase: await this.checkSupabaseIntegration(brickPath),
        crossPlatform: await this.checkCrossPlatformSetup(brickPath),
        designSystem: await this.checkDesignSystemUsage(brickPath),
        syntaxErrors: await this.checkSyntaxErrors(brickPath),
        imports: await this.checkImports(brickPath),
        structure: await this.checkBrickStructure(brickPath),
        performance: await this.checkPerformanceIssues(brickPath)
      },
      lastInspected: new Date().toISOString()
    };

    // Calculate health score
    brickHealth.healthScore = this.calculateHealthScore(brickHealth.checks);
    
    // Collect issues and warnings
    Object.entries(brickHealth.checks).forEach(([checkName, result]) => {
      if (result.status === 'error') {
        brickHealth.issues.push(`${checkName}: ${result.message}`);
      } else if (result.status === 'warning') {
        brickHealth.warnings.push(`${checkName}: ${result.message}`);
      }
    });

    this.results.bricks[brickName] = brickHealth;

    if (verbose) {
      this.displayBrickHealth(brickHealth);
    }

    // Auto-fix if enabled
    if (this.options.fix && brickHealth.healthScore < 70) {
      await this.autoFixBrick(brickName, brickHealth);
    }

    return brickHealth;
  }

  async checkSupabaseIntegration(brickPath) {
    const files = await this.findFiles(brickPath, /\.(js|jsx|ts|tsx)$/);
    let supabaseUsage = {
      imports: 0,
      queries: 0,
      realtime: 0,
      auth: 0,
      issues: []
    };

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      
      // Check imports
      if (content.includes('from \'@/lib/supabase\'') || content.includes('import { supabase }')) {
        supabaseUsage.imports++;
      }

      // Check queries
      const queryMatches = content.match(/supabase\.from\(['"]\w+['"]\)/g);
      if (queryMatches) {
        supabaseUsage.queries += queryMatches.length;
      }

      // Check realtime
      if (content.includes('.subscribe(') || content.includes('realtime')) {
        supabaseUsage.realtime++;
      }

      // Check auth
      if (content.includes('auth.') || content.includes('session')) {
        supabaseUsage.auth++;
      }

      // Check for potential issues
      if (content.includes('supabase.from(') && !content.includes('error')) {
        supabaseUsage.issues.push(`${path.basename(file)}: Missing error handling`);
      }
    }

    const status = supabaseUsage.issues.length > 0 ? 'warning' : 
                  supabaseUsage.imports === 0 ? 'info' : 'success';

    return {
      status,
      message: `${supabaseUsage.imports} imports, ${supabaseUsage.queries} queries, ${supabaseUsage.issues.length} issues`,
      details: supabaseUsage
    };
  }

  async checkCrossPlatformSetup(brickPath) {
    const structure = {
      web: fs.existsSync(path.join(brickPath, 'components')),
      mobile: fs.existsSync(path.join(brickPath, 'mobile')),
      native: fs.existsSync(path.join(brickPath, 'native')),
      sharedLogic: fs.existsSync(path.join(brickPath, 'logic')),
      issues: []
    };

    // Check for shared logic patterns
    if (structure.web && (structure.mobile || structure.native) && !structure.sharedLogic) {
      structure.issues.push('Cross-platform components found but no shared logic layer');
    }

    // Check for duplicate logic
    if (structure.mobile && structure.native) {
      const mobileFiles = await this.findFiles(path.join(brickPath, 'mobile'), /\.jsx?$/);
      const nativeFiles = await this.findFiles(path.join(brickPath, 'native'), /\.jsx?$/);
      
      // Simple duplicate detection
      for (const mobileFile of mobileFiles) {
        const baseName = path.basename(mobileFile, path.extname(mobileFile));
        const nativeMatch = nativeFiles.find(f => path.basename(f, path.extname(f)) === baseName);
        if (nativeMatch) {
          structure.issues.push(`Potential duplicate: ${baseName} in both mobile and native`);
        }
      }
    }

    const platformCount = [structure.web, structure.mobile, structure.native].filter(Boolean).length;
    const status = structure.issues.length > 0 ? 'warning' : 
                  platformCount > 1 && structure.sharedLogic ? 'success' : 
                  platformCount > 1 ? 'warning' : 'info';

    return {
      status,
      message: `${platformCount} platforms, shared logic: ${structure.sharedLogic ? 'yes' : 'no'}`,
      details: structure
    };
  }

  async checkDesignSystemUsage(brickPath) {
    const files = await this.findFiles(brickPath, /\.(js|jsx|ts|tsx)$/);
    let designSystemUsage = {
      imports: 0,
      vegasGold: 0,
      toastUsage: 0,
      alertUsage: 0,
      customColors: 0
    };

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      
      // Design system imports
      if (content.includes('@bricksOS/design-system') || content.includes('ODVButton')) {
        designSystemUsage.imports++;
      }

      // Vegas Gold usage
      if (content.includes('#AEA36D') || content.includes('vegas-')) {
        designSystemUsage.vegasGold++;
      }

      // Toast vs Alert
      if (content.includes('toast.') || content.includes('useToast')) {
        designSystemUsage.toastUsage++;
      }
      if (content.includes('alert(')) {
        designSystemUsage.alertUsage++;
      }

      // Custom colors (potential design system violations)
      const colorMatches = content.match(/#[0-9A-Fa-f]{6}/g);
      if (colorMatches) {
        designSystemUsage.customColors += colorMatches.filter(color => 
          color !== '#AEA36D' && !color.match(/#[fF]{6}|#000000|#ffffff/)
        ).length;
      }
    }

    const status = designSystemUsage.alertUsage > 0 ? 'error' :
                  designSystemUsage.customColors > 5 ? 'warning' : 
                  designSystemUsage.toastUsage > 0 ? 'success' : 'info';

    return {
      status,
      message: `Toast: ${designSystemUsage.toastUsage}, Alert: ${designSystemUsage.alertUsage}, Custom colors: ${designSystemUsage.customColors}`,
      details: designSystemUsage
    };
  }

  async checkSyntaxErrors(brickPath) {
    const files = await this.findFiles(brickPath, /\.(js|jsx|ts|tsx)$/);
    const errors = [];

    for (const file of files.slice(0, 10)) { // Limit for performance
      try {
        // Quick syntax check by attempting to parse
        const content = fs.readFileSync(file, 'utf8');
        
        // Common syntax error patterns
        const issues = [];
        
        // Unmatched brackets
        const openBrackets = (content.match(/\{/g) || []).length;
        const closeBrackets = (content.match(/\}/g) || []).length;
        if (openBrackets !== closeBrackets) {
          issues.push('Unmatched curly braces');
        }

        // Unmatched parentheses
        const openParens = (content.match(/\(/g) || []).length;
        const closeParens = (content.match(/\)/g) || []).length;
        if (openParens !== closeParens) {
          issues.push('Unmatched parentheses');
        }

        // Missing semicolons in key places
        if (content.match(/}\s*catch|}\s*finally/) && !content.includes(';')) {
          issues.push('Potential missing semicolons');
        }

        if (issues.length > 0) {
          errors.push(`${path.basename(file)}: ${issues.join(', ')}`);
        }

      } catch (err) {
        errors.push(`${path.basename(file)}: ${err.message}`);
      }
    }

    return {
      status: errors.length > 0 ? 'error' : 'success',
      message: `${errors.length} syntax issues found`,
      details: errors
    };
  }

  async checkImports(brickPath) {
    const files = await this.findFiles(brickPath, /\.(js|jsx|ts|tsx)$/);
    const issues = [];

    for (const file of files.slice(0, 15)) { // Limit for performance
      const content = fs.readFileSync(file, 'utf8');
      const importLines = content.split('\n').filter(line => line.trim().startsWith('import'));
      
      for (const importLine of importLines) {
        // Check for common problematic imports
        if (importLine.includes('../../../') || importLine.includes('../../../../')) {
          issues.push(`${path.basename(file)}: Deep relative import - ${importLine.trim()}`);
        }
        
        if (importLine.includes('@/') && !importLine.includes('@bricksOS')) {
          // Verify alias resolves
          const alias = importLine.match(/@\/(\w+)/)?.[1];
          if (alias && !fs.existsSync(`odv-miracles/src/${alias}`)) {
            issues.push(`${path.basename(file)}: Broken alias import - ${importLine.trim()}`);
          }
        }
      }
    }

    return {
      status: issues.length > 0 ? 'warning' : 'success',
      message: `${issues.length} import issues`,
      details: issues
    };
  }

  async checkBrickStructure(brickPath) {
    const required = ['README.md', 'CERTIFICATE.md'];
    const optional = ['agent.config.js', 'components', 'services'];
    
    const structure = {
      hasRequired: required.every(file => fs.existsSync(path.join(brickPath, file))),
      hasOptional: optional.filter(file => fs.existsSync(path.join(brickPath, file))),
      extraMdFiles: []
    };

    // Check for extra .md files (violates BRICK_STANDARD)
    const files = fs.readdirSync(brickPath);
    structure.extraMdFiles = files.filter(file => 
      file.endsWith('.md') && !required.includes(file)
    );

    const status = !structure.hasRequired ? 'error' :
                  structure.extraMdFiles.length > 0 ? 'warning' : 'success';

    return {
      status,
      message: `Required: ${structure.hasRequired}, Extra MD: ${structure.extraMdFiles.length}`,
      details: structure
    };
  }

  async checkPerformanceIssues(brickPath) {
    const files = await this.findFiles(brickPath, /\.(js|jsx|ts|tsx)$/);
    const issues = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const stats = fs.statSync(file);
      
      // Large file check
      if (stats.size > 50000) { // 50KB
        issues.push(`${path.basename(file)}: Large file (${Math.round(stats.size/1024)}KB)`);
      }

      // Performance anti-patterns
      if (content.includes('useEffect(() => {') && content.includes('setInterval')) {
        issues.push(`${path.basename(file)}: Potential memory leak - setInterval in useEffect`);
      }

      if ((content.match(/useState\(/g) || []).length > 15) {
        issues.push(`${path.basename(file)}: Excessive useState hooks (>15)`);
      }
    }

    return {
      status: issues.length > 0 ? 'warning' : 'success',
      message: `${issues.length} performance issues`,
      details: issues
    };
  }

  calculateHealthScore(checks) {
    let score = 100;
    
    Object.values(checks).forEach(check => {
      if (check.status === 'error') score -= 20;
      else if (check.status === 'warning') score -= 10;
    });

    return Math.max(0, score);
  }

  displayBrickHealth(brickHealth) {
    const { healthScore, name } = brickHealth;
    const emoji = healthScore >= 90 ? '🟢' : healthScore >= 70 ? '🟡' : '🔴';
    
    this.context.ui.info(`${emoji} ${name}: ${healthScore}/100`);
    
    if (brickHealth.issues.length > 0) {
      brickHealth.issues.forEach(issue => this.context.ui.error(`  ❌ ${issue}`));
    }
    
    if (brickHealth.warnings.length > 0) {
      brickHealth.warnings.slice(0, 3).forEach(warning => 
        this.context.ui.warn(`  ⚠️  ${warning}`)
      );
    }
  }

  async autoFixBrick(brickName, brickHealth) {
    this.context.ui.step(`🔧 Auto-fixing ${brickName}...`);
    
    // Delegate to appropriate specialist agent
    if (brickHealth.checks.syntaxErrors.status === 'error') {
      await this.context.ai.task({
        description: `Fix syntax errors in ${brickName}`,
        prompt: `Fix syntax errors in bricksOS/${brickName}. Focus on: ${brickHealth.checks.syntaxErrors.details.join(', ')}`,
        subagent_type: 'general-purpose'
      });
    }

    if (brickHealth.checks.designSystem.details.alertUsage > 0) {
      await this.context.ai.task({
        description: `Replace alerts with toast in ${brickName}`,
        prompt: `Replace alert() calls with professional toast notifications in bricksOS/${brickName}`,
        subagent_type: 'brick-refactor-specialist'
      });
    }
  }

  generateSummary() {
    const { ecosystem, bricks } = this.results;
    const criticalBricks = Object.values(bricks).filter(b => b.healthScore < 50);
    const warningBricks = Object.values(bricks).filter(b => b.healthScore < 80 && b.healthScore >= 50);

    this.context.ui.info(`\n📊 Ecosystem Health Summary:`);
    this.context.ui.info(`  • Total Bricks: ${ecosystem.totalBricks}`);
    this.context.ui.info(`  • Healthy (80+): ${ecosystem.healthyBricks}`);
    this.context.ui.info(`  • Warning (50-79): ${warningBricks.length}`);
    this.context.ui.info(`  • Critical (<50): ${criticalBricks.length}`);

    if (criticalBricks.length > 0) {
      this.context.ui.error(`\n🚨 Critical Bricks Need Attention:`);
      criticalBricks.forEach(brick => {
        this.context.ui.error(`  • ${brick.name}: ${brick.healthScore}/100`);
      });
    }
  }

  async updateMatrix() {
    const matrixPath = 'bricks.json';
    fs.writeFileSync(matrixPath, JSON.stringify(this.results, null, 2));
  }

  async findFiles(dir, pattern) {
    if (!fs.existsSync(dir)) return [];
    
    const files = [];
    const walk = (currentDir) => {
      const items = fs.readdirSync(currentDir, { withFileTypes: true });
      for (const item of items) {
        const fullPath = path.join(currentDir, item.name);
        if (item.isDirectory() && !item.name.startsWith('.') && item.name !== 'node_modules') {
          walk(fullPath);
        } else if (item.isFile() && pattern.test(item.name)) {
          files.push(fullPath);
        }
      }
    };
    walk(dir);
    return files;
  }
}

async function generateHealthReport(context) {
  context.ui.step('📋 Generating health dashboard...');
  
  if (!fs.existsSync('bricks.json')) {
    context.ui.error('No health data found. Run /health-inspector --autonomous first');
    return;
  }

  const data = JSON.parse(fs.readFileSync('bricks.json', 'utf8'));
  
  // Generate markdown report
  const report = `# 🏥 BricksOS Health Dashboard
  
**Generated:** ${new Date().toISOString()}  
**Total Bricks:** ${data.ecosystem.totalBricks}  
**Healthy Bricks:** ${data.ecosystem.healthyBricks}  

## 🎯 Health Scores

${Object.values(data.bricks)
  .sort((a, b) => b.healthScore - a.healthScore)
  .map(brick => {
    const emoji = brick.healthScore >= 90 ? '🟢' : brick.healthScore >= 70 ? '🟡' : '🔴';
    return `${emoji} **${brick.name}**: ${brick.healthScore}/100`;
  }).join('\n')}

## 🚨 Critical Issues

${Object.values(data.bricks)
  .filter(brick => brick.issues.length > 0)
  .map(brick => `### ${brick.name}\n${brick.issues.map(issue => `- ❌ ${issue}`).join('\n')}`)
  .join('\n\n')}

---
*Generated by BricksOS Health Inspector*`;

  fs.writeFileSync('HEALTH-REPORT.md', report);
  context.ui.success('📊 Health report saved: HEALTH-REPORT.md');
}

export default command;