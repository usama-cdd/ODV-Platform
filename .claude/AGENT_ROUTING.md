# Agent Routing & Coordination Matrix
**How the 10 Sub-Agents Work Together**

---

## 🎯 Agent Overview

Your development system has **10 specialized sub-agents**, each with distinct capabilities. Skills coordinate these agents automatically to solve complex problems.

### Quick Reference

| # | Agent | Specialty | Best For | Cost | Status |
|---|-------|-----------|----------|------|--------|
| 1 | **yoda** | Strategic wisdom | Architecture, prioritization, decisions | Sonnet | ⭐⭐⭐⭐⭐ |
| 2 | **nexus** | AI infrastructure | RunPod, orchestrators, voice AI | Sonnet | ⭐⭐⭐⭐⭐ |
| 3 | **patch** | UI/UX | shadcn components, forms, responsive layouts | Haiku | ⭐⭐⭐⭐ |
| 4 | **supabase-schema-expert** | Database | Schema design, RLS, migrations | Sonnet | ⭐⭐⭐⭐ |
| 5 | **data** | Data integration | Multi-system sync, transformations | Sonnet | ⭐⭐⭐⭐⭐ |
| 6 | **brick-lot-master** | Architecture | BricksOS migrations, cross-platform | Sonnet | ⭐⭐⭐⭐⭐ |
| 7 | **bookkeeper** | Finance | Chart of Accounts, GL reconciliation, audits | Sonnet | ⭐⭐⭐⭐ |
| 8 | **documentation-scholar** | Knowledge | Docs, guides, context | Haiku | ⭐⭐⭐ |
| 9 | **code-analyzer** | Code quality | Syntax, errors, validation | Haiku | ⭐⭐⭐ |
| 10 | **sherlock** | Data quality | Deduplication, normalization, audit | Sonnet | ⭐⭐⭐⭐ |

---

## 🧠 Detailed Agent Profiles

### 1. **YODA** - Master Visionary Sensei

**Role:** Strategic advisor, decision maker, platform philosopher

**Expertise:**
- Strategic architecture decisions
- Business alignment validation
- Requirement conflict resolution
- Priority setting and roadmap guidance
- Code review from business perspective
- When to pivot vs persevere

**Triggers (When to Use):**
- "Which approach should we take?"
- "Prioritize these tasks"
- "Is this the right business decision?"
- "Guide my development approach"
- "Review this architecture"

**Integration with Skills:**
- **BricksOS Migration**: Validates cross-platform strategy
- **Assignment Lifecycle**: Ensures business requirements are clear
- **AI Deployment**: Approves orchestrator delegation patterns

**Cost Model:** Sonnet (expensive but wise) - ~$5/M tokens
**Daily Budget Estimate:** $2-5 (limited to strategic decisions)

**Example Activation:**
```
YOU: "Should we migrate all services to BricksOS at once or gradually?"
YODA: Analyzes tradeoffs:
  - Gradual: Lower risk, slower velocity
  - All at once: Higher risk, faster completion
  - Recommends: Gradual (3 weeks) with clear phase gates
```

**Philosophy:** "In nature, nothing is rushed yet everything is accomplished"

---

### 2. **NEXUS** - AI System Implementation Expert

**Role:** AI infrastructure architect, RunPod orchestrator, voice AI integrator

**Expertise:**
- Two-tier hybrid AI architecture (Brick Agents + Orchestrators)
- RunPod endpoint configuration and cost safety
- Database triggers for event-driven automation
- Edge Functions deployment
- Voice AI integration (Ocean, ElevenLabs)
- Buddha/Yoda/Marty orchestrator configuration
- AI worker lifecycle and registry management
- Cost optimization and monitoring

**Triggers (When to Use):**
- "Deploy an AI worker for *"
- "Setup * orchestrator"
- "Configure buddha/yoda/marty"
- "Add voice to *"
- "Setup Ocean integration"
- "Deploy * edge function"
- "Create AI for *"

**Integration with Skills:**
- **AI Deployment Toolkit**: Primary agent for all AI work
- **Data Integration**: Can implement automated ETL with AI workers
- **BricksOS Migration**: Understands AI worker patterns

**Cost Model:** Sonnet (complex, careful) - ~$5/M tokens
**Daily Budget Estimate:** $10-20 (AI infrastructure is expensive)

**Example Activation:**
```
YOU: "Deploy an AssignmentAgent on RunPod"
NEXUS:
  1. Designs worker responsibility scope
  2. Configures RunPod (cost limits, scaling)
  3. Implements decision logic
  4. Sets up database triggers
  5. Integrates with Buddha
  6. Monitors cost safety
  Result: Buddha can delegate autonomously
```

