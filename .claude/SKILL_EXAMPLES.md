# Skill Examples: Real-World Workflows
**Five detailed examples of how to use the core skills**

---

## Example 1: BricksOS Migration - Migrate ClientService

### Scenario
You realize `ClientService` is duplicated in both web and mobile:
- `/odv-truest/src/lots/clients/services/ClientService.js` (web)
- `/gseat-pro/services/ClientService.js` (mobile)

This violates the DRY principle and makes maintenance harder. You want to move it to BricksOS.

### Natural Language Trigger
```
YOU: "Migrate ClientService to BricksOS so we only maintain it once"
```

### What Happens
```
CLAUDE: BricksOS Migration Toolkit activated
```

### The Workflow

**Step 1: Analyze Source Service**
```
Claude reads /odv-truest/src/lots/clients/services/ClientService.js

Current structure:
export class ClientService {
  static async getClient(id) { ... }
  static async getClientsByGarage(garageId) { ... }
  static async updateClient(id, data) { ... }
  static async getClientsWithFilter(filter) { ... }
}

Dependencies found:
- supabaseClient (external)
- utils/formatters.js (shared)
- React hooks (FOUND - need to remove)
```

**Step 2: Extract to BricksOS**
```
Creates /bricksOS/clients/logic/ClientService.js

export class ClientService {
  constructor(supabase) {
    this.supabase = supabase;
  }

  async getClient(id) { ... }
  async getClientsByGarage(garageId) { ... }
  async updateClient(id, data) { ... }
  async getClientsWithFilter(filter) { ... }
}

/**
 * @example
 * const supabase = createClient(...);
 * const clientService = new ClientService(supabase);
 * const client = await clientService.getClient('123');
 */

// Export singleton
export default new ClientService(createClient(...));
```

**Step 3: Update Web Platform**
```
Before:
import ClientService from '@lots/clients/services/ClientService';

After:
import ClientService from '@bricksOS/clients/logic/ClientService';

Validates:
✅ Web import updated
✅ Web build succeeds
✅ No 'module not found' errors
```

**Step 4: Update Mobile Platform**
```
Before:
import ClientService from '../../services/ClientService';

After:
import ClientService from '../../../../bricksOS/clients/logic/ClientService';

Validates:
✅ Mobile import updated
✅ Metro bundler succeeds
✅ No errors
```

**Step 5: Remove Duplicates**
```
Deletes:
- /odv-truest/src/lots/clients/services/ClientService.js ✅
- /gseat-pro/services/ClientService.js ✅

Searches for remaining imports:
✅ All found and updated
✅ No orphaned references
```

**Step 6: Test**
```
Runs:
- npm run test (web) ✅ All pass
- npm run lint (web) ✅ No errors
- Manual feature test ✅ Works

Mobile:
- npm run build ✅ Success
- Manual feature test ✅ Works
```

**Step 7: Commit**
```
Commit message:
refactor(bricks): migrate ClientService to BricksOS for cross-platform sharing

- Extract pure JavaScript service to /bricksOS/clients/logic/
- Update web platform imports (@bricksOS alias)
- Update mobile platform imports (relative path)
- Remove duplicate services from /lots/ and /gseat-pro/
- All tests passing on both platforms
```

### Result
✅ One source of truth for client logic
✅ 30% less code duplication
✅ Easier maintenance (fix once, works everywhere)
✅ Consistent behavior across platforms

---

## Example 2: Schema Safety - Create Claims History Table

### Scenario
You need to track the history of claim status changes for auditing purposes. Claims have a many-to-one relationship with assignments.

### Natural Language Trigger
```
YOU: "Add a claims_history table that tracks every status change on claims, with RLS so valets only see their own"
```

### What Happens
```
CLAUDE: Schema Safety Toolkit activated (supabase-schema-expert)
```

### The Workflow

**Step 1: Validate Requirements**
```
Claude: "Let me clarify the requirements:
- Each claim can have multiple history records?
- What status transitions exist?
- Who should access these records?
- Do you need indexes for performance?
- Any special cascade behavior needed?"

You: "Yes, one claim can have many status changes.
Status transitions: pending → under_review → approved/rejected.
Only the valet who owns the claim and managers should see.
Index on claim_id for speed.
Cascade delete when claim is deleted."
```

