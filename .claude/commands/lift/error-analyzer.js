#!/usr/bin/env node

/**
 * 🚀 LIFT Error Analyzer
 * Parses npm run dev errors and categorizes by brick
 */

const fs = require('fs');
const path = require('path');

class ErrorAnalyzer {
    constructor() {
        this.brickErrorCounts = {};
        this.totalErrors = 0;
        this.errorDetails = [];
        
        // Define bricks to include (exclude voice as it's React Native)
        this.includedBricks = [
            'assignments', 'valets', 'clients', 'finance', 'services', 
            'products', 'badges', 'apparel', 'merch', 'parkology',
            'scheduler', 'payments', 'analytics', 'notifications',
            'reports', 'inventory', 'roster', 'communication'
        ];
    }

    parseErrorLog(logContent) {
        const lines = logContent.split('\n');
        let currentError = null;
        
        for (const line of lines) {
            // Look for error patterns
            if (line.includes('✘') && line.includes('ERROR')) {
                if (currentError) {
                    this.processError(currentError);
                }
                
                // Start new error
                currentError = {
                    message: this.extractErrorMessage(line),
                    file: null,
                    line: null,
                    column: null,
                    brick: null,
                    type: this.categorizeErrorType(line)
                };
            }
            
            // Look for file path information
            if (currentError && line.includes('../bricksOS/')) {
                const fileMatch = line.match(/\.\.\/bricksOS\/([^/]+)\/(.+):(\d+):(\d+):/);
                if (fileMatch) {
                    currentError.file = `bricksOS/${fileMatch[1]}/${fileMatch[2]}`;
                    currentError.brick = fileMatch[1];
                    currentError.line = parseInt(fileMatch[3]);
                    currentError.column = parseInt(fileMatch[4]);
                }
            }
        }
        
        // Process the last error
        if (currentError) {
            this.processError(currentError);
        }
    }

    extractErrorMessage(line) {
        // Extract the main error message from the colored output
        const match = line.match(/ERROR.*?\[0m\s+\[1m(.+?)\[0m/);
        return match ? match[1] : line.replace(/\x1b\[[0-9;]*m/g, '').trim();
    }

    categorizeErrorType(message) {
        if (message.includes('Expected') && (message.includes('")"') || message.includes('semicolon'))) {
            return 'syntax';
        }
        if (message.includes('Unexpected')) {
            return 'syntax';
        }
        if (message.includes('finally')) {
            return 'control-flow';
        }
        if (message.includes('import') || message.includes('export')) {
            return 'module';
        }
        if (message.includes('Cannot find')) {
            return 'resolution';
        }
        return 'other';
    }

    processError(error) {
        if (!error.brick || !this.includedBricks.includes(error.brick)) {
            return; // Skip voice brick and unknown bricks
        }

        this.totalErrors++;
        
        if (!this.brickErrorCounts[error.brick]) {
            this.brickErrorCounts[error.brick] = {
                total: 0,
                syntax: 0,
                'control-flow': 0,
                module: 0,
                resolution: 0,
                other: 0,
                files: new Set()
            };
        }
        
        this.brickErrorCounts[error.brick].total++;
        this.brickErrorCounts[error.brick][error.type]++;
        this.brickErrorCounts[error.brick].files.add(error.file);
        
        this.errorDetails.push(error);
    }

    generateReport() {
        // Convert sets to arrays for JSON serialization
        const brickErrors = {};
        Object.keys(this.brickErrorCounts).forEach(brick => {
            brickErrors[brick] = {
                ...this.brickErrorCounts[brick],
                files: Array.from(this.brickErrorCounts[brick].files)
            };
        });

        return {
            timestamp: new Date().toISOString(),
            total_errors: this.totalErrors,
            errors_by_brick: brickErrors,
            error_details: this.errorDetails,
            prioritized_bricks: this.getPrioritizedBricks()
        };
    }

    getPrioritizedBricks() {
        // Sort bricks by error count (highest first)
        return Object.keys(this.brickErrorCounts)
            .sort((a, b) => this.brickErrorCounts[b].total - this.brickErrorCounts[a].total)
            .map(brick => ({
                name: brick,
                error_count: this.brickErrorCounts[brick].total,
                file_count: this.brickErrorCounts[brick].files.size,
                primary_issues: this.getTopErrorTypes(brick)
            }));
    }

    getTopErrorTypes(brick) {
        const counts = this.brickErrorCounts[brick];
        return Object.keys(counts)
            .filter(key => typeof counts[key] === 'number' && key !== 'total')
            .sort((a, b) => counts[b] - counts[a])
            .slice(0, 3)
            .filter(type => counts[type] > 0);
    }
}

// Main execution
if (require.main === module) {
    const args = process.argv.slice(2);
    if (args.length < 2) {
        console.error('Usage: node error-analyzer.js <log-file> <state-file>');
        process.exit(1);
    }

    const [logFile, stateFile] = args;
    
    try {
        const logContent = fs.readFileSync(logFile, 'utf8');
        const analyzer = new ErrorAnalyzer();
        
        analyzer.parseErrorLog(logContent);
        const report = analyzer.generateReport();
        
        // Update state file
        let state = {};
        if (fs.existsSync(stateFile)) {
            state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
        }
        
        state.total_errors = report.total_errors;
        state.errors_by_brick = report.errors_by_brick;
        state.prioritized_bricks = report.prioritized_bricks;
        state.last_analysis = report.timestamp;
        state.last_update = new Date().toISOString();
        
        fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
        
        console.log(`✅ Analysis complete: ${report.total_errors} errors across ${Object.keys(report.errors_by_brick).length} bricks`);
        
        // Show top 5 problematic bricks
        if (report.prioritized_bricks.length > 0) {
            console.log('\n🎯 Top Priority Bricks:');
            report.prioritized_bricks.slice(0, 5).forEach((brick, index) => {
                console.log(`  ${index + 1}. ${brick.name}: ${brick.error_count} errors in ${brick.file_count} files`);
            });
        }
        
    } catch (error) {
        console.error('❌ Error analyzing logs:', error.message);
        process.exit(1);
    }
}

module.exports = ErrorAnalyzer;