#!/usr/bin/env node

/**
 * E2E Verification Suite for Lambano Connect — Claude Code & MCP Workspace Setup
 *
 * Verifies all deliverables against requirements (R1, R2, R3) and acceptance criteria
 * across 4 tiers:
 *   - Tier 1: Feature Coverage (Happy Path)
 *   - Tier 2: Boundary, Schema Parsing & Executable Checks
 *   - Tier 3: Cross-Feature Integration Checks
 *   - Tier 4: Real-World Operational & Remote Verification
 *
 * Usage:
 *   node scripts/verify-ai-setup.mjs [--tier=1|2|3|4] [--json] [--no-color]
 */

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

// Command line argument parsing
const args = process.argv.slice(2);
let selectedTier = null;
let outputJson = false;
let useColor = !process.env.NO_COLOR && process.stdout.isTTY;

for (const arg of args) {
  if (arg === "--help" || arg === "-h") {
    console.log(`
Lambano Connect — AI & MCP Setup E2E Test Runner

Usage:
  node scripts/verify-ai-setup.mjs [options]

Options:
  --tier=<1|2|3|4>, -t <1|2|3|4>   Run tests only for the specified tier
  --json                            Output results in JSON format
  --no-color                        Disable ANSI color codes
  --help, -h                        Show this help message
`);
    process.exit(0);
  } else if (arg.startsWith("--tier=")) {
    selectedTier = parseInt(arg.split("=")[1], 10);
  } else if (arg === "-t" && args[args.indexOf(arg) + 1]) {
    selectedTier = parseInt(args[args.indexOf(arg) + 1], 10);
  } else if (arg === "--json") {
    outputJson = true;
  } else if (arg === "--no-color") {
    useColor = false;
  }
}

// Color helpers
const colors = {
  reset: (str) => (useColor ? `\x1b[0m${str}\x1b[0m` : str),
  bold: (str) => (useColor ? `\x1b[1m${str}\x1b[0m` : str),
  dim: (str) => (useColor ? `\x1b[2m${str}\x1b[0m` : str),
  green: (str) => (useColor ? `\x1b[32m${str}\x1b[0m` : str),
  red: (str) => (useColor ? `\x1b[31m${str}\x1b[0m` : str),
  yellow: (str) => (useColor ? `\x1b[33m${str}\x1b[0m` : str),
  cyan: (str) => (useColor ? `\x1b[36m${str}\x1b[0m` : str),
  bgGreen: (str) => (useColor ? `\x1b[42m\x1b[30m${str}\x1b[0m` : str),
  bgRed: (str) => (useColor ? `\x1b[41m\x1b[37m${str}\x1b[0m` : str),
};

// Simple Frontmatter Parser (YAML in Markdown)
function parseFrontmatter(content) {
  const lines = content.split(/\r?\n/);
  if (lines.length === 0 || lines[0].trim() !== "---") {
    return { error: "Missing opening frontmatter delimiter (---) on line 1" };
  }
  let endIndex = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") {
      endIndex = i;
      break;
    }
  }
  if (endIndex === -1) {
    return { error: "Missing closing frontmatter delimiter (---)" };
  }

  const fmLines = lines.slice(1, endIndex);
  const data = {};
  let currentKey = null;
  let currentValue = [];

  const flush = () => {
    if (currentKey) {
      let val = currentValue.join("\n").trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      data[currentKey] = val;
    }
  };

  for (const line of fmLines) {
    const keyMatch = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (keyMatch) {
      flush();
      currentKey = keyMatch[1];
      const rest = keyMatch[2].trim();
      if (rest === "|" || rest === ">") {
        currentValue = [];
      } else {
        currentValue = [rest];
      }
    } else if (currentKey && (line.startsWith("  ") || line.startsWith("\t"))) {
      currentValue.push(line.trim());
    }
  }
  flush();

  const body = lines.slice(endIndex + 1).join("\n");
  return { data, body, error: null };
}

// Helper to run shell commands safely
function runCmd(cmd, options = {}) {
  try {
    return {
      success: true,
      stdout: execSync(cmd, {
        cwd: REPO_ROOT,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
        ...options,
      }).trim(),
      stderr: "",
    };
  } catch (err) {
    return {
      success: false,
      stdout: err.stdout ? err.stdout.toString().trim() : "",
      stderr: err.stderr ? err.stderr.toString().trim() : err.message,
      status: err.status,
    };
  }
}

// Test Suite Collection
const tests = [];

