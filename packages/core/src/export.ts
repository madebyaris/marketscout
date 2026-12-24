import { COMPLIANCE_NOTICE } from "./compliance.js";
import { formatUsd } from "./money.js";
import { generateRankMySEOPlan } from "./rankmyseo.js";
import type { B2BRunResult, B2CRunResult, ExportFormat, RunResult } from "./types.js";

export function exportRun(result: RunResult, format: ExportFormat, verifiedSite?: string): string {
  if (format === "json") return exportJson(result, verifiedSite);
  if (format === "csv") return exportCsv(result);
  return exportMarkdown(result, verifiedSite);
}

export function exportJson(result: RunResult, verifiedSite?: string): string {
  return `${JSON.stringify(
    {
      ...result,
      rankmyseo: generateRankMySEOPlan(result, verifiedSite),
      compliance: COMPLIANCE_NOTICE,
    },
    null,
    2,
  )}\n`;
}

export function exportCsv(result: RunResult): string {
  return result.mode === "b2b" ? exportB2BCsv(result) : exportB2CCsv(result);
}

export function exportMarkdown(result: RunResult, verifiedSite?: string): string {
  const plan = generateRankMySEOPlan(result, verifiedSite);
  const header = [
    `# MarketScout ${result.mode.toUpperCase()} research brief`,
    "",
    result.demo
      ? `> ${result.fixtureLabel ?? "DEMO FIXTURE — $0.00 API spend — not live Tapinall data."}`
      : "> Live BYOK run. Review every row before any human outreach.",
    "",
    `- Generated: ${result.generatedAt}`,
    `- Estimated cold cost: ${formatUsd(result.estimate.coldUsd)}`,
    `- Estimated cached (−75%): ${formatUsd(result.estimate.cachedUsd)}`,
    `- Actual spend: ${formatUsd(result.actualSpendUsd)}`,
    `- Intelligence: ${result.intelligence?.label ?? "Deterministic mode"}`,
    "",
    `> ${COMPLIANCE_NOTICE}`,
    "",
  ];

  const body =
    result.mode === "b2b" ? markdownB2B(result) : markdownB2C(result);

  const next = [
    "## Next step in RankMySEO",
    "",
    plan.headline,
    "",
    plan.verifySiteNotice,
    "",
    ...plan.actions.map((action) => `- **${action.title}** (\`${action.tool}\`, ${action.plan}): ${action.detail}`),
    "",
    "### Ready-to-paste RankMySEO MCP prompt",
    "",
    "```",
    plan.mcpPrompt,
    "```",
    "",
    `${plan.onboarding.title}: ${plan.onboarding.href}`,
    ...plan.onboarding.steps.map((step, index) => `${index + 1}. ${step}`),
    "",
  ];

  return [...header, ...body, ...next].join("\n");
}

function exportB2BCsv(result: B2BRunResult): string {
  const rows = [
    [
      "company",
      "domain",
      "industry",
      "location",
      "icp_fit",
      "signals",
      "decision_maker",
      "title",
      "work_email",
      "email_status",
      "linkedin_url",
    ],
  ];
  for (const prospect of result.prospects) {
    const makers = prospect.decisionMakers.length > 0 ? prospect.decisionMakers : [undefined];
    for (const maker of makers) {
      rows.push([
        prospect.company,
        prospect.domain,
        prospect.industry,
        prospect.location,
        String(prospect.icpFit),
        prospect.signals.join("|"),
        maker?.name ?? "",
        maker?.title ?? "",
        maker?.workEmail ?? "",
        maker?.emailStatus ?? "",
        maker?.linkedinUrl ?? "",
      ]);
    }
  }
  return `${rows.map(csvLine).join("\n")}\n`;
}

function exportB2CCsv(result: B2CRunResult): string {
  const rows = [
    ["source", "title", "url", "public_handle", "intent_score", "pain_points", "excerpt"],
  ];
  for (const thread of result.threads) {
    rows.push([
      thread.source,
      thread.title,
      thread.url,
      thread.authorHandle,
      String(thread.intentScore),
      thread.painPoints.join("|"),
      thread.excerpt,
    ]);
  }
  return `${rows.map(csvLine).join("\n")}\n`;
}

function markdownB2B(result: B2BRunResult): string[] {
  const lines = ["## Prospects", ""];
  for (const prospect of result.prospects) {
    lines.push(`### ${prospect.company} (\`${prospect.domain}\`)`);
    lines.push("");
    lines.push(`- ICP fit: ${prospect.icpFit}`);
    lines.push(`- Industry: ${prospect.industry} · ${prospect.location}`);
    lines.push(`- Signals: ${prospect.signals.join(", ") || "none"}`);
    lines.push(`- Stack: ${prospect.techStack.join(", ") || "unknown"}`);
    for (const maker of prospect.decisionMakers) {
      lines.push(
        `- ${maker.name}, ${maker.title}${maker.workEmail ? ` · ${maker.workEmail}` : ""} (${maker.emailStatus ?? "n/a"})`,
      );
    }
    const angle = result.intelligence?.outreachAngles?.find((item) => item.domain === prospect.domain);
    if (angle) {
      lines.push(`- Outreach angle: ${angle.angle}`);
      lines.push(`- RankMySEO hook: ${angle.rankmyseoHook}`);
    }
    lines.push("");
  }
  return lines;
}

function markdownB2C(result: B2CRunResult): string[] {
  const lines = ["## Pain-point clusters", ""];
  if (result.intelligence?.keywordPhrases?.length) {
    lines.push("## RankMySEO keyword phrases", "");
    for (const phrase of result.intelligence.keywordPhrases) {
      lines.push(`- ${phrase}`);
    }
    lines.push("");
  }
  for (const cluster of result.clusters) {
    lines.push(`- **${cluster.label}** — ${cluster.mentionCount} mentions (${cluster.sources.join(", ")})`);
  }
  lines.push("", "## Buyer-intent threads", "");
  for (const thread of result.threads) {
    lines.push(`### ${thread.title}`);
    lines.push("");
    lines.push(`- Source: ${thread.source} · public handle: ${thread.authorHandle}`);
    lines.push(`- URL: ${thread.url}`);
    lines.push(`- Intent: ${thread.intentScore}`);
    lines.push(`- ${thread.excerpt}`);
    lines.push("");
  }
  return lines;
}

function csvLine(values: string[]): string {
  return values.map(csvEscape).join(",");
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}
