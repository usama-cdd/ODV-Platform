#!/bin/bash

# GitHub Branch Protection Setup Script
# This script applies the branch protection rules defined in branch-protection-rules.json

set -e

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if required environment variables are set
if [ -z "$GITHUB_TOKEN" ]; then
    echo -e "${RED}Error: GITHUB_TOKEN environment variable is not set${NC}"
    echo "Please set your GitHub Personal Access Token with repo permissions"
    echo "export GITHUB_TOKEN=your_token_here"
    exit 1
fi

if [ -z "$GITHUB_REPO" ]; then
    echo -e "${RED}Error: GITHUB_REPO environment variable is not set${NC}"
    echo "Please set the repository in format: owner/repo"
    echo "export GITHUB_REPO=ODV-PLATFORM/odv-platform"
    exit 1
fi

# GitHub API base URL
API_BASE="https://api.github.com/repos/$GITHUB_REPO"

echo -e "${GREEN}Setting up branch protection rules for $GITHUB_REPO${NC}"

# Function to apply protection rules to a branch
apply_branch_protection() {
    local branch=$1
    local rules=$2
    
    echo -e "${YELLOW}Configuring protection for branch: $branch${NC}"
    
    # Create the API payload
    local payload=$(echo "$rules" | jq '{
        required_status_checks: .required_status_checks,
        enforce_admins: .enforce_admins,
        required_pull_request_reviews: .required_pull_request_reviews,
        restrictions: .restrictions,
        allow_force_pushes: .allow_force_pushes,
        allow_deletions: .allow_deletions,
        required_conversation_resolution: .required_conversation_resolution,
        required_signatures: .require_signed_commits,
        lock_branch: false,
        allow_fork_syncing: true
    }')
    
    # Apply the protection rules
    response=$(curl -s -X PUT \
        -H "Authorization: token $GITHUB_TOKEN" \
        -H "Accept: application/vnd.github.v3+json" \
        "$API_BASE/branches/$branch/protection" \
        -d "$payload")
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Successfully configured protection for $branch${NC}"
    else
        echo -e "${RED}✗ Failed to configure protection for $branch${NC}"
        echo "$response"
    fi
}

# Read the configuration file
CONFIG_FILE=".github/branch-protection-rules.json"
if [ ! -f "$CONFIG_FILE" ]; then
    echo -e "${RED}Error: Configuration file $CONFIG_FILE not found${NC}"
    exit 1
fi

# Parse the configuration
CONFIG=$(cat "$CONFIG_FILE")

# Apply protection rules for each branch
echo "$CONFIG" | jq -r '.branch_protection_rules | to_entries[] | @base64' | while read -r branch_data; do
    decoded=$(echo "$branch_data" | base64 --decode)
    branch=$(echo "$decoded" | jq -r '.key')
    rules=$(echo "$decoded" | jq -r '.value.protection_rules')
    
    # Skip pattern-based branches (those with wildcards)
    if [[ "$branch" == *"*"* ]]; then
        echo -e "${YELLOW}Skipping pattern-based branch: $branch (must be configured manually)${NC}"
        continue
    fi
    
    apply_branch_protection "$branch" "$rules"
done

# Configure repository settings
echo -e "${YELLOW}Configuring repository merge settings...${NC}"

merge_settings=$(echo "$CONFIG" | jq '.merge_settings')

# Update repository settings
repo_update=$(curl -s -X PATCH \
    -H "Authorization: token $GITHUB_TOKEN" \
    -H "Accept: application/vnd.github.v3+json" \
    "$API_BASE" \
    -d "{
        \"allow_merge_commit\": $(echo "$merge_settings" | jq '.allow_merge_commit'),
        \"allow_squash_merge\": $(echo "$merge_settings" | jq '.allow_squash_merge'),
        \"allow_rebase_merge\": $(echo "$merge_settings" | jq '.allow_rebase_merge'),
        \"delete_branch_on_merge\": $(echo "$merge_settings" | jq '.delete_branch_on_merge'),
        \"allow_auto_merge\": $(echo "$merge_settings" | jq '.auto_merge_enabled')
    }")

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Successfully configured repository settings${NC}"
else
    echo -e "${RED}✗ Failed to configure repository settings${NC}"
fi

# Enable automated security fixes
echo -e "${YELLOW}Enabling automated security fixes...${NC}"

security_response=$(curl -s -X PUT \
    -H "Authorization: token $GITHUB_TOKEN" \
    -H "Accept: application/vnd.github.london-preview+json" \
    "$API_BASE/automated-security-fixes")

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Successfully enabled automated security fixes${NC}"
else
    echo -e "${RED}✗ Failed to enable automated security fixes${NC}"
fi

echo -e "${GREEN}Branch protection setup complete!${NC}"
echo ""
echo "Note: Pattern-based branches (release/*, hotfix/*) must be configured manually in GitHub UI"
echo "Go to: Settings → Branches → Add rule"
echo ""
echo "To verify the configuration:"
echo "curl -H \"Authorization: token \$GITHUB_TOKEN\" $API_BASE/branches/main/protection"