function registerTest(tier, id, title, fn) {
  tests.push({ tier, id, title, fn });
}

// ============================================================================
// TIER 1: Feature Coverage (Happy Path)
// ============================================================================

registerTest(
  1,
  "T1.1_technical_review_report_exists",
  "Technical Review Report Deliverable Exists",
  () => {
    const reportPath = path.join(REPO_ROOT, "docs/WORKSPACE_REVIEW_AND_AI_SETUP.md");
    if (!fs.existsSync(reportPath)) {
      throw new Error(`Review report file not found at docs/WORKSPACE_REVIEW_AND_AI_SETUP.md`);
    }
    const stat = fs.statSync(reportPath);
    if (stat.size < 500) {
      throw new Error(
        `Review report file is unexpectedly small (${stat.size} bytes; minimum expected 500 bytes)`,
      );
    }
    return { path: reportPath, sizeBytes: stat.size };
  },
);

registerTest(
  1,
  "T1.2_architecture_analysis_sections",
  "Report Contains Monorepo Architecture Analysis",
  () => {
    const reportPath = path.join(REPO_ROOT, "docs/WORKSPACE_REVIEW_AND_AI_SETUP.md");
    if (!fs.existsSync(reportPath)) {
      throw new Error(`Report file docs/WORKSPACE_REVIEW_AND_AI_SETUP.md does not exist`);
    }
    const content = fs.readFileSync(reportPath, "utf8");
    const requiredKeywords = [
      { label: "packages/shared (@lambano/shared)", regex: /@lambano\/shared|packages\/shared/i },
      { label: "apps/api (@lambano/api / NestJS)", regex: /@lambano\/api|apps\/api|nestjs/i },
      { label: "apps/web (@lambano/web / Next.js)", regex: /@lambano\/web|apps\/web|next\.?js/i },
      {
        label: "apps/mobile (@lambano/mobile / Expo)",
        regex: /@lambano\/mobile|apps\/mobile|expo/i,
      },
      { label: "Turborepo build pipeline", regex: /turborepo|turbo\.json|pipeline/i },
      { label: "ADR 0002 AI architecture", regex: /ADR\s*0002|omnibox|generative\s*ui/i },
    ];

    const missing = requiredKeywords.filter((k) => !k.regex.test(content));
    if (missing.length > 0) {
      throw new Error(
        `Missing architectural coverage for: ${missing.map((m) => m.label).join(", ")}`,
      );
    }
    return { checkedSections: requiredKeywords.length };
  },
);

registerTest(
  1,
  "T1.3_selection_rationale_sections",
  "Report Contains Skills & MCP Selection Rationale",
  () => {
    const reportPath = path.join(REPO_ROOT, "docs/WORKSPACE_REVIEW_AND_AI_SETUP.md");
    if (!fs.existsSync(reportPath)) {
      throw new Error(`Report file docs/WORKSPACE_REVIEW_AND_AI_SETUP.md does not exist`);
    }
    const content = fs.readFileSync(reportPath, "utf8");
    const requiredRationale = [
      { label: "MCP postgres", regex: /postgres/i },
      { label: "MCP github", regex: /github/i },
      { label: "MCP fetch", regex: /fetch/i },
      { label: "MCP puppeteer", regex: /puppeteer/i },
      { label: "Skill monorepo-quality", regex: /monorepo-quality/i },
      { label: "Skill pricing-engine", regex: /pricing-engine/i },
      { label: "Skill drizzle-schema", regex: /drizzle-schema/i },
      { label: "Skill mobile-audit", regex: /mobile-audit/i },
      { label: "Skill mcp-builder", regex: /mcp-builder/i },
      { label: "Skill sprint-task", regex: /sprint-task/i },
    ];

    const missing = requiredRationale.filter((r) => !r.regex.test(content));
    if (missing.length > 0) {
      throw new Error(
        `Report missing selection rationale for: ${missing.map((m) => m.label).join(", ")}`,
      );
    }
    return { checkedRationales: requiredRationale.length };
  },
);