**Step 2: Design Schema**
```
CREATE TABLE public.claims_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_id uuid NOT NULL,
  old_status text,
  new_status text NOT NULL,
  reason text,
  changed_by uuid NOT NULL,  -- who changed it
  created_at timestamp DEFAULT now(),
  updated_at timestamp DEFAULT now()
);

-- Foreign keys
ALTER TABLE claims_history
  ADD CONSTRAINT fk_claims_history_claim
  FOREIGN KEY (claim_id) REFERENCES claims(id) ON DELETE CASCADE;

ALTER TABLE claims_history
  ADD CONSTRAINT fk_claims_history_valet
  FOREIGN KEY (changed_by) REFERENCES valets(id) ON DELETE SET NULL;

-- Indexes for performance
CREATE INDEX idx_claims_history_claim ON claims_history(claim_id);
CREATE INDEX idx_claims_history_valet ON claims_history(changed_by);

-- Documentation
COMMENT ON TABLE claims_history IS 'Audit trail for claim status changes';
COMMENT ON CONSTRAINT fk_claims_history_claim ON claims_history
  IS 'Cascades to claims - deleting claim deletes history';
```

**Step 3: Design RLS Policies**
```
-- Enable RLS
ALTER TABLE claims_history ENABLE ROW LEVEL SECURITY;

-- Valets can view history of their own claims
CREATE POLICY "valets_can_view_own_claims_history"
ON claims_history FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM claims c
    WHERE c.id = claims_history.claim_id
    AND c.valet_id = auth.uid()
  )
);

-- Managers can view all claims history
CREATE POLICY "managers_can_view_all_claims_history"
ON claims_history FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM valets v
    WHERE v.id = auth.uid()
    AND v.is_manager = true
  )
);

-- Only system can insert (not valets directly)
CREATE POLICY "system_can_insert_claims_history"
ON claims_history FOR INSERT
TO service_role  -- Only Edge Functions/backend
WITH CHECK (true);
```

**Step 4: Test on Development Branch**
```
✅ Migration applies successfully
✅ Table structure matches design
✅ Foreign keys work correctly
✅ RLS policies block unauthorized access
✅ Can insert and read test data correctly
```

**Step 5: Run Security Advisor**
```
Security check results:
✅ No issues found
✅ RLS policies are correct
✅ No exposed sensitive data

Performance check results:
✅ Indexes on FK columns (good)
✅ No n+1 query patterns
✅ Table estimated <10M rows (suitable for this design)
```

**Step 6: Generate TypeScript Types**
```
// @types/supabase.ts
export type ClaimsHistory = {
  id: string;
  claim_id: string;
  old_status: string | null;
  new_status: string;
  reason: string | null;
  changed_by: string | null;
  created_at: string;
  updated_at: string;
};
```

**Step 7: Deploy to Production**
```
✅ Backup created before migration
✅ Migration applied successfully
✅ Table appears in production
✅ No errors in logs
✅ RLS policies working correctly
```

### Result
✅ Complete audit trail for claims
✅ Valets only see their own history
✅ Managers see all
✅ Data integrity protected with RLS
✅ No common schema gotchas
✅ Production-safe table

---

## Example 3: UI Component Builder - Create Assignment Form

### Scenario
You need a form for valets to create quick assignments with fields: job type, location, rate.

### Natural Language Trigger
```
YOU: "Build a quick assignment creation form that works on mobile and desktop"
```

### What Happens
```
CLAUDE: UI Component Builder activated (odv-designer)
```

### The Workflow

**Step 1: Understand Requirements**
```
Claude asks:
- Which valet creates the assignment? (Dispatcher/manager)
- Required fields? (Job type, location, rate, vehicle)
- Mobile first?
- Any special validations?

You answer:
- Dispatcher creates it
- All fields required
- Yes, mobile first
- Rate must be ≥ $10
```

