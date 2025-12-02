# Claude Code Skills Guide
**ODV Platform Development Automation Framework**

---

## 🎯 What Are Skills?

Skills are **intent-driven automation workflows** that auto-activate when you describe what you want to do. Unlike commands (which require `/slash`), skills are intelligent and context-aware.

### Skills vs Commands vs Hooks

| Feature | Skill | Command | Hook |
|---------|-------|---------|------|
| **How to use** | Natural language: "migrate to bricks" | `/slash brick-heal` | Automatic on events |
| **Discovery** | Automatic routing by intent | User must know the command | Silent background execution |
| **Agent coordination** | Multi-agent workflows | Single agent | Global actions |
| **Example** | "I want to add a new table" → Schema Safety skill activates | `/lift` → runs health check | Pre-commit validation runs automatically |

---

## 🚀 Quick Start: Using Skills

### 1. Natural Language Activation

You simply describe what you want to do in natural language:

```
YOU: "I need to migrate ClientService to BricksOS"
CLAUDE: Skill 'BricksOS Migration' activated
  → brick-lot-master extracts logic
  → Updates all imports in web and mobile
  → Validates no duplicates
  → Commits with clear message
```

### 2. Multi-Agent Coordination

Skills automatically coordinate multiple agents:

```
YOU: "Build a complete assignment lifecycle feature"
CLAUDE: Activates 'assignment-lifecycle-complete' skill:
  → yoda validates business requirements
  → patch creates UI mockups
  → supabase-schema-expert builds database
  → brick-lot-master extracts business logic
  → nexus configures AI orchestration
  → All with automatic validation
```

### 3. Validation & Safety

Skills include built-in validation:

```
YOU: "Add a new claims table"
CLAUDE: Schema Safety skill activated
  → Checks RLS policies exist
  → Verifies foreign keys defined
  → Validates indexes on FKs
  → Pre-deploy checks pass
  → Table created safely in production
```

---

## 📚 Available Skills (Phase 1)

### 1. **BricksOS Migration Toolkit** ⭐⭐⭐⭐⭐
**Triggers:** "migrate * to bricks", "extract * logic", "move * to bricksos"
**Agent:** brick-lot-master
**ROI:** 50-70% code reduction through cross-platform sharing

Intelligently migrates business logic from `/lots/` or `/gseat-pro/` to shared BricksOS bricks. Removes duplication, updates imports, validates cross-platform compatibility.

**Example:**
```
YOU: "Move ClientService to BricksOS so both web and mobile use it"
CLAUDE:
  1. Analyzes /odv-truest/src/lots/clients/services/ClientService.js
  2. Creates /bricksOS/clients/logic/ClientService.js (pure JS, no React)
  3. Updates /odv-truest imports
  4. Updates /gseat-pro imports
  5. Deletes old duplicates
  6. Validates cross-platform compatibility
  7. All tests pass
  8. Commits with clear message
Result: One service, both platforms, 40% less code duplication
```

### 2. **Schema Safety Toolkit** ⭐⭐⭐⭐
**Triggers:** "add * table", "fix RLS for *", "create foreign key"
**Agent:** supabase-schema-expert
**ROI:** Prevents 80% of common schema bugs

Creates and modifies Supabase schema with built-in safety: foreign keys, RLS policies, indexes.

**Example:**
```
YOU: "Add a claims_history table related to claims"
CLAUDE:
  1. Clarifies schema design with you
  2. Creates table with FK → claims
  3. Adds ON DELETE CASCADE
  4. Creates indexes on FK column
  5. Designs RLS policies
  6. Tests on development branch
  7. Runs security advisor
  8. Deploys to production with validation
Result: Safe table with no gotchas
```

### 3. **UI Component Builder** ⭐⭐⭐⭐
**Triggers:** "create * form", "build * component", "design * modal"
**Agent:** patch (UI Specialist)
**ROI:** 3-5x faster component creation with shadcn/ui

Creates responsive React components with Vegas Gold theme using shadcn/ui.

**Example:**
```
YOU: "Build a form for creating new assignments"
CLAUDE:
  1. Sketches layout with ASCII wireframe (mobile-first)
  2. Selects best shadcn base component(s)
  3. Plans Vegas Gold theme integration
  4. Creates responsive React component
  5. Polishes with accessibility best practices
  6. Tests on mobile and desktop
  7. Documents with examples
Result: Beautiful, accessible form ready to use
```

### 4. **Data Integration Toolkit** ⭐⭐⭐⭐⭐
**Triggers:** "migrate * from bubble", "fetch * from oobeo", "sync * data"
**Agent:** data
**ROI:** 70K+ records handled, multi-system integration

Fetches, transforms, and loads data from external systems.