registerTest(1, "T1.4_mcp_config_exists", "Project MCP Configuration Exists (.mcp.json)", () => {
  const configPath = path.join(REPO_ROOT, ".mcp.json");
  if (!fs.existsSync(configPath)) {
    throw new Error(`.mcp.json not found at workspace root`);
  }
  const raw = fs.readFileSync(configPath, "utf8");
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Failed to parse .mcp.json as JSON: ${err.message}`);
  }

  if (!parsed.mcpServers || typeof parsed.mcpServers !== "object") {
    throw new Error(`.mcp.json missing top-level "mcpServers" object`);
  }

  const expectedServers = ["postgres", "github", "fetch", "puppeteer"];
  const missing = expectedServers.filter((s) => !parsed.mcpServers[s]);
  if (missing.length > 0) {
    throw new Error(`.mcp.json missing expected server declarations: ${missing.join(", ")}`);
  }

  return { declaredServers: Object.keys(parsed.mcpServers) };
});

registerTest(
  1,
  "T1.5_claude_skills_exist",
  "Claude Code Skills Suite Installed (.claude/skills/)",
  () => {
    const skillsDir = path.join(REPO_ROOT, ".claude/skills");
    if (!fs.existsSync(skillsDir)) {
      throw new Error(`Skills directory not found at .claude/skills`);
    }

    const expectedSkills = [
      "monorepo-quality",
      "pricing-engine",
      "drizzle-schema",
      "mobile-audit",
      "mcp-builder",
      "sprint-task",
    ];

    const missing = [];
    for (const skill of expectedSkills) {
      const skillFile = path.join(skillsDir, skill, "SKILL.md");
      if (!fs.existsSync(skillFile)) {
        missing.push(`${skill}/SKILL.md`);
      }
    }

    if (missing.length > 0) {
      throw new Error(`Missing expected skill files: ${missing.join(", ")}`);
    }

    return { installedSkills: expectedSkills };
  },
);

registerTest(
  1,
  "T1.6_workspace_git_hygiene",
  "Workspace .gitignore Ignores .agents/ Directory",
  () => {
    const gitignorePath = path.join(REPO_ROOT, ".gitignore");
    if (!fs.existsSync(gitignorePath)) {
      throw new Error(`.gitignore not found at repository root`);
    }
    const content = fs.readFileSync(gitignorePath, "utf8");
    const lines = content.split(/\r?\n/).map((l) => l.trim());
    const hasAgents = lines.some(
      (l) => l === ".agents" || l === ".agents/" || l === "/.agents" || l === "/.agents/",
    );
    if (!hasAgents) {
      throw new Error(`.gitignore does not include rule ignoring .agents/ directory`);
    }
    return { gitignorePath, matched: true };
  },
);

registerTest(
  1,
  "T1.7_mcp_commands_exist_on_path",
  "Referenced MCP Commands Resolve on System PATH",
  () => {
    const configPath = path.join(REPO_ROOT, ".mcp.json");
    if (!fs.existsSync(configPath)) {
      throw new Error(`.mcp.json not found; cannot verify command executables`);
    }
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const commands = new Set();
    for (const [_name, def] of Object.entries(config.mcpServers || {})) {
      if (def.command) {
        commands.add(def.command);
      }
    }

    if (commands.size === 0) {
      throw new Error(`No commands found in .mcp.json to verify`);
    }

    const unresolved = [];
    const resolved = {};
    for (const cmd of commands) {
      const res = runCmd(`which ${cmd}`);
      if (!res.success || !res.stdout) {
        unresolved.push(cmd);
      } else {
        resolved[cmd] = res.stdout;
      }
    }

    if (unresolved.length > 0) {
      throw new Error(`MCP commands not found on system PATH: ${unresolved.join(", ")}`);
    }

    return { resolved };
  },
);

registerTest(
  1,
  "T1.8_git_remote_configured",
  "Git Remote origin Configured to Lambano Connect",
  () => {
    const res = runCmd("git remote get-url origin");
    if (!res.success) {
      throw new Error(`Failed to read git remote origin: ${res.stderr}`);
    }
    const remoteUrl = res.stdout;
    if (!remoteUrl.includes("lambano-connect/lambano-connect")) {
      throw new Error(
        `Git remote origin (${remoteUrl}) does not match expected repo lambano-connect/lambano-connect`,
      );
    }
    return { remoteUrl };
  },
);

// ============================================================================
// TIER 2: Boundary, Schema Parsing & Executable Checks
// ============================================================================

registerTest(2, "T2.1_mcp_config_json_schema", "Strict Schema Validation of .mcp.json", () => {
  const configPath = path.join(REPO_ROOT, ".mcp.json");
  if (!fs.existsSync(configPath)) {
    throw new Error(`.mcp.json not found`);
  }
  const content = fs.readFileSync(configPath, "utf8");

  // Verify valid JSON
  let json;
  try {
    json = JSON.parse(content);
  } catch (err) {
    throw new Error(`Invalid JSON syntax in .mcp.json: ${err.message}`);
  }

  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    throw new Error(`.mcp.json root must be a JSON object`);
  }

  if (!json.mcpServers || typeof json.mcpServers !== "object" || Array.isArray(json.mcpServers)) {
    throw new Error(`.mcp.json must contain an "mcpServers" object`);
  }

  for (const [serverName, serverDef] of Object.entries(json.mcpServers)) {
    if (typeof serverDef !== "object" || serverDef === null) {
      throw new Error(`Server "${serverName}" definition must be an object`);
    }
    if (typeof serverDef.command !== "string" || serverDef.command.trim() === "") {
      throw new Error(`Server "${serverName}" must have a non-empty string "command" property`);
    }
    if (!Array.isArray(serverDef.args)) {
      throw new Error(`Server "${serverName}" must have an "args" array`);
    }
    for (const [idx, arg] of serverDef.args.entries()) {
      if (typeof arg !== "string") {
        throw new Error(`Server "${serverName}" args[${idx}] must be a string, got ${typeof arg}`);
      }
    }
    if (serverDef.type !== undefined && serverDef.type !== "stdio") {
      throw new Error(
        `Server "${serverName}" specifies unsupported type "${serverDef.type}" (expected "stdio")`,
      );
    }
    if (serverDef.env !== undefined) {
      if (
        typeof serverDef.env !== "object" ||
        serverDef.env === null ||
        Array.isArray(serverDef.env)
      ) {
        throw new Error(`Server "${serverName}" env must be an object of key-value pairs`);
      }
    }
  }

  return { serverCount: Object.keys(json.mcpServers).length, valid: true };
});

registerTest(
  2,
  "T2.2_skills_yaml_frontmatter_syntax",
  "Strict YAML Frontmatter Syntax in All Skills",
  () => {
    const skillsDir = path.join(REPO_ROOT, ".claude/skills");
    if (!fs.existsSync(skillsDir)) {
      throw new Error(`Skills directory .claude/skills does not exist`);
    }

    const skillDirs = fs
      .readdirSync(skillsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory());
    if (skillDirs.length === 0) {
      throw new Error(`No skill directories found in .claude/skills`);
    }

    const results = [];
    for (const dir of skillDirs) {
      const skillPath = path.join(skillsDir, dir.name, "SKILL.md");
      if (!fs.existsSync(skillPath)) {
        throw new Error(`SKILL.md missing in ${dir.name}`);
      }
      const content = fs.readFileSync(skillPath, "utf8");
      const { data, error } = parseFrontmatter(content);
      if (error) {
        throw new Error(`Frontmatter syntax error in ${dir.name}/SKILL.md: ${error}`);
      }

      if (!data.name || typeof data.name !== "string" || data.name.trim() === "") {
        throw new Error(`Skill ${dir.name}/SKILL.md is missing valid "name" in frontmatter`);
      }
      if (
        !data.description ||
        typeof data.description !== "string" ||
        data.description.trim().length < 15
      ) {
        throw new Error(
          `Skill ${dir.name}/SKILL.md description is missing or too short (< 15 characters)`,
        );
      }

      results.push({ name: data.name, dir: dir.name, descLen: data.description.length });
    }

    return { verifiedSkills: results };
  },
);

registerTest(
  2,
  "T2.3_skills_content_substance",
  "Skills Content Depth and Structural Markdown Quality",
  () => {
    const skillsDir = path.join(REPO_ROOT, ".claude/skills");
    if (!fs.existsSync(skillsDir)) {
      throw new Error(`Skills directory .claude/skills does not exist`);
    }

    const skillDirs = fs
      .readdirSync(skillsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory());
    for (const dir of skillDirs) {
      const skillPath = path.join(skillsDir, dir.name, "SKILL.md");
      const content = fs.readFileSync(skillPath, "utf8");
      const { body } = parseFrontmatter(content);

      if (!body || body.trim().length < 150) {
        throw new Error(`Skill ${dir.name}/SKILL.md body content is too sparse (< 150 characters)`);
      }

      if (!body.includes("## ")) {
        throw new Error(
          `Skill ${dir.name}/SKILL.md lacks structured markdown section headings (## )`,
        );
      }
    }

    return { verifiedCount: skillDirs.length };
  },
);