**Step 2: Design Layout (ASCII Wireframe)**
```
MOBILE:
┌─────────────────────────┐
│ Quick Assignment Form    │
├─────────────────────────┤
│ Job Type                │
│ ┌─────────────────────┐ │
│ │ Valet / Attendant ▼ │ │
│ └─────────────────────┘ │
│                         │
│ Location                │
│ ┌─────────────────────┐ │
│ │ Tesla Garage        │ │
│ └─────────────────────┘ │
│                         │
│ Rate ($)                │
│ ┌─────────────────────┐ │
│ │ 25                  │ │
│ └─────────────────────┘ │
│                         │
│ Vehicle                 │
│ ┌─────────────────────┐ │
│ │ BMW Model X    ▼    │ │
│ └─────────────────────┘ │
│                         │
│ [Create Assignment]     │
└─────────────────────────┘

DESKTOP (md breakpoint):
┌──────────────────────────────────────┐
│ Quick Assignment Form                │
├──────────────────────────────────────┤
│ Job Type        │ Location           │
│ ┌───────────┐   │ ┌───────────────┐ │
│ │ Valet   ▼ │   │ │ Tesla Garage▼ │ │
│ └───────────┘   │ └───────────────┘ │
│                                      │
│ Rate ($)       │ Vehicle            │
│ ┌───────────┐   │ ┌───────────────┐ │
│ │ 25        │   │ │ BMW Model X ▼ │ │
│ └───────────┘   │ └───────────────┘ │
│                                      │
│ [Create Assignment]                  │
└──────────────────────────────────────┘
```

**Step 3: Browse Design Inspiration**
```
21st.dev MCP search: "form with select and number input"
Results show:
- shadcn/ui Form component pattern
- Responsive grid layout (md:grid-cols-2)
- Error message styling
- Focus/hover states
- Vegas Gold (#aea36d) accent color
```

**Step 4: Design Theme**
```
Colors:
- Primary: #aea36d (Vegas Gold)
- Background: #ffffff
- Text: #000000
- Error: #dc2626 (red)
- Success: #16a34a (green)

Fonts:
- Labels: Inter 14px bold
- Inputs: Inter 16px
- Errors: Inter 12px red

Spacing:
- Form gap: 1.5rem (md: 1rem between columns)
- Input padding: 0.75rem
- Button padding: 0.75rem 1.5rem

Responsive:
- Mobile: full width stacked
- Tablet+: 2-column grid
```

