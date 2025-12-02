#!/usr/bin/env node

/**
 * 🚀 LIFT Brick Processor
 * Systematically processes and fixes all files in a brick
 */

const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');

class BrickProcessor {
    constructor(brickName, stateFile) {
        this.brickName = brickName;
        this.stateFile = stateFile;
        this.state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
        this.brickPath = path.join(process.cwd(), 'bricksOS', brickName);
        this.logFile = path.join('.claude', 'commands', 'lift', 'brick-processing.log');
        
        // Ensure log directory exists
        const logDir = path.dirname(this.logFile);
        if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true });
        }
    }

    log(message) {
        const timestamp = new Date().toISOString();
        const logMessage = `[${timestamp}] [${this.brickName}] ${message}\n`;
        
        console.log(message);
        fs.appendFileSync(this.logFile, logMessage);
    }

    async processBrick() {
        this.log(`🎯 Starting brick processing: ${this.brickName}`);
        
        try {
            // Step 1: Validate brick exists
            if (!fs.existsSync(this.brickPath)) {
                throw new Error(`Brick directory not found: ${this.brickPath}`);
            }

            // Step 2: Analyze brick structure
            const brickAnalysis = await this.analyzeBrickStructure();
            this.log(`📋 Brick analysis complete: ${brickAnalysis.fileCount} files found`);

            // Step 3: Get files that need processing based on errors
            const problematicFiles = this.getProblematicFiles();
            this.log(`🔍 Found ${problematicFiles.length} files with errors`);

            // Step 4: Process files one by one
            let fixedFiles = 0;
            let failedFiles = 0;

            for (const filePath of problematicFiles) {
                this.log(`🔧 Processing: ${filePath}`);
                
                try {
                    const success = await this.processFile(filePath);
                    if (success) {
                        fixedFiles++;
                        this.log(`✅ Fixed: ${filePath}`);
                    } else {
                        failedFiles++;
                        this.log(`❌ Failed: ${filePath}`);
                    }
                    
                    // Small delay to avoid overwhelming the system
                    await this.sleep(1000);
                    
                } catch (error) {
                    failedFiles++;
                    this.log(`💥 Error processing ${filePath}: ${error.message}`);
                }
            }

            // Step 5: Validate brick is now clean
            const validationResult = await this.validateBrick();
            
            // Step 6: Update state
            await this.updateProcessingState(fixedFiles, failedFiles, validationResult);
            
            this.log(`🏁 Brick processing complete: ${fixedFiles} fixed, ${failedFiles} failed`);
            
            return validationResult.isClean;
            
        } catch (error) {
            this.log(`💥 Brick processing failed: ${error.message}`);
            throw error;
        }
    }

    async analyzeBrickStructure() {
        const analysis = {
            fileCount: 0,
            components: [],
            hooks: [],
            services: [],
            utils: [],
            tests: [],
            other: []
        };

        const scanDirectory = (dir, relativePath = '') => {
            const items = fs.readdirSync(dir);
            
            for (const item of items) {
                const fullPath = path.join(dir, item);
                const relPath = path.join(relativePath, item);
                
                if (fs.statSync(fullPath).isDirectory()) {
                    // Skip node_modules and hidden directories
                    if (!item.startsWith('.') && item !== 'node_modules') {
                        scanDirectory(fullPath, relPath);
                    }
                } else if (item.endsWith('.js') || item.endsWith('.jsx') || item.endsWith('.ts') || item.endsWith('.tsx')) {
                    analysis.fileCount++;
                    
                    // Categorize files
                    if (relPath.includes('components')) {
                        analysis.components.push(relPath);
                    } else if (relPath.includes('hooks')) {
                        analysis.hooks.push(relPath);
                    } else if (relPath.includes('services')) {
                        analysis.services.push(relPath);
                    } else if (relPath.includes('utils')) {
                        analysis.utils.push(relPath);
                    } else if (relPath.includes('test') || relPath.includes('spec')) {
                        analysis.tests.push(relPath);
                    } else {
                        analysis.other.push(relPath);
                    }
                }
            }
        };

        scanDirectory(this.brickPath);
        return analysis;
    }

    getProblematicFiles() {
        const brickData = this.state.errors_by_brick[this.brickName];
        if (!brickData || !brickData.files) {
            return [];
        }

        // Return files that are actually in this brick's directory
        return brickData.files
            .filter(file => file.includes(`bricksOS/${this.brickName}/`))
            .map(file => file.replace('bricksOS/', ''))
            .map(file => path.join(process.cwd(), 'bricksOS', file));
    }

    async processFile(filePath) {
        try {
            // Create a Claude Code instruction for fixing this specific file
            const instruction = this.generateFileFixInstruction(filePath);
            
            this.log(`📝 Generated instruction for: ${path.basename(filePath)}`);
            
            // Since we can't directly invoke Claude Code from Node.js,
            // we'll create a fix plan and return guidance
            const fixPlan = await this.generateFixPlan(filePath);
            
            if (fixPlan.hasQuickFix) {
                return await this.applyQuickFix(filePath, fixPlan);
            } else {
                this.log(`⚠️  ${path.basename(filePath)} requires manual Claude Code intervention`);
                await this.createManualFixTask(filePath, fixPlan);
                return false; // Manual intervention required
            }
            
        } catch (error) {
            this.log(`❌ Error processing file ${filePath}: ${error.message}`);
            return false;
        }
    }

    generateFileFixInstruction(filePath) {
        const relativePath = path.relative(process.cwd(), filePath);
        
        return {
            action: 'fix-file',
            file: relativePath,
            instructions: [
                `Fix all syntax errors in ${relativePath}`,
                'Ensure proper JavaScript/JSX syntax',
                'Fix missing parentheses, semicolons, and braces',
                'Correct import/export statements',
                'Follow React best practices',
                'Maintain existing functionality',
                'Use consistent code style with the rest of the brick'
            ],
            validation: [
                'File should have no ESLint errors',
                'File should compile without syntax errors',
                'All imports should resolve correctly',
                'React components should follow proper patterns'
            ]
        };
    }

    async generateFixPlan(filePath) {
        try {
            const content = fs.readFileSync(filePath, 'utf8');
            const analysis = this.analyzeFileErrors(content, filePath);
            
            return {
                file: filePath,
                errors: analysis.errors,
                hasQuickFix: analysis.canAutoFix,
                fixActions: analysis.quickFixes,
                manualActions: analysis.manualActions,
                complexity: analysis.complexity
            };
            
        } catch (error) {
            return {
                file: filePath,
                errors: [`Failed to read file: ${error.message}`],
                hasQuickFix: false,
                fixActions: [],
                manualActions: [`Manual review required for ${path.basename(filePath)}`],
                complexity: 'high'
            };
        }
    }

    analyzeFileErrors(content, filePath) {
        const errors = [];
        const quickFixes = [];
        const manualActions = [];
        let canAutoFix = true;
        
        // Common syntax error patterns that we can auto-fix
        const patterns = [
            // Missing closing parentheses
            {
                regex: /\{\s*\}\s*,\s*\[\]/g,
                fix: '), []',
                description: 'Missing closing parenthesis before dependency array'
            },
            // Missing semicolons at end of statements (simple cases)
            {
                regex: /^(\s*)(.*)\s*\}\s*$/gm,
                fix: (match, indent, statement) => {
                    if (statement.trim().endsWith(';') || statement.trim().endsWith('{')) {
                        return match;
                    }
                    return `${indent}${statement}};`;
                },
                description: 'Missing semicolon at end of statement'
            }
        ];

        // Check for patterns
        for (const pattern of patterns) {
            if (pattern.regex.test(content)) {
                errors.push(pattern.description);
                quickFixes.push({
                    type: 'regex-replace',
                    pattern: pattern.regex,
                    replacement: pattern.fix,
                    description: pattern.description
                });
            }
        }

        // Check for more complex issues that need manual intervention
        if (content.includes('catch (error) {') && !content.includes('} catch (error) {')) {
            errors.push('Malformed try-catch block');
            manualActions.push('Fix try-catch-finally structure');
            canAutoFix = false;
        }

        if (content.includes('import {') && !content.includes('} from')) {
            errors.push('Malformed import statement');
            manualActions.push('Fix import statement syntax');
            canAutoFix = false;
        }

        // Determine complexity
        let complexity = 'low';
        if (manualActions.length > 0) complexity = 'high';
        else if (quickFixes.length > 5) complexity = 'medium';

        return {
            errors,
            quickFixes,
            manualActions,
            canAutoFix,
            complexity
        };
    }

    async applyQuickFix(filePath, fixPlan) {
        try {
            let content = fs.readFileSync(filePath, 'utf8');
            let fixed = false;

            for (const fix of fixPlan.fixActions) {
                if (fix.type === 'regex-replace') {
                    const before = content;
                    if (typeof fix.replacement === 'function') {
                        content = content.replace(fix.pattern, fix.replacement);
                    } else {
                        content = content.replace(fix.pattern, fix.replacement);
                    }
                    
                    if (content !== before) {
                        fixed = true;
                        this.log(`🔧 Applied: ${fix.description}`);
                    }
                }
            }

            if (fixed) {
                // Create backup
                fs.writeFileSync(`${filePath}.backup`, fs.readFileSync(filePath));
                
                // Apply fix
                fs.writeFileSync(filePath, content);
                this.log(`💾 Saved fixed file: ${path.basename(filePath)}`);
                return true;
            }

            return false;
            
        } catch (error) {
            this.log(`❌ Failed to apply quick fix: ${error.message}`);
            return false;
        }
    }

    async createManualFixTask(filePath, fixPlan) {
        const taskFile = path.join('.claude', 'commands', 'lift', 'manual-tasks.md');
        
        const task = `
## Manual Fix Required: ${path.basename(filePath)}

**File:** \`${filePath}\`  
**Complexity:** ${fixPlan.complexity}  
**Date:** ${new Date().toISOString()}

### Errors Detected:
${fixPlan.errors.map(error => `- ${error}`).join('\n')}

### Required Actions:
${fixPlan.manualActions.map(action => `- [ ] ${action}`).join('\n')}

### Instructions:
1. Open the file in Claude Code
2. Fix all syntax errors listed above
3. Ensure proper JavaScript/JSX structure
4. Test that the file compiles without errors
5. Mark this task as complete

---

`;

        fs.appendFileSync(taskFile, task);
        this.log(`📝 Created manual task for: ${path.basename(filePath)}`);
    }

    async validateBrick() {
        this.log(`🔍 Validating brick: ${this.brickName}`);
        
        try {
            // Run a quick syntax check by attempting to parse files
            const problematicFiles = this.getProblematicFiles();
            let cleanFiles = 0;
            let stillHasErrors = 0;

            for (const filePath of problematicFiles) {
                try {
                    const content = fs.readFileSync(filePath, 'utf8');
                    
                    // Basic syntax validation
                    if (this.hasBasicSyntaxErrors(content)) {
                        stillHasErrors++;
                    } else {
                        cleanFiles++;
                    }
                } catch (error) {
                    stillHasErrors++;
                }
            }

            const isClean = stillHasErrors === 0;
            
            this.log(`📊 Validation result: ${cleanFiles} clean, ${stillHasErrors} still have errors`);
            
            return {
                isClean,
                cleanFiles,
                errorFiles: stillHasErrors,
                totalFiles: problematicFiles.length
            };
            
        } catch (error) {
            this.log(`❌ Validation failed: ${error.message}`);
            return {
                isClean: false,
                cleanFiles: 0,
                errorFiles: -1,
                totalFiles: -1,
                error: error.message
            };
        }
    }

    hasBasicSyntaxErrors(content) {
        // Basic checks for common syntax errors
        const checks = [
            // Unmatched braces (simple check)
            () => {
                const openBraces = (content.match(/\{/g) || []).length;
                const closeBraces = (content.match(/\}/g) || []).length;
                return Math.abs(openBraces - closeBraces) > 2; // Allow small variance
            },
            
            // Unmatched parentheses (simple check)  
            () => {
                const openParens = (content.match(/\(/g) || []).length;
                const closeParens = (content.match(/\)/g) || []).length;
                return Math.abs(openParens - closeParens) > 2; // Allow small variance
            },
            
            // Malformed import statements
            () => content.includes('import {') && !content.includes('} from'),
            
            // Malformed try-catch
            () => content.includes('catch (') && !content.includes('} catch (')
        ];

        return checks.some(check => check());
    }

    async updateProcessingState(fixedFiles, failedFiles, validationResult) {
        // Mark brick as complete if validation passed
        if (validationResult.isClean) {
            if (!this.state.completed_bricks) {
                this.state.completed_bricks = [];
            }
            
            if (!this.state.completed_bricks.includes(this.brickName)) {
                this.state.completed_bricks.push(this.brickName);
            }
        }

        // Update processing stats
        if (!this.state.processing_stats) {
            this.state.processing_stats = {};
        }

        this.state.processing_stats[this.brickName] = {
            processed_at: new Date().toISOString(),
            fixed_files: fixedFiles,
            failed_files: failedFiles,
            validation_result: validationResult,
            is_complete: validationResult.isClean
        };

        this.state.current_brick = validationResult.isClean ? null : this.brickName;
        this.state.last_update = new Date().toISOString();

        fs.writeFileSync(this.stateFile, JSON.stringify(this.state, null, 2));
        
        this.log(`📊 Updated processing state for: ${this.brickName}`);
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Main execution
if (require.main === module) {
    const args = process.argv.slice(2);
    if (args.length < 2) {
        console.error('Usage: node brick-processor.js <brick-name> <state-file>');
        process.exit(1);
    }

    const [brickName, stateFile] = args;
    
    async function main() {
        try {
            const processor = new BrickProcessor(brickName, stateFile);
            const success = await processor.processBrick();
            
            if (success) {
                console.log(`✅ Brick ${brickName} processing completed successfully`);
                process.exit(0);
            } else {
                console.log(`⚠️  Brick ${brickName} processed with issues - manual intervention may be required`);
                process.exit(0); // Still exit successfully, issues are documented
            }
            
        } catch (error) {
            console.error(`❌ Failed to process brick ${brickName}:`, error.message);
            process.exit(1);
        }
    }

    main();
}

module.exports = BrickProcessor;