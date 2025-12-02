#!/usr/bin/env node
/**
 * Session End Journal Hook
 *
 * Creates journal entries at major milestones
 * Updates Memory MCP with key learnings
 * Called by Yoda agent or manually: node .claude/hooks/session-end-journal.js
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

class SessionJournal {
  constructor() {
    this.projectRoot = process.cwd();
    this.journalDir = path.join(this.projectRoot, 'docs/journal');
    this.nowFile = path.join(this.projectRoot, 'docs/NOW.md');
  }

  async createJournalEntry(summary) {
    const date = new Date().toISOString().split('T')[0];
    const timestamp = new Date().toISOString();

    // Extract context from git
    const gitContext = this.getGitContext();

    // Get current branch and status
    const branch = this.getCurrentBranch();
    const filesChanged = this.getFilesChanged();

    const journalEntry = `# ${date}: ${summary.title}

**Date:** ${date}
**Branch:** \`${branch}\`
**Commit:** \`${gitContext.latestCommit}\`
**Impact:** ${summary.impact || '🟡 Normal'}
**Status:** ${summary.status || '✅ Complete'}

---

## 🎯 Summary

${summary.description}

## 📊 Changes

\`\`\`
Files Changed: ${filesChanged.length}
Additions: ${gitContext.additions} lines
Deletions: ${gitContext.deletions} lines
Net Change: ${gitContext.additions - gitContext.deletions} lines
\`\`\`

## 🔑 Key Learnings

${summary.learnings.map(l => `- ${l}`).join('\n')}

## 🧠 Memory MCP Updates

${summary.memoryUpdates ? summary.memoryUpdates.map(m => `- ${m}`).join('\n') : '(None)'}

## 🎯 Next Steps

${summary.nextSteps.map(s => `- [ ] ${s}`).join('\n')}

---

**Session Duration:** ${summary.duration || 'Unknown'}
**Tokens Used:** ${summary.tokensUsed || 'Unknown'}
**Agent Coordination:** ${summary.agentsUsed || 'Solo'}
`;

    // Write journal entry
    const filename = `${date}-${this.slugify(summary.title)}.md`;
    const filepath = path.join(this.journalDir, filename);

    if (!fs.existsSync(this.journalDir)) {
      fs.mkdirSync(this.journalDir, { recursive: true });
    }

    fs.writeFileSync(filepath, journalEntry);
    console.log(`✅ Journal entry created: ${filename}`);

    return filepath;
  }

  getCurrentBranch() {
    try {
      return execSync('git rev-parse --abbrev-ref HEAD', {
        encoding: 'utf8',
        cwd: this.projectRoot
      }).trim();
    } catch (error) {
      return 'unknown';
    }
  }

  getGitContext() {
    try {
      const latestCommit = execSync('git rev-parse --short HEAD', {
        encoding: 'utf8',
        cwd: this.projectRoot
      }).trim();

      const stats = execSync('git diff --shortstat HEAD~1 HEAD', {
        encoding: 'utf8',
        cwd: this.projectRoot
      }).trim();

      const match = stats.match(/(\d+) insertions?\(\+\), (\d+) deletions?\(-\)/);

      return {
        latestCommit,
        additions: match ? parseInt(match[1]) : 0,
        deletions: match ? parseInt(match[2]) : 0
      };
    } catch (error) {
      return {
        latestCommit: 'unknown',
        additions: 0,
        deletions: 0
      };
    }
  }

  getFilesChanged() {
    try {
      const files = execSync('git diff --name-only HEAD~1 HEAD', {
        encoding: 'utf8',
        cwd: this.projectRoot
      }).trim().split('\n').filter(Boolean);

      return files;
    } catch (error) {
      return [];
    }
  }

  slugify(text) {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  async updateNowWithSessionSummary(summary) {
    // Read NOW.md
    let nowContent = fs.readFileSync(this.nowFile, 'utf8');

    // Add session summary at the top
    const sessionSection = `
## 📝 Last Session: ${new Date().toLocaleDateString()}

**Completed:** ${summary.title}
**Impact:** ${summary.impact}
**Next:** ${summary.nextSteps[0]}

---

`;

    // Insert after the header
    const headerEnd = nowContent.indexOf('\n---\n') + 5;
    nowContent = nowContent.slice(0, headerEnd) + sessionSection + nowContent.slice(headerEnd);

    fs.writeFileSync(this.nowFile, nowContent);
    console.log('✅ NOW.md updated with session summary');
  }
}

// Example usage for Yoda agent
async function main() {
  const journal = new SessionJournal();

  // Example session summary (Yoda would generate this)
  const summary = {
    title: "Context Engineering System Complete",
    description: "Designed and implemented autonomous context management using NOW.md + Memory MCP + custom slash commands. Created /context-session command for quick context loading.",
    impact: "🟢 High",
    status: "✅ Complete",
    learnings: [
      "NOW.md with git hooks + auto-archive works well for linear history",
      "Memory MCP better for queryable knowledge graph (11 entities, 9 relations)",
      "Journals should be milestone-based, not commit-based",
      "Custom slash commands enable quick context loading without token overhead"
    ],
    memoryUpdates: [
      "Created Context Engineering Strategy entity",
      "Created Assignment Lifecycle MVP Status entity",
      "Created Business Critical Path entity"
    ],
    nextSteps: [
      "Test /context-session command in real session",
      "Build memory query helper for sub-agents",
      "Create session template for Yoda to populate"
    ],
    duration: "45 minutes",
    tokensUsed: "75K / 200K",
    agentsUsed: "Solo (with Memory MCP)"
  };

  await journal.createJournalEntry(summary);
  await journal.updateNowWithSessionSummary(summary);
}

// Only run if directly executed
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export { SessionJournal };