**Step 5: Build Component**
```javascript
// /odv-truest/src/lots/assignments/vehicles/QuickAssignmentForm.jsx

import { useState } from 'react';
import { selectJobTypes, selectLocations } from '@lots/assignments/data';

export default function QuickAssignmentForm({ onSuccess }) {
  const [formData, setFormData] = useState({
    jobType: '',
    location: '',
    rate: '',
    vehicle: ''
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.jobType) newErrors.jobType = 'Required';
    if (!formData.location) newErrors.location = 'Required';
    if (!formData.rate) newErrors.rate = 'Required';
    else if (parseFloat(formData.rate) < 10) newErrors.rate = 'Minimum $10';
    if (!formData.vehicle) newErrors.vehicle = 'Required';
    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = validate();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setLoading(true);
    try {
      // API call here
      await createAssignment(formData);
      onSuccess();
    } catch (error) {
      setErrors({ submit: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 md:space-y-4">
      <h2 className="text-2xl font-bold text-gray-900">Quick Assignment</h2>

      {errors.submit && (
        <div className="p-4 bg-red-50 border border-red-200 rounded">
          <p className="text-red-700">{errors.submit}</p>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4 md:gap-6">
        {/* Job Type */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Job Type
          </label>
          <select
            value={formData.jobType}
            onChange={(e) => handleChange('jobType', e.target.value)}
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:[#aea36d] ${
              errors.jobType ? 'border-red-500' : 'border-gray-300'
            }`}
          >
            <option value="">Select job type</option>
            {selectJobTypes.map(type => (
              <option key={type.id} value={type.id}>{type.name}</option>
            ))}
          </select>
          {errors.jobType && <p className="text-red-500 text-xs mt-1">{errors.jobType}</p>}
        </div>

        {/* Location */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Location
          </label>
          <select
            value={formData.location}
            onChange={(e) => handleChange('location', e.target.value)}
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:[#aea36d] ${
              errors.location ? 'border-red-500' : 'border-gray-300'
            }`}
          >
            <option value="">Select location</option>
            {selectLocations.map(loc => (
              <option key={loc.id} value={loc.id}>{loc.name}</option>
            ))}
          </select>
          {errors.location && <p className="text-red-500 text-xs mt-1">{errors.location}</p>}
        </div>

        {/* Rate */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Rate ($)
          </label>
          <input
            type="number"
            value={formData.rate}
            onChange={(e) => handleChange('rate', e.target.value)}
            min="10"
            step="0.50"
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:[#aea36d] ${
              errors.rate ? 'border-red-500' : 'border-gray-300'
            }`}
          />
          {errors.rate && <p className="text-red-500 text-xs mt-1">{errors.rate}</p>}
        </div>

        {/* Vehicle */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Vehicle
          </label>
          <select
            value={formData.vehicle}
            onChange={(e) => handleChange('vehicle', e.target.value)}
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:[#aea36d] ${
              errors.vehicle ? 'border-red-500' : 'border-gray-300'
            }`}
          >
            <option value="">Select vehicle</option>
            {selectVehicles.map(v => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
          {errors.vehicle && <p className="text-red-500 text-xs mt-1">{errors.vehicle}</p>}
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full md:w-auto bg-[#aea36d] text-white px-6 py-2 rounded-md hover:bg-[#8b7d52] disabled:opacity-50 transition"
      >
        {loading ? 'Creating...' : 'Create Assignment'}
      </button>
    </form>
  );
}
```

**Step 6: Refine & Polish**
```
21st.dev refiner suggestions:
- Add loading state animation
- Add smooth focus transitions
- Improve spacing consistency
- Add tooltip for rate minimum

Implemented:
✅ Smooth transitions
✅ Clear error messages
✅ Proper focus states
✅ Accessible labels
✅ Mobile-first responsive
✅ Vegas Gold theme
```

**Step 7: Add to Component Library**
```
File location:
/odv-truest/src/lots/assignments/vehicles/QuickAssignmentForm.jsx

JSDoc comment:
/**
 * Quick Assignment Creation Form
 * @param {Function} onSuccess - Callback when assignment created
 * @returns {JSX.Element}
 *
 * @example
 * <QuickAssignmentForm onSuccess={() => navigate('/assignments')} />
 */
```

**Step 8: Integrate**
```
In your page:
import QuickAssignmentForm from '@lots/assignments/vehicles/QuickAssignmentForm';

// Use in page:
<QuickAssignmentForm onSuccess={handleRefresh} />
```

### Result
✅ Beautiful, accessible form
✅ Works on mobile and desktop
✅ Vegas Gold theme applied
✅ Proper validation and error handling
✅ Ready to use in production

---

## Example 4: Data Integration - Migrate Rosters from Bubble

### Scenario
You're migrating valet rosters from Bubble (70K+ records) to Supabase with proper XP calculation based on tenure.

### Natural Language Trigger
```
YOU: "Migrate all rosters from Bubble and assign XP based on how long they've been with us"
```

### What Happens
```
CLAUDE: Data Integration Toolkit activated (data agent)
```

### The Workflow

**Step 1: Verify Connection**
```
✅ Bubble API authenticated
✅ Rate limits: 100 calls/second
✅ Data available: 1,247 roster records found
✅ Fresh data (updated 2 hours ago)
```

**Step 2: Map Fields**
```
Bubble Rosters → Supabase Valets

bubble.name → valets.name
bubble.email → valets.email
bubble.phone → valets.phone
bubble.hire_date → valets.hire_date
bubble.garage_id → valets.current_garage_id
bubble.is_active → valets.is_active
bubble.special_skills → valets.skills (JSON array)
```

**Step 3: Fetch Sample**
```
Sample of 10 records retrieved:
✅ All fields present
✅ Formats valid (emails, phone numbers)
✅ hire_date ranges from 2018-2024
✅ No obvious data quality issues
```

**Step 4: Deduplication Strategy**
```
Unique identifier: email
Approach: Skip duplicate emails (later records replace earlier)
Conflict handling: Newer record wins if hire_date conflicts
Expected duplicates: ~50 (0.4%) - mostly old/test accounts
```

**Step 5: Data Pipeline**
```javascript
// Migration script
async function migrateRosters() {
  const rosterRecords = [];
  let offset = 0;
  let totalProcessed = 0;
  let totalSkipped = 0;

  // Fetch with pagination
  while (offset < TOTAL_RECORDS) {
    const batch = await fetchFromBubble(offset, 100);

    for (const bubbleRoster of batch) {
      try {
        // Transform
        const valet = {
          email: bubbleRoster.email,
          name: bubbleRoster.name,
          phone: bubbleRoster.phone,
          hire_date: new Date(bubbleRoster.hire_date),
          current_garage_id: mapGarageId(bubbleRoster.garage_id),
          is_active: bubbleRoster.is_active,
          skills: bubbleRoster.special_skills.split(',')
        };

        // Check for duplicate
        const existing = await checkDuplicate(valet.email);
        if (existing) {
          totalSkipped++;
          continue;
        }

        rosterRecords.push(valet);
        totalProcessed++;
      } catch (error) {
        logError(`Failed to process roster: ${bubbleRoster.email}`, error);
      }
    }
    offset += 100;
  }

  return { rosterRecords, totalProcessed, totalSkipped };
}
```

**Step 6: Test on Development**
```
✅ Processed 1,247 records
✅ Skipped 50 duplicates
✅ Final count: 1,197 unique valets
✅ All transformed correctly
✅ Foreign keys resolve (garages exist)
✅ No data corruption
```

**Step 7: Validate Data Quality**
```
✅ All emails unique and valid
✅ All hire_dates are valid
✅ Phone numbers consistent format
✅ Garage IDs all exist
✅ No missing required fields
✅ Tenure ranges: 2-6 years (average 3.2 years)
```

**Step 8: Calculate XP**
```javascript
// XP calculation based on tenure
function calculateXP(hireDate) {
  const yearsEmployed = (Date.now() - hireDate) / (1000 * 60 * 60 * 24 * 365);

  if (yearsEmployed >= 5) return 1000;      // 5+ years
  if (yearsEmployed >= 3) return 750;       // 3+ years
  if (yearsEmployed >= 2) return 500;       // 2+ years
  if (yearsEmployed >= 1) return 250;       // 1+ years
  return 100;                                 // < 1 year
}

// Apply XP
for (const valet of valets) {
  const xp = calculateXP(valet.hire_date);
  await awardXP(valet.id, xp, 'migration_tenure_recognition');
}
```

**Step 9: Pre-Deploy Validation**
```
✅ Record count matches (1,197)
✅ All valets migrated
✅ XP awarded correctly
✅ Spot-check 20 random valets - all correct
✅ RLS policies tested - valets can see only themselves
✅ Managers can see all
✅ Business stakeholder approves
```

**Step 10: Execute Migration**
```
✅ Backup created
✅ 1,197 valets inserted
✅ 1,197 XP awards recorded
✅ 0 errors during migration
✅ Audit trail logged
```

**Step 11: Post-Migration Verify**
```
✅ 1,197 valets in production
✅ Spot-checked 30 records - all correct
✅ Valets can log in
✅ Managers see complete roster
✅ XP visible in valet profiles
✅ No errors in logs
```

### Result
✅ 1,197 valets migrated
✅ XP calculated fairly based on tenure
✅ Cross-platform consistency
✅ Zero data loss
✅ Production ready

---

## Example 5: AI Deployment - Deploy AssignmentAgent

### Scenario
You want Buddha (operations orchestrator) to automatically process new assignments without human intervention. Create an AssignmentAgent on RunPod.

### Natural Language Trigger
```
YOU: "Deploy an AssignmentAgent so Buddha can automatically process new assignments"
```

### What Happens
```
CLAUDE: AI Deployment Toolkit activated (nexus)
```

### The Workflow

**Step 1: Define Responsibilities**
```
Assistant: "Let me clarify the AssignmentAgent scope:
- What decisions should it make autonomously?
- Which decisions require human approval?
- What's success (assignment processed)?
- What's failure (needs escalation)?"

You: "It should:
- Validate assignment is valid (valet available, location OK)
- Assign to available valet (auto-matching)
- Escalate if no valets available (needs human decision)
- Create check-in reminder
- Success: assignment state = 'assigned' with valet_id
- Fail: needs manager approval"
```

**Step 2: Design Orchestration**
```
Buddha (Operations Orchestrator)
  ↓
  Trigger: New assignment created (database event)
  ↓
  Decision: Is this for AssignmentAgent?
    Yes → Delegate to AssignmentAgent
    No → Delegate to another agent
  ↓
  Pass context:
    - assignment_id
    - job_type
    - location
    - required_skills
    - preferred_valet_id (if specified)
  ↓
  Wait for response
  ↓
  Handle result:
    - SUCCESS: Update assignment.valet_id
    - ESCALATE: Notify manager for review
    - ERROR: Log error, alert team
```

**Step 3: Configure RunPod**
```
RunPod Configuration:
- Template: Claude Sonnet 4.5 Serverless
- Min pods: 0 (auto-scale down when idle)
- Max pods: 2 (prevent runaway costs)
- Cost limit: $100/month (hard cap)
- Timeout: 5 minutes
- Memory: 16GB (sufficient for LLM)

Environment variables:
- SUPABASE_URL: https://bmmfmmdpphbndezgugtx.supabase.co
- SUPABASE_SERVICE_ROLE: [key]
- RUNPOD_API_KEY: [key]
- LOG_LEVEL: debug (for first week)
```

**Step 4: Implement Worker Logic**
```javascript
// /ai-system/agency/agents/AssignmentAgent.js

import { AgentBase } from './AgentBase.js';
import { supabase } from '@shared/supabase.js';

export class AssignmentAgent extends AgentBase {
  constructor() {
    super('AssignmentAgent', 'Claude Sonnet 4.5');
  }

  async processAssignment(context) {
    const { assignmentId, jobType, location, requiredSkills } = context;

    try {
      // 1. Validate assignment
      const assignment = await supabase
        .from('assignments')
        .select('*')
        .eq('id', assignmentId)
        .single();

      if (assignment.valet_id) {
        return { status: 'already_assigned', reason: 'Valet already assigned' };
      }

      // 2. Find available valets
      const availableValets = await this.findAvailableValets(location, requiredSkills);

      if (availableValets.length === 0) {
        return {
          status: 'escalate',
          reason: 'No available valets matching criteria',
          requiresApproval: true
        };
      }

      // 3. Auto-match valet
      const selectedValet = this.selectBestValet(availableValets);

      // 4. Update assignment
      await supabase
        .from('assignments')
        .update({
          valet_id: selectedValet.id,
          state: 'assigned',
          assigned_at: new Date()
        })
        .eq('id', assignmentId);

      // 5. Create check-in reminder
      await supabase
        .from('reminders')
        .insert({
          valet_id: selectedValet.id,
          assignment_id: assignmentId,
          type: 'check_in',
          scheduled_for: new Date(Date.now() + 30 * 60000) // 30 mins
        });

      // Log decision
      this.logDecision({
        type: 'assignment_processed',
        assignmentId,
        valetId: selectedValet.id,
        reason: 'Auto-matched available valet'
      });

      return {
        status: 'success',
        valetId: selectedValet.id,
        message: `Assignment assigned to ${selectedValet.name}`
      };

    } catch (error) {
      this.logError('Assignment processing failed', error);
      return {
        status: 'error',
        error: error.message,
        requiresApproval: true
      };
    }
  }

  async findAvailableValets(location, requiredSkills) {
    // Query logic to find matching valets
    // ...
  }

  selectBestValet(valets) {
    // Selection logic (PowerScore, preferences, etc.)
    // ...
  }
}
```

**Step 5: Setup Database Trigger**
```sql
-- Trigger new assignments to AssignmentAgent

CREATE TRIGGER trigger_new_assignment
AFTER INSERT ON assignments
FOR EACH ROW
EXECUTE FUNCTION invoke_assignment_agent(
  json_build_object(
    'assignment_id', NEW.id,
    'job_type', NEW.job_type,
    'location', NEW.location,
    'required_skills', NEW.required_skills
  )
);

-- Queue table for async processing
CREATE TABLE IF NOT EXISTS assignment_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id uuid NOT NULL REFERENCES assignments(id),
  state text DEFAULT 'pending', -- pending, processing, complete, failed
  result jsonb,
  created_at timestamp DEFAULT now(),
  processed_at timestamp,
  error_message text
);
```

**Step 6: Create Edge Function**
```javascript
// /supabase/functions/process-assignment/index.ts

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabase = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE'))

serve(async (req) => {
  try {
    const { assignmentId, context } = await req.json()

    // Call RunPod endpoint
    const response = await fetch('https://api.runpod.io/v2/[YOUR_ENDPOINT]/run', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${Deno.env.get('RUNPOD_API_KEY')}` },
      body: JSON.stringify({ input: { type: 'process_assignment', context } })
    })

    const result = await response.json()

    // Update queue
    await supabase
      .from('assignment_queue')
      .update({ state: 'complete', result: result })
      .eq('assignment_id', assignmentId)

    return new Response(JSON.stringify({ success: true, result }), {
      headers: { 'Content-Type': 'application/json' }
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    })
  }
})
```

**Step 7: Integrate with Buddha**
```javascript
// Update Buddha orchestrator config

