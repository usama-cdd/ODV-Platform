#!/usr/bin/env node

/**
 * 🚀 LIFT Status Reporter
 * Shows current progress and statistics
 */

const fs = require('fs');

class StatusReporter {
    constructor(stateFile) {
        this.state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    }

    generateReport() {
        console.log('══════════════════════════════════════════════════════════');
        console.log('                   🚀 LIFT System Status');
        console.log('══════════════════════════════════════════════════════════');
        console.log();

        // Session info
        console.log(`📅 Session ID: ${this.state.session_id}`);
        console.log(`⏰ Started: ${new Date(this.state.start_time).toLocaleString()}`);
        console.log(`🔄 Cycle Count: ${this.state.cycle_count || 0}`);
        console.log(`📊 Last Update: ${new Date(this.state.last_update).toLocaleString()}`);
        console.log();

        // Error summary
        console.log('🎯 ERROR SUMMARY');
        console.log(`   Total Errors: ${this.state.total_errors || 0}`);
        
        if (this.state.errors_by_brick) {
            const brickCount = Object.keys(this.state.errors_by_brick).length;
            console.log(`   Affected Bricks: ${brickCount}`);
            console.log();

            // Show top problematic bricks
            if (this.state.prioritized_bricks && this.state.prioritized_bricks.length > 0) {
                console.log('🔥 TOP PRIORITY BRICKS');
                this.state.prioritized_bricks.slice(0, 8).forEach((brick, index) => {
                    const status = this.state.completed_bricks.includes(brick.name) ? '✅' : '❌';
                    const current = this.state.current_brick === brick.name ? ' 👈 CURRENT' : '';
                    console.log(`   ${index + 1}. ${status} ${brick.name}: ${brick.error_count} errors in ${brick.file_count} files${current}`);
                });
                console.log();
            }
        }

        // Progress tracking
        if (this.state.completed_bricks && this.state.completed_bricks.length > 0) {
            console.log('✅ COMPLETED BRICKS');
            this.state.completed_bricks.forEach(brick => {
                console.log(`   ✓ ${brick}`);
            });
            console.log();
        }

        // Current focus
        if (this.state.current_brick) {
            console.log('🎯 CURRENT FOCUS');
            console.log(`   Working on: ${this.state.current_brick}`);
            
            if (this.state.errors_by_brick && this.state.errors_by_brick[this.state.current_brick]) {
                const brickData = this.state.errors_by_brick[this.state.current_brick];
                console.log(`   Errors: ${brickData.total}`);
                console.log(`   Files: ${brickData.files ? brickData.files.length : 0}`);
                
                // Show error types
                const errorTypes = Object.keys(brickData)
                    .filter(key => typeof brickData[key] === 'number' && key !== 'total' && brickData[key] > 0);
                
                if (errorTypes.length > 0) {
                    console.log(`   Types: ${errorTypes.join(', ')}`);
                }
            }
            console.log();
        }

        // Success condition
        if (this.state.total_errors === 0) {
            console.log('🏆 SUCCESS: Zero errors detected!');
            console.log('🎉 All bricks are clean and ready for production!');
        } else {
            console.log(`⚠️  ${this.state.total_errors} errors remaining`);
            const progress = this.state.completed_bricks ? this.state.completed_bricks.length : 0;
            const total = this.state.prioritized_bricks ? this.state.prioritized_bricks.length : 0;
            if (total > 0) {
                const percentage = Math.round((progress / total) * 100);
                console.log(`📈 Progress: ${progress}/${total} bricks completed (${percentage}%)`);
            }
        }

        console.log();
        console.log('══════════════════════════════════════════════════════════');
    }

    getDetailedBrickInfo(brickName) {
        if (!this.state.errors_by_brick || !this.state.errors_by_brick[brickName]) {
            console.log(`❌ No data found for brick: ${brickName}`);
            return;
        }

        const brick = this.state.errors_by_brick[brickName];
        
        console.log(`📋 DETAILED ANALYSIS: ${brickName}`);
        console.log('──────────────────────────────────────');
        console.log(`Total Errors: ${brick.total}`);
        console.log(`Affected Files: ${brick.files ? brick.files.length : 0}`);
        console.log();

        // Error breakdown by type
        console.log('Error Types:');
        Object.keys(brick)
            .filter(key => typeof brick[key] === 'number' && key !== 'total' && brick[key] > 0)
            .forEach(type => {
                console.log(`  ${type}: ${brick[type]}`);
            });

        console.log();

        // File list
        if (brick.files && brick.files.length > 0) {
            console.log('Affected Files:');
            brick.files.slice(0, 10).forEach(file => {
                console.log(`  📄 ${file}`);
            });
            
            if (brick.files.length > 10) {
                console.log(`  ... and ${brick.files.length - 10} more files`);
            }
        }
    }
}

// Main execution
if (require.main === module) {
    const args = process.argv.slice(2);
    if (args.length < 1) {
        console.error('Usage: node status-reporter.js <state-file> [brick-name]');
        process.exit(1);
    }

    const [stateFile, brickName] = args;
    
    try {
        if (!fs.existsSync(stateFile)) {
            console.log('❌ No LIFT session found. Run ./lift to start.');
            process.exit(1);
        }

        const reporter = new StatusReporter(stateFile);
        
        if (brickName) {
            reporter.getDetailedBrickInfo(brickName);
        } else {
            reporter.generateReport();
        }
        
    } catch (error) {
        console.error('❌ Error generating status report:', error.message);
        process.exit(1);
    }
}

module.exports = StatusReporter;