registerTest(
  2,
  "T2.4_mcp_executables_operational",
  "Operational Permissions Check on MCP Executables",
  () => {
    const configPath = path.join(REPO_ROOT, ".mcp.json");
    if (!fs.existsSync(configPath)) {
      throw new Error(`.mcp.json not found`);
    }
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

    for (const [_name, def] of Object.entries(config.mcpServers || {})) {
      const cmd = def.command;
      const whichRes = runCmd(`which ${cmd}`);
      if (!whichRes.success) {
        throw new Error(`Command "${cmd}" for server "${name}" could not be located via which`);
      }
      const binPath = whichRes.stdout;
      try {
        fs.accessSync(binPath, fs.constants.X_OK);
      } catch {
        throw new Error(
          `Binary "${binPath}" for command "${cmd}" lacks execution permission (X_OK)`,
        );
      }
    }

    return { operational: true };
  },
);

registerTest(
  2,
  "T2.5_report_substance_and_domain_depth",
  "Technical Review Report Domain Depth & Structure",
  () => {
    const reportPath = path.join(REPO_ROOT, "docs/WORKSPACE_REVIEW_AND_AI_SETUP.md");
    if (!fs.existsSync(reportPath)) {
      throw new Error(`Report docs/WORKSPACE_REVIEW_AND_AI_SETUP.md does not exist`);
    }
    const content = fs.readFileSync(reportPath, "utf8");
    const words = content.trim().split(/\s+/).length;
    if (words < 500) {
      throw new Error(`Report word count is ${words} words; minimum required is 500 words`);
    }

    const domainTerms = [
      { term: "FCFA monetary rate", regex: /655[,.]?957|FCFA/i },
      { term: "Zod schemas", regex: /zod/i },
      { term: "Drizzle ORM (19 tables)", regex: /drizzle/i },
      { term: "Better-Auth", regex: /better-auth/i },
      { term: "Expo SDK", regex: /expo/i },
      { term: "GDPR / Privacy / Zero PII", regex: /gdpr|pii/i },
    ];

    const missing = domainTerms.filter((d) => !d.regex.test(content));
    if (missing.length > 0) {
      throw new Error(
        `Report lacks required Lambano Connect domain coverage: ${missing.map((m) => m.term).join(", ")}`,
      );
    }

    return { wordCount: words, domainTermsMatched: domainTerms.length - missing.length };
  },
);

