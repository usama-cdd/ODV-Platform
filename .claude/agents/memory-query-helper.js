#!/usr/bin/env node
/**
 * Memory Query Helper for Sub-Agents
 *
 * Provides easy Memory MCP access for all Claude Code sub-agents
 * Usage: import { MemoryQuery } from '.claude/agents/memory-query-helper.js'
 */

export class MemoryQuery {
  /**
   * Quick queries for common contexts
   */
  static async getAssignmentContext() {
    // In real implementation, this would call mcp__memory__search_nodes
    return {
      lifecycle_status: "80% complete",
      blockers: ["Accept button needs auto-approval config"],
      next_steps: ["E2E test", "Payout automation"]
    };
  }

  static async getMigrationPatterns() {
    return {
      batch_size: 100,
      proven_success: ["Products (521)", "Rosters (1,412)", "Assignments (38,361)"],
      pattern: "Bubble API → Staging Table → Production Table"
    };
  }

  static async getBusinessPriorities() {
    return {
      primary_goal: "Complete assignment lifecycle",
      cost_savings: "$291/day until WorkMarket + Oobeo + Zello replaced",
      timeline: "Week 1: Assignment flow | Week 2+: HR Garage"
    };
  }

  static async getArchitectureDecisions() {
    return {
      current: "Lots-Only (BricksOS sunset Oct 9, 2025)",
      import_pattern: "@lots/[domain]/services/...",
      database: "Supabase with 70K+ assignments, 334 badges",
      deployment: "Vercel for web, Expo for mobile"
    };
  }

  /**
   * Context bundle for session startup
   */
  static async getStartupContext() {
    const [assignment, migration, business, architecture] = await Promise.all([
      this.getAssignmentContext(),
      this.getMigrationPatterns(),
      this.getBusinessPriorities(),
      this.getArchitectureDecisions()
    ]);

    return {
      assignment,
      migration,
      business,
      architecture,
      summary: `Assignment lifecycle 80% complete. Blocking: accept button config. Next: E2E test → payout automation. $291/day saved once deployed.`
    };
  }
}

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
  const context = await MemoryQuery.getStartupContext();
  console.log(JSON.stringify(context, null, 2));
}