buddha.registerAgent('AssignmentAgent', {
  capabilities: ['process_assignments'],
  triggers: ['new_assignment_created'],
  costEstimate: '$0.01-0.05 per assignment',
  escalationPath: 'manager_approval'
});

// When assignment created:
buddha.onEvent('assignment_created', async (assignment) => {
  const result = await buddha.delegate('AssignmentAgent', {
    assignmentId: assignment.id,
    jobType: assignment.job_type,
    location: assignment.location,
    requiredSkills: assignment.required_skills
  });

  if (result.status === 'success') {
    // Already processed
    return;
  } else if (result.status === 'escalate') {
    // Notify manager
    await buddha.sendAlert({
      type: 'assignment_needs_review',
      assignmentId: assignment.id,
      reason: result.reason,
      recipient: 'manager'
    });
  }
});
```

**Step 8: Setup Cost Controls**
```javascript
// Cost tracking

const costTracker = {
  monthlyBudget: 100,  // $100/month
  perRequestLimit: 0.10,  // $0.10 per request
  alerts: {
    warn: 75,  // Alert at 75%
    critical: 90  // Alert at 90%
    pause: 100  // Pause at 100%
  }
};

// Monitor every request
async function trackCost(result) {
  const estimatedCost = result.tokens_used * 0.000015; // Sonnet pricing
  monthlyTotal += estimatedCost;

  if (estimatedCost > costTracker.perRequestLimit) {
    logger.warn(`High cost for assignment: $${estimatedCost}`);
  }

  if (monthlyTotal > costTracker.monthlyBudget * 0.90) {
    alert('Cost approaching limit! 90% of budget used');
  }

  if (monthlyTotal > costTracker.monthlyBudget) {
    throw new Error('Monthly budget exceeded');
  }
}
```

**Step 9: Testing**
```
✅ Happy path: New assignment → AssignmentAgent → Valet assigned
✅ Error path: No valets available → Escalate to manager
✅ Concurrent: 10 assignments simultaneously → All processed
✅ Cost tracking: Verified accurate pricing
✅ Response time: <30 seconds per assignment

