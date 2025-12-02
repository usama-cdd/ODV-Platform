#!/usr/bin/env node

/**
 * 🚀 LIFT Brick Selector
 * Selects the next highest priority brick to process
 */

const fs = require('fs');

class BrickSelector {
    constructor(stateFile) {
        this.state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    }

    selectNextBrick() {
        // If no errors, we're complete
        if (this.state.total_errors === 0) {
            return 'COMPLETE';
        }

        // If no prioritized bricks, something went wrong
        if (!this.state.prioritized_bricks || this.state.prioritized_bricks.length === 0) {
            console.error('❌ No prioritized bricks found. Run analysis first.');
            return null;
        }

        // Find first uncompleted brick
        for (const brick of this.state.prioritized_bricks) {
            if (!this.state.completed_bricks.includes(brick.name)) {
                // Update state to mark this as current brick
                this.updateCurrentBrick(brick.name);
                return brick.name;
            }
        }

        // All bricks completed but still have errors - restart cycle
        console.log('⚠️ All bricks processed but errors remain. Starting new analysis cycle...');
        this.resetCycle();
        return 'REANALYZE';
    }

    updateCurrentBrick(brickName) {
        this.state.current_brick = brickName;
        this.state.last_update = new Date().toISOString();
        this.saveStat();
    }

    resetCycle() {
        this.state.cycle_count = (this.state.cycle_count || 0) + 1;
        this.state.completed_bricks = [];
        this.state.current_brick = null;
        this.state.last_update = new Date().toISOString();
        this.saveStat();
    }

    markBrickComplete(brickName) {
        if (!this.state.completed_bricks) {
            this.state.completed_bricks = [];
        }
        
        if (!this.state.completed_bricks.includes(brickName)) {
            this.state.completed_bricks.push(brickName);
        }

        this.state.current_brick = null;
        this.state.last_update = new Date().toISOString();
        this.saveStat();
    }

    getBrickPriority(brickName) {
        if (!this.state.prioritized_bricks) return -1;
        
        const index = this.state.prioritized_bricks.findIndex(b => b.name === brickName);
        return index;
    }

    getBrickInfo(brickName) {
        if (!this.state.errors_by_brick || !this.state.errors_by_brick[brickName]) {
            return null;
        }

        return {
            name: brickName,
            ...this.state.errors_by_brick[brickName],
            priority: this.getBrickPriority(brickName),
            completed: this.state.completed_bricks.includes(brickName)
        };
    }

    // Critical brick prioritization - these need fixing first
    getCriticalBricks() {
        const criticalBricks = ['assignments', 'valets', 'clients', 'finance'];
        
        return this.state.prioritized_bricks
            .filter(brick => criticalBricks.includes(brick.name))
            .filter(brick => !this.state.completed_bricks.includes(brick.name));
    }

    // Get bricks that are causing the most issues
    getHighImpactBricks() {
        return this.state.prioritized_bricks
            .filter(brick => brick.error_count > 10)
            .filter(brick => !this.state.completed_bricks.includes(brick.name))
            .slice(0, 3);
    }

    // Get recommendations for next steps
    getRecommendations() {
        const critical = this.getCriticalBricks();
        const highImpact = this.getHighImpactBricks();
        
        const recommendations = [];

        if (critical.length > 0) {
            recommendations.push({
                type: 'critical',
                message: `🚨 Focus on critical bricks: ${critical.map(b => b.name).join(', ')}`,
                bricks: critical
            });
        }

        if (highImpact.length > 0) {
            recommendations.push({
                type: 'high-impact',
                message: `🔥 High impact bricks (>10 errors): ${highImpact.map(b => b.name).join(', ')}`,
                bricks: highImpact
            });
        }

        const remaining = this.state.prioritized_bricks.length - this.state.completed_bricks.length;
        if (remaining <= 3) {
            recommendations.push({
                type: 'final-push',
                message: `🏁 Final push - only ${remaining} bricks remaining!`,
                bricks: []
            });
        }

        return recommendations;
    }

    saveStat() {
        fs.writeFileSync(this.stateFile, JSON.stringify(this.state, null, 2));
    }
}

// Main execution
if (require.main === module) {
    const args = process.argv.slice(2);
    if (args.length < 1) {
        console.error('Usage: node brick-selector.js <state-file> [action] [brick-name]');
        process.exit(1);
    }

    const [stateFile, action, brickName] = args;
    
    try {
        if (!fs.existsSync(stateFile)) {
            console.log('❌ No LIFT session found. Run ./lift to start.');
            process.exit(1);
        }

        const selector = new BrickSelector(stateFile);
        
        if (action === 'complete' && brickName) {
            selector.markBrickComplete(brickName);
            console.log(`✅ Marked ${brickName} as complete`);
        } else if (action === 'info' && brickName) {
            const info = selector.getBrickInfo(brickName);
            if (info) {
                console.log(JSON.stringify(info, null, 2));
            } else {
                console.log(`❌ No information found for brick: ${brickName}`);
            }
        } else if (action === 'recommendations') {
            const recommendations = selector.getRecommendations();
            recommendations.forEach(rec => {
                console.log(rec.message);
            });
        } else {
            // Default: select next brick
            const nextBrick = selector.selectNextBrick();
            console.log(nextBrick);
        }
        
    } catch (error) {
        console.error('❌ Error in brick selection:', error.message);
        process.exit(1);
    }
}

module.exports = BrickSelector;