registerTest(
  2,
  "T2.6_security_no_hardcoded_secrets",
  "Zero Hardcoded Secrets in Configs & Skills",
  () => {
    const secretPatterns = [
      { name: "GitHub Token", regex: /(ghp_[a-zA-Z0-9]{36}|github_pat_[a-zA-Z0-9_]{50,})/ },
      { name: "Private Key", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
      { name: "Anthropic API Key", regex: /sk-ant-[a-zA-Z0-9-]{30,}/ },
      { name: "Generic Live API Key", regex: /sk_live_[a-zA-Z0-9]{20,}/ },
    ];

    const filesToScan = [];
    const mcpPath = path.join(REPO_ROOT, ".mcp.json");
    if (fs.existsSync(mcpPath)) filesToScan.push(mcpPath);

    const skillsDir = path.join(REPO_ROOT, ".claude/skills");
    if (fs.existsSync(skillsDir)) {
      const scanDir = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) scanDir(full);
          else if (entry.name.endsWith(".md")) filesToScan.push(full);
        }
      };
      scanDir(skillsDir);
    }

    const violations = [];
    for (const file of filesToScan) {
      const content = fs.readFileSync(file, "utf8");
      for (const pattern of secretPatterns) {
        if (pattern.regex.test(content)) {
          violations.push(`${file} contains matching ${pattern.name}`);
        }
      }
    }

    if (violations.length > 0) {
      throw new Error(`Potential secret exposure detected:\n${violations.join("\n")}`);
    }

    return { scannedFiles: filesToScan.length, clean: true };
  },
);

registerTest(
  2,
  "T2.7_skills_no_duplicates_or_orphans",
  "Unique Skill Names and Clean Directory Structure",
  () => {
    const skillsDir = path.join(REPO_ROOT, ".claude/skills");
    if (!fs.existsSync(skillsDir)) {
      throw new Error(`.claude/skills directory does not exist`);
    }

    const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
    const names = new Set();

    for (const entry of entries) {
      if (!entry.isDirectory()) {
        throw new Error(`Unexpected non-directory file in .claude/skills: ${entry.name}`);
      }
      const skillPath = path.join(skillsDir, entry.name, "SKILL.md");
      if (!fs.existsSync(skillPath)) {
        throw new Error(`Orphan skill folder without SKILL.md: ${entry.name}`);
      }
      const content = fs.readFileSync(skillPath, "utf8");
      const { data } = parseFrontmatter(content);
      if (names.has(data.name)) {
        throw new Error(`Duplicate skill name detected: "${data.name}"`);
      }
      names.add(data.name);
    }

    return { uniqueSkills: Array.from(names) };
  },
);

