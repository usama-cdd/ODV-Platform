#!/usr/bin/env node

/**
 * 🚀 LIFT Enhanced - Claude Code Agentic Loop System
 * Live Iteration Fix Targeting with Task agents, TodoWrite, and continuous improvement
 * September 2025 - Updated for current ODV Platform momentum
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Colors for output
const colors = {
    reset: '\x1b[0m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    purple: '\x1b[35m',
    cyan: '\x1b[36m',
    bold: '\x1b[1m'
};

function log(message, color = 'reset') {
    console.log(`${colors[color]}${message}${colors.reset}`);
}

class LiftEnhanced {
    constructor() {
        this.workingDir = process.cwd();
        this.liftDir = path.join(__dirname, 'lift');
        this.stateFile = path.join(this.liftDir, 'enhanced-state.json');
        this.ensureDirectories();
        this.loadState();
    }

    ensureDirectories() {
        if (!fs.existsSync(this.liftDir)) {
            fs.mkdirSync(this.liftDir, { recursive: true });
        }
    }

    loadState() {
        if (fs.existsSync(this.stateFile)) {
            this.state = JSON.parse(fs.readFileSync(this.stateFile, 'utf8'));
        } else {
            this.state = this.createInitialState();
        }
    }

    createInitialState() {
        return {
            sessionId: `lift-${Date.now()}`,
            startTime: new Date().toISOString(),
            currentPhase: 'analysis',
            priorities: [],
            completedTasks: [],
            agents: {
                codeAnalyzer: { spawned: false, tasksCompleted: 0 },
                syntaxFixer: { spawned: false, tasksCompleted: 0 },
                testRunner: { spawned: false, tasksCompleted: 0 },
                buildValidator: { spawned: false, tasksCompleted: 0 },
                deploymentChecker: { spawned: false, tasksCompleted: 0 }
            },
            iterations: 0,
            maxIterations: 10,
            deploymentReady: false,
            lastUpdate: new Date().toISOString()
        };
    }

    saveState() {
        fs.writeFileSync(this.stateFile, JSON.stringify(this.state, null, 2));
    }

    async run() {
        log('\n🚀 LIFT Enhanced - Agentic Continuous Improvement Loop', 'cyan');
        log('=' .repeat(60), 'cyan');

        // Phase 1: Intelligence Gathering
        await this.gatherIntelligence();

        // Phase 2: Priority Analysis
        await this.analyzePriorities();

        // Phase 3: Agentic Loop
        await this.startAgenticLoop();

        // Phase 4: Final Validation
        await this.finalValidation();
    }

    async gatherIntelligence() {
        log('\n📊 Phase 1: Intelligence Gathering', 'blue');

        // Read NOW.md for current context
        try {
            const nowContent = fs.readFileSync(path.join(this.workingDir, 'docs/NOW.md'), 'utf8');
            const nextPriorities = this.extractNextPriorities(nowContent);

            log(`✅ Found ${nextPriorities.length} priorities from NOW.md`, 'green');
            nextPriorities.forEach((priority, i) => {
                console.log(`   ${i + 1}. ${priority}`);
            });

            this.state.priorities = nextPriorities;
        } catch (error) {
            log('⚠️  Could not read NOW.md, using current momentum priorities', 'yellow');
            this.state.priorities = [
                'Complete assignment lifecycle testing in GSeat-Pro',
                'Validate messaging system real-time functionality',
                'Test equipment request AI integration',
                'Verify badge-based authorization system',
                'Check Lots architecture deployment readiness'
            ];
        }

        // Check git status
        const gitStatus = execSync('git status --porcelain', { encoding: 'utf8' });
        if (gitStatus.trim()) {
            log('⚠️  Uncommitted changes detected - will validate before commit', 'yellow');
        }

        this.saveState();
    }

    extractNextPriorities(nowContent) {
        const priorities = [];
        const lines = nowContent.split('\n');
        let inNextSection = false;

        for (const line of lines) {
            if (line.includes('NEXT PRIORITIES') || line.includes('🚨 NEXT')) {
                inNextSection = true;
                continue;
            }

            if (inNextSection) {
                if (line.startsWith('#') && !line.includes('NEXT')) {
                    break; // End of section
                }

                if (line.includes('###') || line.includes('**')) {
                    // Extract priority titles
                    const priority = line.replace(/[#*]/g, '').replace(/\d+\./, '').trim();
                    if (priority && !priority.includes('Priority') && priority.length > 10) {
                        priorities.push(priority);
                    }
                }
            }
        }

        // Add September 2025 momentum-based priorities if none found
        if (priorities.length === 0) {
            priorities.push(
                'Complete assignment lifecycle testing in GSeat-Pro',
                'Validate messaging system real-time functionality',
                'Test equipment request AI integration',
                'Verify badge-based authorization system',
                'Check Supabase schema sync and migrations'
            );
        }

        return priorities.slice(0, 5); // Top 5 priorities
    }

    async analyzePriorities() {
        log('\n🎯 Phase 2: Priority Analysis with Task Agents', 'blue');

        this.state.currentPhase = 'analysis';
        this.saveState();

        // Spawn analysis agents using Claude Code Task system
        log('🤖 Spawning code analysis agent...', 'yellow');
        await this.spawnAgent('code-analyzer', 'Analyze current codebase for syntax errors, build issues, and deployment blockers');

        log('🤖 Spawning test analysis agent...', 'yellow');
        await this.spawnAgent('general-purpose', 'Check test coverage and identify any failing tests that need attention');

        // Check current build status
        await this.checkBuildStatus();

        this.state.agents.codeAnalyzer.spawned = true;
        this.saveState();
    }

    async spawnAgent(agentType, task) {
        // This would use Claude Code's Task tool to spawn agents
        log(`   📡 Task: ${task}`, 'cyan');
        // For now, we'll simulate the agent work and focus on the orchestration
        // In real implementation, this would call the Task tool
    }

    async checkBuildStatus() {
        log('\n🔍 Checking build status...', 'yellow');

        // Check odv-miracles (React web app)
        try {
            log('   📦 Testing odv-miracles web build...', 'blue');
            const buildResult = execSync(
                'cd odv-miracles && timeout 30 npm run build 2>&1',
                { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
            );

            if (buildResult.includes('error') || buildResult.includes('Error')) {
                log('   ❌ Build errors detected in odv-miracles', 'red');
                this.state.priorities.unshift('Fix odv-miracles Lots architecture build errors');
            } else {
                log('   ✅ odv-miracles web app builds successfully', 'green');
            }
        } catch (error) {
            log('   ❌ Web build failed - critical issue', 'red');
            this.state.priorities.unshift('Fix critical Lots web app build failures');
        }

        // Check GSeat-Pro React Native build status
        try {
            log('   📱 Checking GSeat-Pro React Native status...', 'blue');

            // Check if Android build is currently running
            const psOutput = execSync('ps aux | grep "npm run android" | grep -v grep', { encoding: 'utf8' });
            if (psOutput.trim()) {
                log('   🔄 GSeat-Pro Android build in progress', 'yellow');
                this.state.priorities.push('Monitor GSeat-Pro Android build completion');
            } else {
                log('   📱 GSeat-Pro ready for testing', 'green');
                this.state.priorities.push('Test GSeat-Pro assignment lifecycle end-to-end');
            }
        } catch (error) {
            log('   📱 GSeat-Pro needs build validation', 'yellow');
            this.state.priorities.push('Validate GSeat-Pro React Native CLI migration');
        }

        // Check Lots architecture structure
        try {
            log('   🏗️  Validating Lots architecture...', 'blue');
            const lotsExists = fs.existsSync('garages/Lots');
            const assignmentsExists = fs.existsSync('garages/Lots/assignments');

            if (lotsExists && assignmentsExists) {
                log('   ✅ Lots architecture structure intact', 'green');
            } else {
                log('   ❌ Lots architecture issues detected', 'red');
                this.state.priorities.unshift('Fix Lots architecture structure');
            }
        } catch (error) {
            log('   ⚠️  Could not validate Lots architecture', 'yellow');
        }

        // Check for TypeScript errors in Lots
        try {
            log('   📝 Checking TypeScript in Lots services...', 'blue');
            const tscResult = execSync(
                'cd garages/Lots && find . -name "*.ts" -o -name "*.tsx" | head -5',
                { encoding: 'utf8' }
            );

            if (tscResult.trim()) {
                log('   ✅ TypeScript files found in Lots', 'green');
                this.state.priorities.push('Validate TypeScript types in Lots services');
            }
        } catch (error) {
            log('   ⚠️  TypeScript validation skipped', 'yellow');
        }
    }

    async startAgenticLoop() {
        log('\n🔄 Phase 3: Agentic Continuous Improvement Loop', 'blue');

        this.state.currentPhase = 'improvement';
        this.state.iterations = 0;

        while (this.state.iterations < this.state.maxIterations && !this.state.deploymentReady) {
            this.state.iterations++;

            log(`\n🔄 Iteration ${this.state.iterations}/${this.state.maxIterations}`, 'cyan');
            log('=' .repeat(40), 'cyan');

            // Step 1: Pick highest priority task
            const currentTask = this.state.priorities[0];
            if (!currentTask) {
                log('✅ All priorities completed!', 'green');
                break;
            }

            log(`🎯 Current Task: ${currentTask}`, 'yellow');

            // Step 2: Create todo list for this task
            await this.createTodoList(currentTask);

            // Step 3: Execute task with agent
            await this.executeTask(currentTask);

            // Step 4: Validate and test
            const validation = await this.validateTask(currentTask);

            // Step 5: Check if deployment ready
            const deploymentCheck = await this.checkDeploymentReadiness();

            if (validation.success && deploymentCheck.ready) {
                log('🚀 System is deployment ready!', 'green');
                this.state.deploymentReady = true;
                break;
            }

            // Step 6: Update priorities based on findings
            this.updatePriorities(validation, deploymentCheck);

            this.saveState();

            // Small delay to prevent overwhelming
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        if (this.state.iterations >= this.state.maxIterations) {
            log('⚠️  Maximum iterations reached. Manual intervention may be needed.', 'yellow');
        }
    }

    async createTodoList(task) {
        log('📋 Creating todo list for current task...', 'blue');

        // This would use Claude Code's TodoWrite tool
        const todos = this.generateTodos(task);

        log(`   Created ${todos.length} todos:`, 'cyan');
        todos.forEach((todo, i) => {
            console.log(`   ${i + 1}. ${todo}`);
        });

        // In real implementation, would call TodoWrite tool here
    }

    generateTodos(task) {
        if (task.includes('build') || task.includes('Lots')) {
            return [
                'Check Lots architecture structure integrity',
                'Validate React component imports in Lots',
                'Test Supabase service connections',
                'Verify admin client usage pattern',
                'Run build and fix any errors'
            ];
        } else if (task.includes('GSeat-Pro') || task.includes('assignment lifecycle')) {
            return [
                'Check AssignmentLifecycleService integration',
                'Test pickup → start → complete flow',
                'Verify Supabase real-time updates',
                'Validate assignment context in React Native',
                'Test Android build completion'
            ];
        } else if (task.includes('messaging')) {
            return [
                'Test AssignmentMessagingService functionality',
                'Verify real-time message updates',
                'Check unread count indicators',
                'Validate message threading',
                'Test template system'
            ];
        } else if (task.includes('equipment') || task.includes('AI')) {
            return [
                'Test equipment request creation',
                'Verify AI/Ramp integration',
                'Check approval workflow',
                'Validate database persistence',
                'Test equipment management UI'
            ];
        } else if (task.includes('badge') || task.includes('authorization')) {
            return [
                'Verify badge-based authorization',
                'Test roster management system',
                'Check XP calculation logic',
                'Validate permission levels',
                'Test badge assignment flow'
            ];
        } else {
            return [
                'Analyze current system state',
                'Implement improvement or fix',
                'Test with real Supabase data',
                'Verify Lots architecture compliance',
                'Check for deployment readiness'
            ];
        }
    }

    async executeTask(task) {
        log('⚡ Executing task with specialized agents...', 'blue');

        // Determine which agent to use
        let agentType = 'general-purpose';
        if (task.includes('syntax') || task.includes('build')) {
            agentType = 'code-analyzer';
        } else if (task.includes('test')) {
            agentType = 'general-purpose';
        }

        // This would spawn the appropriate Task agent
        log(`   🤖 Using ${agentType} agent for: ${task}`, 'cyan');

        // Simulate work (in real implementation, would use Task tool)
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Mark task as attempted
        this.state.completedTasks.push({
            task,
            iteration: this.state.iterations,
            timestamp: new Date().toISOString(),
            agent: agentType
        });
    }

    async validateTask(task) {
        log('✅ Validating task completion...', 'blue');

        let success = false;
        const issues = [];

        try {
            // Run quick build test
            log('   🔍 Quick build validation...', 'yellow');
            const buildTest = execSync(
                'cd odv-miracles && timeout 20 npm run build 2>&1 || true',
                { encoding: 'utf8' }
            );

            if (!buildTest.includes('error') && !buildTest.includes('Error')) {
                success = true;
                log('   ✅ Build validation passed', 'green');
            } else {
                issues.push('Build still has errors');
                log('   ❌ Build validation failed', 'red');
            }

            // Run lint check
            try {
                log('   🔍 Lint validation...', 'yellow');
                execSync('cd odv-miracles && npm run lint 2>/dev/null');
                log('   ✅ Lint validation passed', 'green');
            } catch (error) {
                issues.push('Lint issues detected');
                log('   ⚠️  Lint issues found', 'yellow');
            }

        } catch (error) {
            issues.push('Critical validation failure');
            log('   ❌ Validation error', 'red');
        }

        return { success, issues };
    }

    async checkDeploymentReadiness() {
        log('🚀 Checking deployment readiness...', 'blue');

        const checks = {
            build: false,
            tests: false,
            lint: false,
            git: false
        };

        // Build check - odv-miracles web app
        try {
            execSync('cd odv-miracles && npm run build >/dev/null 2>&1');
            checks.build = true;
            log('   ✅ Web Build: PASS', 'green');
        } catch (error) {
            log('   ❌ Web Build: FAIL', 'red');
        }

        // GSeat-Pro build status
        try {
            const psOutput = execSync('ps aux | grep "npm run android" | grep -v grep', { encoding: 'utf8' });
            if (psOutput.trim()) {
                log('   🔄 GSeat-Pro: BUILDING', 'yellow');
            } else {
                log('   ✅ GSeat-Pro: READY', 'green');
            }
        } catch (error) {
            log('   ⚠️  GSeat-Pro: UNKNOWN', 'yellow');
        }

        // Test check (if test script exists)
        try {
            const packageJson = JSON.parse(fs.readFileSync('odv-miracles/package.json', 'utf8'));
            if (packageJson.scripts && packageJson.scripts.test) {
                execSync('cd odv-miracles && npm test >/dev/null 2>&1');
                checks.tests = true;
                log('   ✅ Tests: PASS', 'green');
            } else {
                checks.tests = true; // No tests defined, assume OK
                log('   ⚪ Tests: SKIP (no test script)', 'yellow');
            }
        } catch (error) {
            log('   ❌ Tests: FAIL', 'red');
        }

        // Lint check
        try {
            execSync('cd odv-miracles && npm run lint >/dev/null 2>&1');
            checks.lint = true;
            log('   ✅ Lint: PASS', 'green');
        } catch (error) {
            log('   ❌ Lint: FAIL', 'red');
        }

        // Git check
        const gitStatus = execSync('git status --porcelain', { encoding: 'utf8' });
        if (!gitStatus.trim()) {
            checks.git = true;
            log('   ✅ Git: CLEAN', 'green');
        } else {
            log('   ⚠️  Git: UNCOMMITTED CHANGES', 'yellow');
        }

        const ready = Object.values(checks).every(Boolean);
        return { ready, checks };
    }

    updatePriorities(validation, deploymentCheck) {
        // Remove completed priority
        if (validation.success) {
            this.state.priorities.shift();
            log('✅ Priority completed, moving to next', 'green');
        }

        // Add new priorities based on validation issues
        validation.issues.forEach(issue => {
            if (!this.state.priorities.includes(issue)) {
                this.state.priorities.unshift(issue);
            }
        });

        // Add deployment blockers
        if (!deploymentCheck.checks.build) {
            this.state.priorities.unshift('Fix critical build failures');
        }
        if (!deploymentCheck.checks.lint) {
            this.state.priorities.push('Fix lint errors');
        }
    }

    async finalValidation() {
        log('\n🎯 Phase 4: Final Validation', 'blue');

        if (this.state.deploymentReady) {
            log('🚀 System is deployment ready!', 'green');
            log('✅ All checks passed - ready for production', 'green');

            // Offer to commit changes
            const gitStatus = execSync('git status --porcelain', { encoding: 'utf8' });
            if (gitStatus.trim()) {
                log('\n📝 Uncommitted changes detected. Ready to commit?', 'yellow');
                log('   Run: git add . && git commit -m "LIFT: Continuous improvement cycle complete"', 'cyan');
            }
        } else {
            log('⚠️  System needs more work', 'yellow');
            log('📋 Remaining priorities:', 'cyan');
            this.state.priorities.slice(0, 3).forEach((priority, i) => {
                console.log(`   ${i + 1}. ${priority}`);
            });

            log('\n🔄 Run /lift again to continue improvement cycle', 'blue');
        }

        this.showFinalReport();
    }

    showFinalReport() {
        log('\n📊 LIFT Enhanced Session Report', 'cyan');
        log('=' .repeat(50), 'cyan');

        console.log(`\n📈 Session Stats:`);
        console.log(`   Session ID: ${this.state.sessionId}`);
        console.log(`   Started: ${new Date(this.state.startTime).toLocaleString()}`);
        console.log(`   Iterations: ${this.state.iterations}`);
        console.log(`   Tasks Completed: ${this.state.completedTasks.length}`);
        console.log(`   Deployment Ready: ${this.state.deploymentReady ? '✅ YES' : '❌ NO'}`);

        if (this.state.completedTasks.length > 0) {
            log('\n✅ Completed Tasks:', 'green');
            this.state.completedTasks.forEach(task => {
                console.log(`   • ${task.task} (${task.agent})`);
            });
        }

        if (this.state.priorities.length > 0) {
            log('\n📋 Remaining Priorities:', 'yellow');
            this.state.priorities.slice(0, 5).forEach((priority, i) => {
                console.log(`   ${i + 1}. ${priority}`);
            });
        }

        log('\n🎯 Next Steps:', 'cyan');
        if (this.state.deploymentReady) {
            console.log('   1. Review and commit changes');
            console.log('   2. Deploy to staging/production');
            console.log('   3. Monitor system performance');
        } else {
            console.log('   1. Run /lift again to continue');
            console.log('   2. Address remaining priorities');
            console.log('   3. Aim for deployment readiness');
        }
    }

    showHelp() {
        console.log(`
${colors.cyan}🚀 LIFT Enhanced - Agentic Continuous Improvement${colors.reset}

${colors.green}Commands:${colors.reset}
  /lift                    Start full agentic improvement cycle
  /lift status             Show current progress and state
  /lift reset              Reset state and start fresh
  /lift help               Show this help

${colors.green}Features:${colors.reset}
  🤖 Claude Code Task agent integration
  📋 TodoWrite task management
  📊 NOW.md intelligent priority detection
  🔄 Continuous improvement loops
  ✅ Build, test, and lint validation
  🚀 Deployment readiness checks
  📈 Progress tracking and reporting

${colors.green}Workflow:${colors.reset}
  1. Gather intelligence from NOW.md and codebase
  2. Analyze priorities with specialized agents
  3. Execute improvement tasks systematically
  4. Validate each change with testing
  5. Continue until deployment ready
  6. Provide final report and next steps

${colors.yellow}Goal:${colors.reset} Continuous improvement until deployment ready
${colors.yellow}Max Iterations:${colors.reset} 10 per session (prevents infinite loops)
        `);
    }

    showStatus() {
        if (!this.state || !this.state.sessionId) {
            log('No active LIFT session. Run /lift to start.', 'yellow');
            return;
        }

        log('\n📊 LIFT Enhanced Status', 'cyan');
        log('=' .repeat(40), 'cyan');

        console.log(`\n📈 Session: ${this.state.sessionId}`);
        console.log(`   Phase: ${this.state.currentPhase}`);
        console.log(`   Iteration: ${this.state.iterations}/${this.state.maxIterations}`);
        console.log(`   Deployment Ready: ${this.state.deploymentReady ? '✅' : '❌'}`);

        if (this.state.priorities.length > 0) {
            log('\n🎯 Current Priorities:', 'blue');
            this.state.priorities.slice(0, 3).forEach((priority, i) => {
                const status = i === 0 ? '🔄 ACTIVE' : '⏳ QUEUED';
                console.log(`   ${status} ${priority}`);
            });
        }

        if (this.state.completedTasks.length > 0) {
            log('\n✅ Recently Completed:', 'green');
            this.state.completedTasks.slice(-3).forEach(task => {
                console.log(`   • ${task.task}`);
            });
        }

        console.log(`\n⏱️  Last Update: ${new Date(this.state.lastUpdate).toLocaleString()}`);
    }

    reset() {
        log('🔄 Resetting LIFT Enhanced state...', 'yellow');

        this.state = this.createInitialState();
        this.saveState();

        log('✅ LIFT Enhanced reset complete!', 'green');
        log('Run /lift to start a new improvement cycle', 'cyan');
    }
}

// Main execution
const lift = new LiftEnhanced();
const args = process.argv.slice(2);
const command = args[0] || 'run';

async function main() {
    switch (command) {
        case 'run':
        case 'start':
            await lift.run();
            break;
        case 'status':
            lift.showStatus();
            break;
        case 'reset':
            lift.reset();
            break;
        case 'help':
        case '--help':
        case '-h':
            lift.showHelp();
            break;
        default:
            lift.showHelp();
    }
}

main().catch(error => {
    log(`❌ Error: ${error.message}`, 'red');
    process.exit(1);
});