**Example:**
```
YOU: "Migrate all rosters from Bubble and calculate XP"
CLAUDE:
  1. Connects to Bubble API
  2. Fetches all roster records
  3. Maps Bubble fields to Supabase schema
  4. Validates data quality
  5. Deduplicates records
  6. Calculates XP based on tenure and assignments
  7. Creates badge assignments
  8. Tests on development environment
  9. Runs security audit
  10. Migrates to production
Result: 1000s of records migrated with proper XP calculations
```

### 5. **AI Deployment Toolkit** ⭐⭐⭐⭐⭐
**Triggers:** "deploy * AI worker", "setup * orchestrator", "add voice to *"
**Agent:** nexus
**ROI:** Autonomous development, intelligent operations, voice commands

Deploys AI orchestrators, brick agents, RunPod endpoints, voice integration.

**Example:**
```
YOU: "Deploy an AssignmentAgent so Buddha can orchestrate assignment processing"
CLAUDE:
  1. Designs worker responsibilities
  2. Configures RunPod endpoint with cost controls
  3. Implements worker decision logic
  4. Sets up database triggers
  5. Creates Edge Function
  6. Integrates with Buddha orchestrator
  7. Sets up cost limits and monitoring
  8. Tests end-to-end
  9. Monitors first 24 hours
Result: Buddha can now route assignment tasks autonomously
```

---

## 🛠️ Creating Your Own Skills

### Skill YAML Format

Create a new `.yml` file in `.claude/skills/`:

```yaml
---
name: "Skill Display Name"
category: "Category"
description: |
  What this skill does and why it's valuable

triggers:
  - "natural language pattern 1"
  - "natural language pattern 2"
  - "pattern with * variable"

agent: agent-name
backup_agents: []
model: haiku  # or sonnet for complex work
cost_tier: low  # or high

prerequisites:
  - "Requirement 1"
  - "Requirement 2"

workflow:
  - step: "Step 1 Name"
    description: "What this step accomplishes"
    tasks:
      - "Task 1"
      - "Task 2"
    validation:
      - "Validation check 1"

  - step: "Step 2 Name"
    # ... more steps

success_criteria:
  - "Result 1"
  - "Result 2"

time_estimates:
  simple_case: "10 minutes"
  complex_case: "1 hour"

references:
  - "relevant/documentation.md"
  - ".claude/agents/agent-name.md"
```

### Example: Creating a Badge Management Skill

```yaml
---
name: "Badge Management Toolkit"
category: "Gamification"
description: "Create badges, award XP, manage valet progression"

triggers:
  - "create * badge"
  - "award * XP"
  - "calculate power score"

agent: brick-lot-master  # Uses BadgeService from BricksOS
backup_agents: []
model: haiku
cost_tier: low

prerequisites:
  - "BadgeService migrated to BricksOS"
  - "Supabase badge schema exists"

workflow:
  - step: "Design Badge"
    description: "Define what the badge represents"
    tasks:
      - "Name: clear description (e.g., 'Top Performer')"
      - "Family: category (e.g., 'skill', 'achievement')"
      - "Icon: visual representation"
      - "Criteria: how to earn it"
      - "XP value: how much XP it gives"
    validation:
      - "Badge design is clear"
      - "Criteria is measurable"

  - step: "Create Badge in Database"
    tasks:
      - "Add to badge_definitions table"
      - "Set is_active = true"
      - "Document in schema comments"
    validation:
      - "Badge appears in database"
      - "No typos in name/family"

  - step: "Implement Award Logic"
    tasks:
      - "Use BadgeService.awardBadge(valetId, badgeId)"
      - "Log XP award"
      - "Trigger PowerScore recalculation"
    validation:
      - "Logic works correctly"
      - "XP tracked accurately"

  - step: "Test & Rollout"
    tasks:
      - "Test awarding badge to test valet"
      - "Verify XP calculation"
      - "Check PowerScore updated"
      - "Deploy to production"
    validation:
      - "Badge system works"
      - "Valets can see their badges"

success_criteria:
  - "Badge created and active"
  - "Award logic implemented"
  - "XP calculated correctly"
  - "PowerScore updated"

time_estimates:
  simple_badge: "10-15 minutes"
  complex_badge_with_logic: "30-60 minutes"

references:
  - ".claude/agents/sherlock.md"
  - "docs/BADGE_SYSTEM.md"
```

---

## 🎓 Skill Design Best Practices

### 1. **Clear Triggers**
Write triggers that match how you naturally talk:

```yaml
# ✅ Good - Natural language
triggers:
  - "migrate * to bricks"
  - "add * table"
  - "deploy * worker"

# ❌ Avoid - Too technical
triggers:
  - "execute_bricsos_refactor"
  - "schema_creation_workflow"
```

### 2. **Comprehensive Workflow**
Include all necessary steps from start to finish:

```yaml
workflow:
  # ✅ Good - Complete flow
  - step: "Design"
  - step: "Implement"
  - step: "Test"
  - step: "Deploy"
  - step: "Verify"
  - step: "Document"

  # ❌ Incomplete - Missing steps
  - step: "Create thing"
  - step: "Done!"
```