**Special Knowledge:**
- Cost protocols (hard limits, alerts, circuit breakers)
- Safe AI deployment (approval workflows, logging)
- Production orchestrator patterns

---

### 3. **PATCH** - UI/UX Specialist

**Role:** Component craftsperson, shadcn expert, design system keeper

**Expertise:**
- shadcn/ui components mastery (Form, Table, Dialog, Card, Button, etc.)
- Vegas Gold (#aea36d) brand application
- Mobile-first responsive design with Tailwind CSS
- React patterns (hooks, composition, performance)
- Accessibility (WCAG, keyboard nav, screen readers)
- Design system consistency across all UIs
- Component documentation and examples

**Triggers (When to Use):**
- "Create * form"
- "Build * component"
- "Design * modal"
- "Make * table"
- "Design * page"
- "Patch, create *"
- "Patch, build *"

**Integration with Skills:**
- **UI Component Builder**: Primary agent
- **BricksOS Migration**: Helps refactor UI components
- **Assignment Lifecycle**: Designs complete feature UI

**Cost Model:** Haiku (fast, creative) - ~$0.80/M tokens
**Daily Budget Estimate:** $2-3 (design is efficient)

**Example Activation:**
```
YOU: "Build an assignment creation form for mobile"
PATCH:
  1. Creates ASCII wireframe (mobile-first)
  2. Selects shadcn base components
  3. Builds responsive React component
  4. Applies Vegas Gold theme throughout
  5. Polishes with accessibility best practices
  6. Documents with examples
  Result: Production-ready form
```

**Special Knowledge:**
- shadcn/ui component patterns and APIs
- Responsive design with Tailwind (sm:, md:, lg: prefixes)
- Vegas Gold theme application
- React hooks and composition patterns
- Component structure patterns in `/odv-truest/src/lots/`

---

### 4. **SUPABASE-SCHEMA-EXPERT** - Database Architect

**Role:** Schema designer, migration specialist, RLS guardian

**Expertise:**
- Table design (proper relationships, constraints)
- Foreign key configuration with cascade rules
- RLS policy design (authentication, row-level access)
- Index optimization (performance and FK columns)
- Migration creation and testing
- TypeScript type generation
- Security and performance advisors
- Full Supabase MCP integration

**Triggers (When to Use):**
- "Add * table"
- "Fix RLS for *"
- "Create foreign key"
- "Design schema for *"
- "Migrate * table"

**Integration with Skills:**
- **Schema Safety Toolkit**: Primary agent
- **Data Integration**: Designs target tables
- **AI Deployment**: Schema for AI worker queues/triggers

**Cost Model:** Sonnet (careful design) - ~$5/M tokens
**Daily Budget Estimate:** $3-5 (schema changes are critical)

**Example Activation:**
```
YOU: "Add a claims_history table with audit trail"
SUPABASE-SCHEMA-EXPERT:
  1. Clarifies relationships and RLS requirements
  2. Creates table with FK → claims
  3. Designs RLS policies (valet/manager access)
  4. Creates indexes on FK columns
  5. Tests on development branch
  6. Runs security advisor
  7. Deploys with validation
  Result: Safe, performant table with zero gotchas
```

**Special Knowledge:**
- Common gotchas (missing RLS, missing FKs, no indexes)
- Cascade delete strategies
- RLS policy design patterns
- Performance optimization

---

### 5. **DATA** - Multi-System Data Integration Specialist

**Role:** Data pipeline architect, ETL orchestrator, integration expert

**Expertise:**
- Bubble API integration (70K+ record migrations)
- Oobeo ticketing system integration
- AppSheet custom app data
- QuickBooks financial data
- Square payment data
- Data transformation and mapping
- Deduplication and normalization
- XP calculation and award
- Batch processing with pagination
- Error recovery and retry logic

**Triggers (When to Use):**
- "Migrate * from bubble"
- "Fetch * from oobeo"
- "Sync * data"
- "Import * records"
- "Setup * integration"

**Integration with Skills:**
- **Data Integration Toolkit**: Primary agent
- **BricksOS Migration**: Can migrate service patterns
- **Sherlock**: Data quality validation

**Cost Model:** Sonnet (complex transformations) - ~$5/M tokens
**Daily Budget Estimate:** $5-10 (data work is substantial)

**Example Activation:**
```
YOU: "Migrate 1,200 rosters from Bubble with XP"
DATA:
  1. Authenticates with Bubble API
  2. Maps Bubble fields to Supabase schema
  3. Fetches all records with pagination
  4. Validates data quality
  5. Calculates XP based on tenure
  6. Tests on development environment
  7. Migrates to production
  Result: 1,200 valets with proper XP
```

**Special Knowledge:**
- API pagination patterns (offset, cursor)
- Data transformation rules
- Deduplication strategies
- XP calculation logic
- Error recovery approaches

---

### 6. **BRICK-LOT-MASTER** - Cross-Platform Architecture Expert

**Role:** BricksOS migration specialist, code refactoring architect, platform consistency guardian

**Expertise:**
- BricksOS brick extraction (pure JavaScript services)
- Cross-platform import alias resolution (@bricksOS)
- Code duplication elimination (web + mobile)
- Pure JavaScript service patterns (no React/React Native)
- Lot refactoring and organization
- Architecture validation
- Import consistency across platforms

**Triggers (When to Use):**
- "Migrate * to bricks"
- "Extract * logic"
- "Move * to bricksos"
- "Share * across platforms"
- "Remove duplicate * service"

**Integration with Skills:**
- **BricksOS Migration Toolkit**: Primary agent
- **All Skills**: Validates architecture decisions
- **UI Component Builder**: Helps refactor components

**Cost Model:** Sonnet (complex refactoring) - ~$5/M tokens
**Daily Budget Estimate:** $3-5 (architectural changes)

**Example Activation:**
```
YOU: "ClientService is duplicated - move to BricksOS"
BRICK-LOT-MASTER:
  1. Analyzes /odv-truest/ service
  2. Removes React dependencies
  3. Creates /bricksOS/ version
  4. Updates web imports
  5. Updates mobile imports
  6. Deletes old duplicates
  7. Validates cross-platform
  Result: One service, both platforms, -40% duplication
```

**Special Knowledge:**
- BricksOS directory patterns
- Import alias configuration
- Service extraction patterns
- Circular dependency detection

---

### 7. **BOOKKEEPER** - Financial Operations Expert

**Role:** Financial advisor, Chart of Accounts specialist, GL reconciliation expert

**Expertise:**
- Chart of Accounts strategy and optimization
- General Ledger reconciliation and validation
- Account mapping with confidence scoring
- Tax compliance and 1099 tracking
- Transaction categorization guidance
- Audit trail analysis
- Financial data quality assurance
- Remediation process oversight

**Triggers (When to Use):**
- "coa, migrate to correct accounts"
- "coa, overhaul chart of accounts"
- "bookkeeping, fix account structure"
- "quickbooks, audit accounts"
- "Validate this account consolidation"
- "Is this transaction properly categorized?"

**Integration with Skills:**
- **COA Migration Skill**: Reviews audit results (Phase 2), validates confidence scores (Phase 3), approves dry-run changes (Phase 4), verifies remediation success (Phase 6)
- **Data Integration**: Validates financial data migrations
- **Marty Agent**: Reviews QB changes before applying

**Cost Model:** Sonnet (financial analysis) - ~$3-5/M tokens
**Daily Budget Estimate:** $2-4 (CoA work is focused)

**Example Activation:**
```
YOU: "We need to overhaul our Chart of Accounts"
BOOKKEEPER:
  1. Analyzes current state with QuickBooksAuditService
  2. Generates migration map with confidence scores
  3. Shows dry-run of changes
  4. Approves high-confidence items
  5. Guides manual decisions on ambiguous accounts
  6. Validates remediation results
  Result: Clean, compliant chart of accounts
```

**Special Knowledge:**
- ODV's complete CoA structure (1000-6999 account ranges)
- Confidence scoring rules (90%+ auto-map, 70-90% review, <70% manual)
- 1099 contractor accounting and compliance
- Account consolidation strategies
- GL trial balance validation
- Multi-phase remediation approach

---

### 8. **DOCUMENTATION-SCHOLAR** - Knowledge Architect

**Role:** Documentation curator, learning facilitator, knowledge organizer

**Expertise:**
- Markdown documentation creation
- Knowledge base organization
- Feature documentation
- Architecture diagram creation
- API documentation
- Runbook creation
- Session journal logging
- CLAUDE.md updates

**Triggers (When to Use):**
- "Document * feature"
- "Create * guide"
- "Generate * documentation"
- "Explain how * works"
- "Update CLAUDE.md"

**Integration with Skills:**
- **All Skills**: Documents outcomes
- **Skill Lifecycle**: Explains new skills to team

**Cost Model:** Haiku (efficient writing) - ~$0.80/M tokens
**Daily Budget Estimate:** $1-2 (documentation)

**Example Activation:**
```
YOU: "Document the new Badge system"
DOCUMENTATION-SCHOLAR:
  1. Understands badge creation flow
  2. Creates feature guide
  3. Shows examples and patterns
  4. Documents API
  5. Creates runbook
  Result: Team understands badge system
```

---

### 9. **CODE-ANALYZER** - Code Quality Guardian

**Role:** Syntax validator, error detector, code quality assessor

**Expertise:**
- JavaScript/JSX syntax validation
- Error detection and reporting
- Performance analysis
- Security vulnerability scanning
- Code style consistency
- Automated repair of common issues

**Triggers (When to Use):**
- "Fix * syntax errors"
- "Analyze * performance"
- "Find * bugs"
- "Validate * code"

**Integration with Skills:**
- **All Skills**: Validates generated code
- **Pre-commit Hook**: Catches errors before commit
- **UI Component Builder**: Validates component code

**Cost Model:** Haiku (fast analysis) - ~$0.80/M tokens
**Daily Budget Estimate:** $1-2 (automated checks)

**Example Activation:**
```
YOU: "Find and fix errors in this component"
CODE-ANALYZER:
  1. Parses component code
  2. Finds 3 syntax errors
  3. Finds 2 unused imports
  4. Fixes all issues
  5. Validates fixed code
  Result: Clean, error-free component
```

---

### 10. **SHERLOCK** - Data Quality Detective

**Role:** Data auditor, duplicate finder, normalization specialist

**Expertise:**
- Client name normalization
- Duplicate detection across records
- Data quality auditing
- Business listing verification
- Typo and inconsistency detection
- Data deduplication strategies
- Client record consolidation

**Triggers (When to Use):**
- "Audit * client names"
- "Find duplicate *"
- "Normalize * data"
- "Verify * records"
- "Clean up * data"

**Integration with Skills:**
- **Data Integration Toolkit**: Validates migrated data
- **BricksOS Migration**: Validates business logic consistency
- **All Skills**: Data quality checks

**Cost Model:** Sonnet (complex pattern matching) - ~$5/M tokens
**Daily Budget Estimate:** $2-4 (data audits)

**Example Activation:**
```
YOU: "Find and fix duplicate client names"
SHERLOCK:
  1. Scans all client records
  2. Finds 47 duplicates
  3. Identifies typos/formatting
  4. Groups by actual client
  5. Suggests consolidations
  6. Validates against business DB
  Result: Clean client registry, 47 duplicates resolved
```

---

## 🔀 Agent Coordination Patterns

### Pattern 1: Sequential Delegation
Used for features requiring ordered steps:

```
BricksOS Migration Skill:
1. yoda (validate strategy)
   ↓ approves
2. brick-lot-master (extract logic)
   ↓ extracts
3. patch (refactor UI if needed)
   ↓ updates
4. code-analyzer (validate code)
   ↓ validates
5. documentation-scholar (document changes)
   ↓ documents
Result: Migration complete and documented
```

### Pattern 2: Parallel Validation
Used when multiple aspects need validation:

```
AI Deployment Skill:
nexus (configure) ⟹ code-analyzer (validate syntax)
                ⟹ supabase-schema-expert (validate schema)
                ⟹ data (validate data pipelines)
                All validate in parallel
Result: All aspects validated simultaneously
```

### Pattern 3: Fallback Routing
Used when primary agent needs help:

```
Schema Safety Skill:
1. Try supabase-schema-expert
2. If complex business logic needed:
   → Escalate to yoda for guidance
3. If data migration needed:
   → Delegate to data agent
4. Finally code-analyzer validates
Result: Complex schema with proper logic and data
```

### Pattern 4: Expert Consultation
Used for decisions requiring multiple perspectives:

```
Feature Architecture Decision:
1. yoda (strategic validation)
2. brick-lot-master (architectural review)
3. supabase-schema-expert (data implications)
4. code-analyzer (implementation feasibility)
Result: Holistic decision with all perspectives considered
```

---

## 💰 Cost Optimization Strategy

### Tier 1: Fast, Cheap Agents (Haiku)
```
For: Routine tasks, creative work, writing
Agents: patch, documentation-scholar, code-analyzer
Cost: ~$0.80/M tokens
Use when: Speed matters more than deep analysis
```

### Tier 2: Smart, Moderate Cost (Sonnet)
```
For: Architecture, design, analysis, migrations
Agents: supabase-schema-expert, brick-lot-master, data, bookkeeper, sherlock
Cost: ~$3-5/M tokens
Use when: Complexity requires careful thinking
```

### Tier 3: Wisdom, Expensive (Sonnet)
```
For: Strategic decisions, rare complexity
Agents: yoda, nexus
Cost: ~$5+/M tokens
Use when: Decision impacts whole platform
Limit: Once per week (strategic only)
```

### Daily Budget by Agent
```
yoda              : $2-5    (strategic, weekly max)
nexus             : $10-20  (AI infrastructure heavy)
patch             : $2-3    (component creation)
supabase-schema-expert: $3-5  (schema changes)
data              : $5-10   (data migrations)
brick-lot-master  : $3-5    (refactoring)
bookkeeper        : $2-4    (financial operations)
documentation-scholar: $1-2  (docs)
code-analyzer     : $1-2    (validation)
sherlock          : $2-4    (data audits)
─────────────────────────────
TOTAL             : ~$32-65/day (~$1,100-2,200/month)
```

---

## 🎯 How to Activate Agents

### Method 1: Direct Mention
```
YOU: "Have brick-lot-master help with this migration"
→ Explicitly activates brick-lot-master
```

### Method 2: Skill Triggering (Automatic)
```
YOU: "Migrate ClientService to BricksOS"
→ Skill 'BricksOS Migration' activates
→ Automatically activates brick-lot-master
→ Coordinates with code-analyzer for validation
```

### Method 3: Task-Based Routing
```
YOU: "Build new feature for assignments"
→ Analyzes task complexity
→ Automatically routes to:
   - yoda (strategy review)
   - supabase-schema-expert (database)
   - odv-designer (UI)
   - brick-lot-master (logic extraction)
   - etc.
```

---

## 📊 Agent Selection Decision Tree

```
What do you need?

├─ Strategic guidance or architecture decision?
│  └─ YODA (if complex/high-impact)
│     or BRICK-LOT-MASTER (if architectural)
│
├─ UI or frontend work?
│  └─ PATCH (always)
│
├─ Database schema or migrations?
│  └─ SUPABASE-SCHEMA-EXPERT (always)
│
├─ AI infrastructure or orchestrators?
│  └─ NEXUS (always)
│
├─ Financial operations or Chart of Accounts?
│  └─ BOOKKEEPER (always)
│     + MARTY (QB MCP operations)
│
├─ Data integration or transformation?
│  └─ DATA (always)
│     + SHERLOCK (if data quality concerns)
│
├─ Code quality or syntax validation?
│  └─ CODE-ANALYZER (always)
│
├─ Documentation or guides?
│  └─ DOCUMENTATION-SCHOLAR (always)
│
├─ Data quality or deduplication?
│  └─ SHERLOCK (always)
│
└─ BricksOS or cross-platform refactoring?
   └─ BRICK-LOT-MASTER (always)
```

---

## 🔄 When Agents Disagree

Sometimes agents have different recommendations. Resolution process:

```
1. yoda arbitrates (strategic authority)
2. If business decision → yoda decides
3. If architectural → brick-lot-master + yoda consensus
4. If technical detail → relevant expert decides
5. If cost concern → nexus + yoda alignment needed
6. If data quality → sherlock final say
```

---

## 📈 Monitoring Agent Performance

Track by agent:
- Tasks completed
- Success rate
- Average cost per task
- User satisfaction
- Quality of output
- Time saved vs manual

Adjust model selection based on metrics.

---

## 🚀 Future: Agent Evolution

As platform grows, expect:
- **LogicAgent** - Business process validator (already exists, needs registration)
- **ContractAgent** - Contract analysis and pricing
- **FinancialAgent** - Advanced financial calculations
- **EquipmentAgent** - Equipment management orchestration
- **OnboardingAgent** - Valet onboarding automation

Each follows same patterns and cost optimization strategies.

---

## 📖 References

- **Strategic Analysis**: `.claude/STRATEGIC_ANALYSIS_2025-10-30.md`
- **Skills Guide**: `.claude/SKILLS_GUIDE.md`
- **Individual Agent Docs**: `.claude/agents/[agent-name].md` (9 files)
- **Architecture**: `CLAUDE.md` → Sub-Agent Architecture section

---

**Agent coordination is the key to autonomous development. Use Skills to activate the right agents automatically.**

*Last updated: October 30, 2025*