// ============================================================================
// TIER 3: Cross-Feature Integration Checks
// ============================================================================

registerTest(
  3,
  "T3.1_mcp_to_report_alignment",
  "MCP Config Servers Fully Aligned with Report Rationale",
  () => {
    const configPath = path.join(REPO_ROOT, ".mcp.json");
    const reportPath = path.join(REPO_ROOT, "docs/WORKSPACE_REVIEW_AND_AI_SETUP.md");
    if (!fs.existsSync(configPath) || !fs.existsSync(reportPath)) {
      throw new Error(`Either .mcp.json or docs/WORKSPACE_REVIEW_AND_AI_SETUP.md does not exist`);
    }

    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const report = fs.readFileSync(reportPath, "utf8");
    const declaredServers = Object.keys(config.mcpServers || {});

    const missingInReport = [];
    for (const server of declaredServers) {
      const re = new RegExp(`\\b${server}\\b`, "i");
      if (!re.test(report)) {
        missingInReport.push(server);
      }
    }

    if (missingInReport.length > 0) {
      throw new Error(
        `The following servers in .mcp.json are not documented in the review report: ${missingInReport.join(", ")}`,
      );
    }

    return { verifiedServers: declaredServers };
  },
);

registerTest(
  3,
  "T3.2_skills_to_report_alignment",
  "Skills Suite Fully Aligned with Report Rationale",
  () => {
    const skillsDir = path.join(REPO_ROOT, ".claude/skills");
    const reportPath = path.join(REPO_ROOT, "docs/WORKSPACE_REVIEW_AND_AI_SETUP.md");
    if (!fs.existsSync(skillsDir) || !fs.existsSync(reportPath)) {
      throw new Error(
        `Either .claude/skills or docs/WORKSPACE_REVIEW_AND_AI_SETUP.md does not exist`,
      );
    }

    const report = fs.readFileSync(reportPath, "utf8");
    const skillDirs = fs
      .readdirSync(skillsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);

    const missingInReport = [];
    for (const skill of skillDirs) {
      const re = new RegExp(`\\b${skill}\\b`, "i");
      if (!re.test(report)) {
        missingInReport.push(skill);
      }
    }

    if (missingInReport.length > 0) {
      throw new Error(
        `The following skills in .claude/skills/ are not documented in the review report: ${missingInReport.join(", ")}`,
      );
    }

    return { verifiedSkills: skillDirs };
  },
);

registerTest(
  3,
  "T3.3_skill_instructions_cross_package_references",
  "Skills Contain Accurate Cross-Package Directives",
  () => {
    const skillsDir = path.join(REPO_ROOT, ".claude/skills");
    if (!fs.existsSync(skillsDir)) {
      throw new Error(`Skills directory not found`);
    }

    const expectations = [
      {
        skill: "drizzle-schema",
        terms: [/drizzle/i, /schema/i, /migration/i],
        description: "Drizzle ORM schema patterns",
      },
      {
        skill: "pricing-engine",
        terms: [/FCFA|655[,.]?957|currency/i, /quote|pricing|order/i],
        description: "Pricing & currency conversion directives",
      },
      {
        skill: "mobile-audit",
        terms: [/expo|nativewind|mobile/i],
        description: "Expo / mobile app auditing directives",
      },
      {
        skill: "mcp-builder",
        terms: [/mcp/i, /tool/i],
        description: "MCP tool authoring standards",
      },
      {
        skill: "monorepo-quality",
        terms: [/biome|turbo|pnpm/i],
        description: "Monorepo quality and build tools",
      },
    ];

    for (const exp of expectations) {
      const skillPath = path.join(skillsDir, exp.skill, "SKILL.md");
      if (!fs.existsSync(skillPath)) {
        throw new Error(`Skill ${exp.skill} missing`);
      }
      const content = fs.readFileSync(skillPath, "utf8");
      for (const term of exp.terms) {
        if (!term.test(content)) {
          throw new Error(`Skill ${exp.skill} missing required domain reference matching ${term}`);
        }
      }
    }

    return { verifiedDirectives: expectations.map((e) => e.skill) };
  },
);