Monitoring active:
✅ All decisions logged
✅ Cost alerts configured
✅ Team ready for production
```

**Step 10: Deploy**
```
✅ Edge Function deployed
✅ Database triggers active
✅ RunPod endpoint reachable
✅ Cost limits enforced
✅ Logging comprehensive
✅ Manual oversight ready

First 24 hours monitoring:
✅ 47 assignments processed
✅ 45 successful (95.7%)
✅ 2 escalated to manager
✅ Average cost: $0.03/assignment
✅ Average response: 12 seconds
```

### Result
✅ Buddha can now orchestrate assignment processing autonomously
✅ 95%+ success rate on auto-assignment
✅ Costs strictly controlled
✅ Human oversight for edge cases
✅ Valet experience improved (faster assignments)

---

## Summary: Power of Skills

With these 5 core skills, you can now:

1. **BricksOS Migration** - Share logic across platforms
2. **Schema Safety** - Add database tables without gotchas
3. **UI Component Builder** - Create responsive forms/components quickly
4. **Data Integration** - Migrate and sync large datasets
5. **AI Deployment** - Deploy intelligent automation

**Expected Development Velocity:** 3-4x faster, with higher quality and fewer bugs.

---

*Next Phase: Advanced skills like Assignment Lifecycle, Badge Management, Equipment Management, Financial Calculations, Voice Integration*
