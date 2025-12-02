#!/usr/bin/env node

/**
 * 🤖 LIFT Agent System - Specialized Error Resolution Agents
 * Coordinates with lift-enhanced.js to fix errors systematically
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class LiftAgentSystem {
    constructor() {
        this.agents = {
            analyzer: new ErrorAnalyzerAgent(),
            syntaxFixer: new SyntaxFixerAgent(),
            asyncFixer: new AsyncAwaitFixerAgent(),
            jsxFixer: new JSXFixerAgent(),
            validator: new ValidationAgent(),
            documenter: new DocumentationAgent()
        };
    }

    async dispatchAgent(agentType, task) {
        const agent = this.agents[agentType];
        if (!agent) {
            throw new Error(`Unknown agent type: ${agentType}`);
        }
        return await agent.execute(task);
    }

    async fixFile(filePath, errors) {
        console.log(`\n🤖 Deploying agents for: ${path.basename(filePath)}`);
        
        // Read file content
        const content = fs.readFileSync(filePath, 'utf8');
        
        // Classify errors
        const errorTypes = this.classifyErrors(errors);
        
        // Deploy appropriate agents
        let fixedContent = content;
        
        if (errorTypes['missing-bracket'].length > 0) {
            console.log('   🔧 Syntax Fixer Agent: Fixing bracket issues...');
            fixedContent = await this.agents.syntaxFixer.fixBrackets(fixedContent, errorTypes['missing-bracket']);
        }
        
        if (errorTypes['async-await'].length > 0) {
            console.log('   ⚡ Async/Await Agent: Fixing async patterns...');
            fixedContent = await this.agents.asyncFixer.fixAsyncPatterns(fixedContent, errorTypes['async-await']);
        }
        
        if (errorTypes['jsx-syntax'].length > 0) {
            console.log('   🎨 JSX Agent: Fixing JSX syntax...');
            fixedContent = await this.agents.jsxFixer.fixJSXSyntax(fixedContent, errorTypes['jsx-syntax']);
        }
        
        // Validate the fixes
        console.log('   ✅ Validator Agent: Checking fixes...');
        const isValid = await this.agents.validator.validateFile(fixedContent, filePath);
        
        if (isValid) {
            // Write fixed content
            fs.writeFileSync(filePath, fixedContent);
            console.log('   ✅ File fixed successfully!');
            
            // Document the changes
            await this.agents.documenter.documentChanges(filePath, errors, 'fixed');
            
            return true;
        } else {
            console.log('   ⚠️ Manual intervention required');
            return false;
        }
    }

    classifyErrors(errors) {
        const classified = {
            'missing-bracket': [],
            'async-await': [],
            'jsx-syntax': [],
            'try-catch': [],
            'other': []
        };
        
        errors.forEach(error => {
            if (error.type) {
                const category = classified[error.type] || classified.other;
                category.push(error);
            }
        });
        
        return classified;
    }
}

// Individual Agent Classes

class ErrorAnalyzerAgent {
    async execute(task) {
        console.log('🔍 Error Analyzer Agent: Analyzing patterns...');
        
        // Analyze error patterns and provide insights
        const patterns = {
            syntaxErrors: 0,
            asyncErrors: 0,
            jsxErrors: 0,
            importErrors: 0
        };
        
        // Parse and classify errors
        if (task.errors) {
            task.errors.forEach(error => {
                if (error.includes('await') || error.includes('async')) {
                    patterns.asyncErrors++;
                } else if (error.includes('JSX') || error.includes('<')) {
                    patterns.jsxErrors++;
                } else if (error.includes('import') || error.includes('export')) {
                    patterns.importErrors++;
                } else {
                    patterns.syntaxErrors++;
                }
            });
        }
        
        return {
            patterns,
            recommendation: this.getRecommendation(patterns),
            priority: this.calculatePriority(patterns)
        };
    }

    getRecommendation(patterns) {
        const total = Object.values(patterns).reduce((a, b) => a + b, 0);
        
        if (patterns.syntaxErrors > total * 0.5) {
            return 'Focus on syntax errors first - likely missing brackets or semicolons';
        } else if (patterns.asyncErrors > total * 0.3) {
            return 'Fix async/await patterns - ensure functions are marked async';
        } else if (patterns.jsxErrors > total * 0.3) {
            return 'Repair JSX structure - check component returns and fragments';
        } else {
            return 'Mixed errors - systematic file-by-file approach recommended';
        }
    }

    calculatePriority(patterns) {
        // Simple errors first, complex ones later
        if (patterns.syntaxErrors > 0) return 1;
        if (patterns.importErrors > 0) return 2;
        if (patterns.jsxErrors > 0) return 3;
        if (patterns.asyncErrors > 0) return 4;
        return 5;
    }
}

class SyntaxFixerAgent {
    async fixBrackets(content, errors) {
        let fixed = content;
        
        // Count brackets
        const counts = this.countBrackets(content);
        
        // Fix mismatched brackets
        if (counts.curly !== 0) {
            console.log(`      Fixing ${Math.abs(counts.curly)} curly bracket issues`);
            fixed = this.balanceBrackets(fixed, '{', '}');
        }
        
        if (counts.round !== 0) {
            console.log(`      Fixing ${Math.abs(counts.round)} parenthesis issues`);
            fixed = this.balanceBrackets(fixed, '(', ')');
        }
        
        if (counts.square !== 0) {
            console.log(`      Fixing ${Math.abs(counts.square)} square bracket issues`);
            fixed = this.balanceBrackets(fixed, '[', ']');
        }
        
        return fixed;
    }

    countBrackets(content) {
        let curly = 0, round = 0, square = 0;
        let inString = false;
        let stringChar = null;
        
        for (let i = 0; i < content.length; i++) {
            const char = content[i];
            const prevChar = content[i - 1];
            
            // Handle strings
            if ((char === '"' || char === "'" || char === '`') && prevChar !== '\\') {
                if (!inString) {
                    inString = true;
                    stringChar = char;
                } else if (char === stringChar) {
                    inString = false;
                    stringChar = null;
                }
            }
            
            if (!inString) {
                switch (char) {
                    case '{': curly++; break;
                    case '}': curly--; break;
                    case '(': round++; break;
                    case ')': round--; break;
                    case '[': square++; break;
                    case ']': square--; break;
                }
            }
        }
        
        return { curly, round, square };
    }

    balanceBrackets(content, open, close) {
        // This is a simplified version - in production, use proper AST parsing
        const lines = content.split('\n');
        let depth = 0;
        let maxDepth = 0;
        let fixed = [];
        
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            let lineDepth = 0;
            
            for (const char of line) {
                if (char === open) lineDepth++;
                if (char === close) lineDepth--;
            }
            
            depth += lineDepth;
            maxDepth = Math.max(maxDepth, depth);
            
            fixed.push(line);
            
            // Add missing closing brackets at appropriate places
            if (depth < 0 && i === lines.length - 1) {
                // Missing opening brackets
                fixed[0] = open.repeat(Math.abs(depth)) + fixed[0];
                depth = 0;
            }
        }
        
        // Add missing closing brackets at the end
        if (depth > 0) {
            fixed[fixed.length - 1] += close.repeat(depth);
        }
        
        return fixed.join('\n');
    }
}

class AsyncAwaitFixerAgent {
    async fixAsyncPatterns(content, errors) {
        let fixed = content;
        
        // Find functions that use await but aren't async
        const awaitPattern = /^(?!.*\basync\b).*\bawait\b/gm;
        const functionPattern = /(function\s+\w+\s*\([^)]*\)|const\s+\w+\s*=\s*\([^)]*\)\s*=>|\w+\s*\([^)]*\)\s*{)/g;
        
        // Find functions containing await
        const lines = fixed.split('\n');
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].includes('await') && !lines[i].includes('async')) {
                // Search backwards for function declaration
                for (let j = i; j >= Math.max(0, i - 10); j--) {
                    if (functionPattern.test(lines[j])) {
                        // Add async to function
                        if (lines[j].includes('function')) {
                            lines[j] = lines[j].replace('function', 'async function');
                        } else if (lines[j].includes('=>')) {
                            lines[j] = lines[j].replace(/(\([^)]*\))\s*=>/, 'async $1 =>');
                        } else {
                            // Method in class
                            lines[j] = 'async ' + lines[j];
                        }
                        break;
                    }
                }
            }
        }
        
        return lines.join('\n');
    }
}

class JSXFixerAgent {
    async fixJSXSyntax(content, errors) {
        let fixed = content;
        
        // Fix common JSX issues
        fixed = this.fixSelfClosingTags(fixed);
        fixed = this.fixFragments(fixed);
        fixed = this.fixConditionalRendering(fixed);
        
        return fixed;
    }

    fixSelfClosingTags(content) {
        // Fix tags that should be self-closing
        const selfClosingTags = ['img', 'input', 'br', 'hr', 'meta', 'link'];
        let fixed = content;
        
        selfClosingTags.forEach(tag => {
            const pattern = new RegExp(`<${tag}([^>]*)>(?!.*</${tag}>)`, 'g');
            fixed = fixed.replace(pattern, `<${tag}$1 />`);
        });
        
        return fixed;
    }

    fixFragments(content) {
        // Fix React fragments
        let fixed = content;
        
        // Convert <> </> to React.Fragment if needed
        fixed = fixed.replace(/<>\s*</g, '<React.Fragment><');
        fixed = fixed.replace(/>\s*<\/>/g, '></React.Fragment>');
        
        return fixed;
    }

    fixConditionalRendering(content) {
        // Fix common conditional rendering issues
        let fixed = content;
        
        // Fix ternary operators in JSX
        const ternaryPattern = /\{([^}]*)\?([^:}]*):([^}]*)\}/g;
        fixed = fixed.replace(ternaryPattern, (match, condition, truthy, falsy) => {
            // Ensure proper spacing and parentheses
            return `{${condition.trim()} ? (${truthy.trim()}) : (${falsy.trim()})}`;
        });
        
        return fixed;
    }
}

class ValidationAgent {
    async validateFile(content, filePath) {
        // Basic validation - in production, use proper parser
        try {
            // Check bracket balance
            const counts = this.countBrackets(content);
            if (counts.curly !== 0 || counts.round !== 0 || counts.square !== 0) {
                console.log('      ❌ Bracket mismatch detected');
                return false;
            }
            
            // Check for basic syntax patterns
            if (this.hasBasicSyntaxErrors(content)) {
                console.log('      ❌ Syntax errors remain');
                return false;
            }
            
            // If it's a React component, check JSX
            if (filePath.endsWith('.jsx') || filePath.endsWith('.tsx')) {
                if (!this.validateJSX(content)) {
                    console.log('      ❌ JSX validation failed');
                    return false;
                }
            }
            
            return true;
        } catch (error) {
            console.log(`      ❌ Validation error: ${error.message}`);
            return false;
        }
    }

    countBrackets(content) {
        // Reuse from SyntaxFixerAgent
        return new SyntaxFixerAgent().countBrackets(content);
    }

    hasBasicSyntaxErrors(content) {
        // Check for common syntax errors
        const patterns = [
            /\)\s*\)/,  // Double closing parenthesis
            /\}\s*\}/,  // Double closing brace
            /;;\s*$/m,  // Double semicolon
            /,\s*,/,    // Double comma
            /\.\.\./    // Check for proper spread operator usage
        ];
        
        return patterns.some(pattern => pattern.test(content));
    }

    validateJSX(content) {
        // Basic JSX validation
        const openTags = content.match(/<([A-Z][A-Za-z0-9]*)[^>]*>/g) || [];
        const closeTags = content.match(/<\/([A-Z][A-Za-z0-9]*)>/g) || [];
        
        // Check if tags are balanced (simplified)
        return openTags.length >= closeTags.length;
    }
}

class DocumentationAgent {
    async documentChanges(filePath, errors, status) {
        const logDir = path.join(__dirname, 'lift', 'logs');
        if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true });
        }
        
        const logFile = path.join(logDir, 'fixes.log');
        const entry = {
            timestamp: new Date().toISOString(),
            file: filePath,
            errorCount: errors.length,
            status: status,
            errors: errors.map(e => e.type || 'unknown')
        };
        
        // Append to log
        fs.appendFileSync(logFile, JSON.stringify(entry) + '\n');
        
        // Update progress file
        this.updateProgress(filePath, status);
    }

    updateProgress(filePath, status) {
        const progressFile = path.join(__dirname, 'lift', 'progress.json');
        let progress = {};
        
        if (fs.existsSync(progressFile)) {
            progress = JSON.parse(fs.readFileSync(progressFile, 'utf8'));
        }
        
        progress[filePath] = {
            status: status,
            timestamp: new Date().toISOString()
        };
        
        fs.writeFileSync(progressFile, JSON.stringify(progress, null, 2));
    }
}

// Export for use by other scripts
module.exports = LiftAgentSystem;

// If run directly, show agent info
if (require.main === module) {
    console.log(`
🤖 LIFT Agent System

Available Agents:
  📊 Error Analyzer    - Analyzes and classifies errors
  🔧 Syntax Fixer      - Fixes bracket and syntax issues
  ⚡ Async/Await Fixer - Corrects async patterns
  🎨 JSX Fixer         - Repairs JSX syntax
  ✅ Validator         - Validates fixes
  📝 Documenter        - Documents changes

Usage:
  This module is used by lift-enhanced.js
  Agents are dispatched automatically based on error types
    `);
}