registerTest(
  3,
  "T3.4_biome_quality_gate_clean",
  "Biome Linter Check Green on Project Codebase",
  () => {
    // Biome must run without errors once .agents/ is ignored
    const res = runCmd("pnpm exec biome check");
    if (!res.success) {
      throw new Error(`Biome quality gate check failed:\n${res.stdout || res.stderr}`);
    }
    return { biomeOutput: "Clean (0 errors)" };
  },
);

// ============================================================================
// TIER 4: Real-World Operational & Remote Verification
// ============================================================================

registerTest(4, "T4.1_git_current_branch_is_main", 'Git Working Branch is "main"', () => {
  const res = runCmd("git rev-parse --abbrev-ref HEAD");
  if (!res.success) {
    throw new Error(`Failed to determine current git branch: ${res.stderr}`);
  }
  const branch = res.stdout;
  if (branch !== "main") {
    throw new Error(`Current branch is "${branch}", expected "main"`);
  }
  return { branch };
});

registerTest(
  4,
  "T4.2_git_working_tree_clean_for_deliverables",
  "Deliverables Are Staged or Committed (Clean Working Tree)",
  () => {
    const res = runCmd("git status --porcelain");
    if (!res.success) {
      throw new Error(`git status failed: ${res.stderr}`);
    }

    const lines = res.stdout.split("\n").filter(Boolean);
    const deliverablePrefixes = [
      "docs/WORKSPACE_REVIEW_AND_AI_SETUP.md",
      ".mcp.json",
      ".claude/",
      ".gitignore",
    ];

    const dirtyDeliverables = [];
    for (const line of lines) {
      const status = line.slice(0, 2);
      const file = line.slice(3).trim();
      for (const prefix of deliverablePrefixes) {
        if (file.startsWith(prefix) || file === prefix) {
          dirtyDeliverables.push({ status, file });
        }
      }
    }

    if (dirtyDeliverables.length > 0) {
      throw new Error(
        `Deliverable files have uncommitted changes:\n` +
          dirtyDeliverables.map((d) => `  [${d.status}] ${d.file}`).join("\n") +
          `\nPlease commit all deliverable files to main.`,
      );
    }

    return { clean: true };
  },
);

registerTest(
  4,
  "T4.3_git_commits_contain_deliverables",
  "Git Commits on main Contain All Required Deliverables",
  () => {
    const requiredFiles = [
      "docs/WORKSPACE_REVIEW_AND_AI_SETUP.md",
      ".mcp.json",
      ".claude/skills/monorepo-quality/SKILL.md",
      ".gitignore",
    ];

    const missingFromGit = [];
    for (const file of requiredFiles) {
      const res = runCmd(`git ls-tree -r HEAD --name-only ${file}`);
      if (!res.success || !res.stdout.includes(file)) {
        missingFromGit.push(file);
      }
    }

    if (missingFromGit.length > 0) {
      throw new Error(
        `Required deliverable files are not committed in git HEAD:\n  - ${missingFromGit.join("\n  - ")}`,
      );
    }

    return { verifiedInGit: requiredFiles };
  },
);

registerTest(
  4,
  "T4.4_git_remote_synchronized",
  "Branch main is Pushed and Synchronized with origin/main",
  () => {
    // Check local vs remote HEAD
    const localHeadRes = runCmd("git rev-parse HEAD");
    const remoteHeadRes = runCmd("git rev-parse origin/main");

    if (!localHeadRes.success || !remoteHeadRes.success) {
      throw new Error(
        `Failed to resolve commit SHAs: local=${localHeadRes.stderr}, remote=${remoteHeadRes.stderr}`,
      );
    }

    const localSha = localHeadRes.stdout;
    const remoteSha = remoteHeadRes.stdout;

    if (localSha !== remoteSha) {
      // Check if local is ahead
      const aheadRes = runCmd("git rev-list --count origin/main..HEAD");
      const aheadCount = aheadRes.success ? aheadRes.stdout : "?";
      throw new Error(
        `Local main is not in sync with origin/main.\n` +
          `Local SHA:  ${localSha} (${aheadCount} commit(s) ahead)\n` +
          `Remote SHA: ${remoteSha}\n` +
          `Run "git push origin main" to synchronize.`,
      );
    }

    return { synchronizedSha: localSha };
  },
);

// ============================================================================
// Test Execution Engine
// ============================================================================

