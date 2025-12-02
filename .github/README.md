# GitHub Configuration for ODV Platform

This directory contains GitHub-specific configuration files for the ODV Platform project.

## Contents

### `/CODEOWNERS`
Defines who should review code changes in different parts of the codebase. When someone opens a pull request, the appropriate code owners are automatically requested for review.

**Key Teams:**
- `@odv-platform/core-team` - Core maintainers
- `@odv-platform/frontend-team` - React/UI developers
- `@odv-platform/ai-team` - AI agent developers
- `@odv-platform/database-team` - Database/Data Connect experts
- `@odv-platform/mobile-team` - GSeat-Pro mobile app developers

### `/pull_request_template.md`
Template that appears when creating a new pull request. Ensures consistent PR descriptions and helps reviewers understand changes.

### `/CONTRIBUTING.md`
Comprehensive guide for contributors covering:
- Development workflow
- Branching strategy
- Commit conventions
- Code style guidelines
- Testing requirements
- AI-assisted development guidelines

### `/branch-protection-rules.json`
Configuration for GitHub branch protection rules. Defines:
- Review requirements
- Status check requirements
- Merge restrictions
- Team permissions

### `/scripts/setup-branch-protection.sh`
Script to apply branch protection rules via GitHub API.

## Setup Instructions

### 1. Create GitHub Teams
First, create the following teams in your GitHub organization:
- `core-team`
- `frontend-team`
- `backend-team`
- `ai-team`
- `database-team`
- `mobile-team`
- `ui-team`
- `business-logic-team`
- `design-team`
- `finance-team`
- `legal-team`
- `devops-team`
- `security-team`
- `documentation-team`
- `release-managers`
- `senior-developers`

### 2. Apply Branch Protection Rules

#### Option A: Using the Setup Script
```bash
# Set your GitHub token (needs repo permissions)
export GITHUB_TOKEN=your_personal_access_token

# Set the repository
export GITHUB_REPO=ODV-PLATFORM/odv-platform

# Run the setup script
./.github/scripts/setup-branch-protection.sh
```

#### Option B: Manual Setup via GitHub UI
1. Go to Settings → Branches
2. Add protection rules for each branch according to `branch-protection-rules.json`

### 3. Configure GitHub Apps

#### ChatGPT Codex Integration
1. Install the ChatGPT Codex GitHub App
2. Grant permissions to create PRs on `feature/*`, `fix/*`, and `docs/*` branches
3. Configure webhook for automated PR creation

#### Dependabot
1. Enable Dependabot in Security settings
2. Configure automated dependency updates
3. Set up auto-merge for patch updates

## Workflow Overview

### Standard Development Flow
```
main
 └─> develop
      └─> feature/your-feature
           └─> PR → Review → Squash Merge → develop
                └─> PR → Review → Merge → main
```

### Hotfix Flow
```
main
 └─> hotfix/critical-fix
      └─> PR → Expedited Review → Merge → main
           └─> Cherry-pick → develop
```

### AI-Assisted Development Flow
```
ChatGPT Codex
 └─> Creates feature/ai-generated-feature
      └─> Automated tests run
           └─> Human review required
                └─> Merge to develop
```

## Branch Protection Summary

### `main` (Production)
- ✅ 2 approving reviews required
- ✅ Dismiss stale reviews
- ✅ Require code owner reviews
- ✅ Require status checks (build, test, lint, security)
- ✅ Require up-to-date branch
- ✅ Restrict push access to core-team
- ❌ No force pushes
- ❌ No deletions

### `develop` (Integration)
- ✅ 1 approving review required
- ✅ Require code owner reviews
- ✅ Require status checks (build, test)
- ✅ Allow auto-merge
- ❌ No force pushes

### `feat/solid-gold-bricks` (Active Feature)
- ✅ 1 approving review required
- ✅ Build status check
- ✅ Allow force pushes (for rebasing)
- ✅ Allow auto-merge

## Commit Message Format

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
type(scope): subject

body

footer
```

**Types:** feat, fix, docs, style, refactor, test, chore, perf, ci

**AI-Assisted Commits:**
```
feat(component): implement feature with AI assistance

🤖 Generated with [Tool Name]
Co-Authored-By: AI Assistant <ai@provider.com>
```

## Pull Request Guidelines

1. **Use the PR template** - Fill out all sections
2. **Keep PRs focused** - One feature/fix per PR
3. **Add screenshots** - For UI changes
4. **Link issues** - Reference related issues
5. **Test thoroughly** - All tests must pass
6. **Update docs** - Keep documentation current

## Automated Workflows

### On Pull Request
- Run build and tests
- Check code formatting
- Security scanning
- Deploy preview (if frontend changes)

### On Merge to Main
- Deploy to production
- Update documentation site
- Notify Discord channel
- Create release notes

## Troubleshooting

### Common Issues

**PR checks failing?**
- Run `npm test` locally
- Check for lint errors: `npm run lint`
- Ensure branch is up-to-date with target

**Can't push to branch?**
- Check branch protection rules
- Ensure you have correct permissions
- For protected branches, create a PR instead

**CODEOWNERS not working?**
- Verify team names are correct
- Check that users are members of specified teams
- Ensure file paths match actual repository structure

## Maintenance

### Regular Tasks
- Review and update CODEOWNERS monthly
- Audit branch protection rules quarterly
- Clean up stale branches
- Update team memberships

### Monitoring
- Track PR metrics (time to review, merge rate)
- Monitor CI/CD performance
- Review security alerts
- Check automated dependency updates

## Contact

For questions or issues:
- Create an issue in the repository
- Contact @odv-platform/core-team
- Join #development channel on Discord