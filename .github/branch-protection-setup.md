# Branch-Specific Access Control Setup

## Restricting Corte to `corte-collaboration` Branch Only

### Step 1: Add Branch Protection Rules

Go to: `Settings → Branches → Add rule`

#### For `main` branch:
- **Branch name pattern:** `main`
- ✅ **Restrict who can push to matching branches**
  - Add only yourself (fresh4lyph)
- ✅ **Require pull request reviews before merging**
- ✅ **Require status checks to pass**
- ✅ **Include administrators**
- ✅ **Do not allow bypassing the above settings**

#### For `claude-2-overnight` and other branches:
- **Branch name pattern:** `claude-*`
- ✅ **Restrict who can push to matching branches**
  - Add only yourself
- ✅ **Lock branch** (read-only)

#### For `corte-collaboration` branch:
- **Branch name pattern:** `corte-collaboration`
- ✅ **Require pull request reviews** (you must approve)
- ✅ **Dismiss stale pull request approvals**
- ✅ **Require status checks to pass**
- ⚠️ **Allow Corte to push** (but require PR for merges)

### Step 2: Create Rulesets (GitHub Enterprise/Pro Feature)

If you have GitHub Pro/Enterprise, use Rulesets for more granular control:

```yaml
# .github/rulesets/corte-access.yml
name: Corte Access Restrictions
target: branch
enforcement: active
conditions:
  ref_name:
    exclude:
      - "refs/heads/corte-*"
    include:
      - "refs/heads/*"
bypass_actors:
  - actor_id: YOUR_USER_ID
    actor_type: User
rules:
  - type: deletion
  - type: required_linear_history
  - type: restrict_pushes
    parameters:
      authorized_actors:
        - YOUR_USERNAME
```

### Step 3: Use GitHub Actions for Enforcement

Create a workflow that enforces branch restrictions:

```yaml
# .github/workflows/branch-access-control.yml
name: Branch Access Control

on:
  push:
    branches: ['**']
  pull_request:
    branches: ['**']

jobs:
  check-access:
    runs-on: ubuntu-latest
    steps:
      - name: Check branch access
        uses: actions/github-script@v7
        with:
          script: |
            const branch = context.ref.replace('refs/heads/', '');
            const actor = context.actor;
            
            // Define access rules
            const accessRules = {
              'main': ['fresh4lyph'],
              'claude-2-overnight': ['fresh4lyph'],
              'corte-collaboration': ['fresh4lyph', 'corte'],
              'corte-feature-*': ['corte', 'fresh4lyph']
            };
            
            // Check if user has access to branch
            let hasAccess = false;
            for (const [pattern, allowedUsers] of Object.entries(accessRules)) {
              if (pattern.includes('*')) {
                const regex = new RegExp(pattern.replace('*', '.*'));
                if (regex.test(branch) && allowedUsers.includes(actor)) {
                  hasAccess = true;
                  break;
                }
              } else if (pattern === branch && allowedUsers.includes(actor)) {
                hasAccess = true;
                break;
              }
            }
            
            if (!hasAccess && branch !== 'corte-collaboration') {
              core.setFailed(`❌ ${actor} does not have access to branch ${branch}`);
            }
```