async function run() {
  const startTime = Date.now();
  const filteredTests = selectedTier ? tests.filter((t) => t.tier === selectedTier) : tests;

  if (!outputJson) {
    console.log(
      colors.bold("\n======================================================================"),
    );
    console.log(
      colors.bold("  Lambano Connect — Claude Code & MCP Workspace Setup E2E Test Suite"),
    );
    console.log(
      colors.bold("======================================================================\n"),
    );
    console.log(`${colors.cyan("Target Repository:")} ${REPO_ROOT}`);
    console.log(`${colors.cyan("Execution Time:")}    ${new Date().toISOString()}`);
    console.log(
      `${colors.cyan("Selected Scope:")}    ${selectedTier ? `Tier ${selectedTier} only` : "All 4 Tiers"}\n`,
    );
  }

  const results = [];
  let currentTier = null;

  for (const test of filteredTests) {
    if (!outputJson && test.tier !== currentTier) {
      currentTier = test.tier;
      const tierHeaders = {
        1: "TIER 1: Feature Coverage (Happy Path Deliverables)",
        2: "TIER 2: Boundary, Schema Parsing & Executable Checks",
        3: "TIER 3: Cross-Feature Integration Checks",
        4: "TIER 4: Real-World Operational & Remote Verification",
      };
      console.log(
        `\n${colors.bold(colors.cyan(`--- ${tierHeaders[currentTier] || `Tier ${currentTier}`} ---`))}`,
      );
    }

    const testStart = Date.now();
    let passed = false;
    let errorMsg = null;
    let details = null;

    try {
      details = test.fn();
      passed = true;
    } catch (err) {
      passed = false;
      errorMsg = err.message;
    }

    const durationMs = Date.now() - testStart;
    results.push({
      tier: test.tier,
      id: test.id,
      title: test.title,
      passed,
      durationMs,
      error: errorMsg,
      details,
    });

    if (!outputJson) {
      if (passed) {
        console.log(
          `  ${colors.green("✔ [PASS]")} ${colors.bold(test.id)}: ${test.title} ${colors.dim(`(${durationMs}ms)`)}`,
        );
      } else {
        console.log(
          `  ${colors.red("✖ [FAIL]")} ${colors.bold(test.id)}: ${test.title} ${colors.dim(`(${durationMs}ms)`)}`,
        );
        const indentedError = errorMsg
          .split("\n")
          .map((line) => `      ${colors.yellow(line)}`)
          .join("\n");
        console.log(indentedError);
      }
    }
  }

  const totalDuration = Date.now() - startTime;
  const totalCount = results.length;
  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = totalCount - passedCount;

  // Tier breakdown calculation
  const tierStats = {};
  for (let t = 1; t <= 4; t++) {
    const tierTests = results.filter((r) => r.tier === t);
    if (tierTests.length > 0) {
      tierStats[t] = {
        total: tierTests.length,
        passed: tierTests.filter((r) => r.passed).length,
        failed: tierTests.filter((r) => !r.passed).length,
      };
    }
  }

  if (outputJson) {
    const summary = {
      timestamp: new Date().toISOString(),
      durationMs: totalDuration,
      allPassed: failedCount === 0,
      totalCount,
      passedCount,
      failedCount,
      tierStats,
      results,
    };
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(
      colors.bold("\n----------------------------------------------------------------------"),
    );
    console.log(colors.bold("SUMMARY BREAKDOWN BY TIER:"));
    for (const [tier, stat] of Object.entries(tierStats)) {
      const tierPass = stat.passed === stat.total;
      const tierBadge = tierPass
        ? colors.green(`ALL ${stat.passed}/${stat.total} PASSED`)
        : colors.red(`${stat.passed}/${stat.total} PASSED (${stat.failed} FAILED)`);
      console.log(`  Tier ${tier}: ${tierBadge}`);
    }
    console.log(
      colors.bold("----------------------------------------------------------------------"),
    );
    console.log(
      `OVERALL: ${totalCount} tests executed in ${totalDuration}ms. ` +
        `${colors.green(`${passedCount} passed`)}, ` +
        `${failedCount > 0 ? colors.red(`${failedCount} failed`) : "0 failed"}.`,
    );

    if (failedCount === 0) {
      console.log(`\n${colors.bgGreen(" VERDICT: ALL E2E CRITERIA SATISFIED ")}\n`);
    } else {
      console.log(
        `\n${colors.bgRed(" VERDICT: REQUIREMENTS NOT MET ")} (${failedCount} test(s) failing)\n`,
      );
    }
  }

  process.exit(failedCount === 0 ? 0 : 1);
}

run().catch((err) => {
  console.error("Unexpected runner crash:", err);
  process.exit(2);
});