### 3. **Clear Validation**
Each step should have validation checks:

```yaml
- step: "Create Table"
  tasks:
    - "Define columns"
    - "Add constraints"
  validation:
    - "Table structure is correct"
    - "No missing columns"
    - "Foreign keys defined"
```

### 4. **Realistic Time Estimates**
Provide honest time estimates for different scenarios:

```yaml
time_estimates:
  simple_case: "10-15 minutes"
  medium_case: "30-60 minutes"
  complex_case: "2-4 hours"
  # Helps user understand scope
```

### 5. **Strong Success Criteria**
Be specific about what "done" means:

```yaml
# ✅ Good - Measurable
success_criteria:
  - "Table created in production"
  - "RLS policies prevent unauthorized access"
  - "Indexes exist on FK columns"
  - "TypeScript types generated"
  - "Documentation updated"

# ❌ Vague
success_criteria:
  - "Table is made"
  - "Looks good"
```

### 6. **References**
Link to related documentation:

```yaml
references:
  - "docs/MIGRATION_PATTERNS.md"
  - ".claude/agents/brick-lot-master.md"
  - "CLAUDE.md → Current Architecture"
  - "docs/journal/2025-10-14-recent-learnings.md"
```

---

## 📋 Skill Development Workflow

### Step 1: Identify High-ROI Patterns
Look for recurring tasks that could be automated:
- Tasks you do regularly (weekly, daily)
- Tasks that involve multiple agents
- Tasks with clear success criteria
- Tasks where mistakes are costly

### Step 2: Document the Pattern
Before writing YAML, document the workflow:
```
Pattern: "Migrate service to BricksOS"
Frequency: 2-3x per week
Complexity: High (involves 3 agents)
ROI: High (50-70% code reduction)
Current time: 45 minutes
Potential time with skill: 15 minutes
```

### Step 3: Design the Skill
Create the YAML with clear steps and validation.

### Step 4: Test with Real Scenario
Use the skill on actual work and refine based on results.

### Step 5: Document & Share
Add to SKILLS_GUIDE.md so team understands it.

---

## 🔍 Skill Discovery

### How Skills Auto-Activate

When you ask Claude naturally about your work:

```
YOU: "I need to move the PayoutService to BricksOS so both platforms use it"

CLAUDE'S INTERNAL PROCESS:
1. Parse your request
2. Extract key terms: "move", "service", "BricksOS", "both platforms"
3. Search available skills for matching triggers
4. Find: BricksOS Migration (triggers include "migrate * to bricks")
5. Auto-activate skill with brick-lot-master agent
```

### Viewing Available Skills

```bash
# List all available skills
ls .claude/skills/

# View specific skill
cat .claude/skills/bricksos-migration.yml
```

---

## 🚀 Next Phase: Advanced Skills

Once you're comfortable with the 5 core skills, expand to:

- **Assignment Lifecycle** - Complete feature implementation
- **Badge Management** - Badge creation and XP calculations
- **Equipment Management** - Equipment request workflows
- **Valet Onboarding** - Six-step onboarding flow
- **Financial Calculations** - Breaking bread, NET 12, payouts
- **Voice Integration** - PTT commands and Ocean API
- **Client Management** - Client CRUD and relationships
- **Performance Optimization** - Code quality and speed

---

## 📊 Skill Usage Tracking

Monitor which skills are most valuable:

```yaml
monitoring:
  - "How many times each skill is activated?"
  - "Average time saved per skill"
  - "Cost per skill execution"
  - "Success rate (completed successfully)"
  - "Agent coordination efficiency"
```

---

## 🎯 North Star: The Ultimate Workflow

After implementing skills, your workflow becomes:

```
YOU: "Build a new feature for managing valet certifications"

CLAUDE: Activates 'Feature Complete' meta-skill:
  1. yoda validates business requirements
  2. patch creates UI
  3. supabase-schema-expert builds database
  4. brick-lot-master extracts business logic to BricksOS
  5. nexus configures AI automation
  6. All with automatic validation
  7. Pre-commit hooks catch issues
  8. Feature deployed to production
  9. Documented and ready for use

RESULT: Complete feature in 2-3 hours instead of 8-10 hours
MULTIPLIER: 3-4x faster development
```

---

## 📖 References

- **Strategic Analysis**: `.claude/STRATEGIC_ANALYSIS_2025-10-30.md`
- **Agent Registry**: `.claude/agents/` (9 specialized agents)
- **Hook System**: `.claude/hooks/` (automation triggers)
- **Commands**: `.claude/commands/` (slash commands)
- **Business Context**: `CLAUDE.md`
- **Project Status**: `docs/ROADMAP.md`

---

**Skills are the next evolution of your development system. Start with the 5 core skills and expand based on recurring patterns.**

*Last updated: October 30, 2025*
