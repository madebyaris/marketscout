#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import {
  COMPLIANCE_NOTICE,
  DEFAULT_MAX_COST_USD,
  estimateRun,
  evaluateSpendCap,
  exportRun,
  formatUsd,
  generateRankMySEOPlan,
  resolveB2BQuery,
  resolveB2CQuery,
  resolveLlmStatus,
  SpendCapError,
  type ExportFormat,
} from "@marketscout/core";
import { runB2B, runB2C } from "@marketscout/server/engine";

interface CliArgs {
  command: string;
  demo: boolean;
  maxCost: number;
  format: ExportFormat;
  out?: string;
  depth: "lean" | "deep";
  companyCount: number;
  queryCount: number;
  help: boolean;
  llmProvider?: string;
  llmModel?: string;
}

async function main(argv: string[]): Promise<number> {
  const args = parseArgs(argv);
  if (args.help || args.command === "help" || args.command === "") {
    printHelp();
    return 0;
  }

  try {
    const llmStatus = resolveLlmStatus({
      env: process.env,
      provider: args.llmProvider,
      model: args.llmModel,
      demoMode: args.demo,
    });
    console.error(llmStatus.label);

    if (args.command === "estimate") {
      return printEstimate(args);
    }
    if (args.command === "b2b") {
      const query = resolveB2BQuery({
        companyCount: args.companyCount,
        depth: args.depth,
        maxCostUsd: args.maxCost,
      });
      const estimate = estimateRun("b2b", query);
      const cap = evaluateSpendCap(estimate, args.maxCost);
      printCost(estimate.coldUsd, estimate.cachedUsd, args.maxCost, cap.allowed);
      if (!cap.allowed) {
        console.error(cap.reason);
        return 2;
      }
      const result = await runB2B(query, {
        demo: args.demo,
        llmProvider: args.llmProvider,
        llmModel: args.llmModel,
      });
      return emit(result, args);
    }
    if (args.command === "b2c") {
      const query = resolveB2CQuery({
        queryCount: args.queryCount,
        maxCostUsd: args.maxCost,
      });
      const estimate = estimateRun("b2c", query);
      const cap = evaluateSpendCap(estimate, args.maxCost);
      printCost(estimate.coldUsd, estimate.cachedUsd, args.maxCost, cap.allowed);
      if (!cap.allowed) {
        console.error(cap.reason);
        return 2;
      }
      const result = await runB2C(query, {
        demo: args.demo,
        llmProvider: args.llmProvider,
        llmModel: args.llmModel,
      });
      return emit(result, args);
    }
    console.error(`Unknown command: ${args.command}`);
    printHelp();
    return 1;
  } catch (error) {
    if (error instanceof SpendCapError) {
      console.error(error.message);
      return 2;
    }
    console.error(error instanceof Error ? error.message : error);
    return 1;
  }
}

function printEstimate(args: CliArgs): number {
  const b2b = estimateRun("b2b", { companyCount: args.companyCount, depth: args.depth });
  const b2c = estimateRun("b2c", { queryCount: args.queryCount, includeBrandContext: true });
  console.log("MarketScout cost estimate (ESTIMATE, verified 24 Dec 2026 Tapinall prices)");
  console.log("");
  printBreakdown("B2B", b2b, args.maxCost);
  console.log("");
  printBreakdown("B2C", b2c, args.maxCost);
  console.log("");
  console.log(COMPLIANCE_NOTICE);
  return 0;
}

function printBreakdown(
  label: string,
  estimate: ReturnType<typeof estimateRun>,
  maxCost: number,
): void {
  const cap = evaluateSpendCap(estimate, maxCost);
  console.log(`${label} · ${estimate.depth ?? "standard"} · target ${estimate.targetCount}`);
  for (const line of estimate.lines) {
    console.log(
      `  ${line.toolId.padEnd(42)} ${String(line.calls).padStart(3)} × ${formatUsd(line.unitPriceUsd)} = ${formatUsd(line.coldUsd)}`,
    );
  }
  printCost(estimate.coldUsd, estimate.cachedUsd, maxCost, cap.allowed);
  if (!cap.allowed) console.log(`  REFUSED: ${cap.reason}`);
}

function printCost(cold: number, cached: number, maxCost: number, allowed: boolean): void {
  console.log(`Cold estimate:   ${formatUsd(cold)}`);
  console.log(`Cached (−75%):   ${formatUsd(cached)}`);
  console.log(`Spend cap:       ${formatUsd(maxCost)} · ${allowed ? "within cap" : "EXCEEDS CAP"}`);
}

function emit(result: Awaited<ReturnType<typeof runB2B>> | Awaited<ReturnType<typeof runB2C>>, args: CliArgs): number {
  const plan = generateRankMySEOPlan(result);
  const output = exportRun(result, args.format);
  if (args.out) {
    writeFileSync(args.out, output);
    console.error(`Wrote ${args.format.toUpperCase()} to ${args.out}`);
  } else if (args.format !== "md") {
    process.stdout.write(output);
  }

  if (args.format === "md" && !args.out) {
    process.stdout.write(output);
  } else {
    console.log("");
    console.log(plan.headline);
    console.log(plan.verifySiteNotice);
    for (const action of plan.actions) {
      console.log(`- ${action.title} [${action.tool} / ${action.plan}]`);
    }
    console.log("");
    console.log("RankMySEO MCP prompt:");
    console.log(plan.mcpPrompt);
    console.log("");
    console.log(COMPLIANCE_NOTICE);
  }
  return 0;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    command: "",
    demo: false,
    maxCost: DEFAULT_MAX_COST_USD,
    format: "md",
    depth: "lean",
    companyCount: 25,
    queryCount: 3,
    help: false,
  };

  const rest = [...argv];
  if (rest[0] && !rest[0].startsWith("-")) {
    args.command = rest.shift() ?? "";
  }

  while (rest.length > 0) {
    const token = rest.shift();
    if (!token) break;
    if (token === "--help" || token === "-h") args.help = true;
    else if (token === "--demo") args.demo = true;
    else if (token === "--max-cost") args.maxCost = Number(rest.shift() ?? DEFAULT_MAX_COST_USD);
    else if (token === "--format") {
      const format = rest.shift();
      if (format === "json" || format === "csv" || format === "md") args.format = format;
    } else if (token === "--out") args.out = rest.shift();
    else if (token === "--depth") args.depth = rest.shift() === "deep" ? "deep" : "lean";
    else if (token === "--count") args.companyCount = Number(rest.shift() ?? 25);
    else if (token === "--queries") args.queryCount = Number(rest.shift() ?? 3);
    else if (token === "--llm-provider") args.llmProvider = rest.shift();
    else if (token === "--llm-model") args.llmModel = rest.shift();
    else if (token === "b2b" || token === "b2c" || token === "estimate") args.command = token;
  }

  return args;
}

function printHelp(): void {
  console.log(`MarketScout — B2B & B2C customer discovery workbench

Usage:
  marketscout estimate [--max-cost 0.50] [--depth lean|deep] [--count 25]
  marketscout b2b [--demo] [--max-cost 0.50] [--format json|csv|md] [--out file]
  marketscout b2c [--demo] [--max-cost 0.50] [--format json|csv|md] [--out file]

Flags:
  --demo         Use labeled static fixtures. $0.00 Tapinall spend.
  --max-cost N   Per-run USD cap. Default 0.50. Refuses the run if the cold estimate exceeds N.
  --format       json | csv | md
  --out          Write export to a file
  --depth        B2B lean or deep
  --count        B2B company count
  --queries      B2C keyword queries per channel
  --llm-provider anthropic | openai | gemini | openai-compat
  --llm-model    Override LLM_MODEL for this run

Compliance:
  Indonesia UU PDP No. 27/2022 and GDPR/ePrivacy apply.
  ${COMPLIANCE_NOTICE}

Live runs invoke the local tapinall CLI (TAPINALL_TOKEN or tapinall login).
Demo mode never calls Tapinall or a frontier LLM.

Intelligence:
  Deterministic mode is the default when no BYOK LLM key is set.
  Configure ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY, or
  OPENAI_COMPAT_BASE_URL + OPENAI_COMPAT_API_KEY in the local environment.
  The CLI prints "Deterministic mode" or "Frontier LLM: <provider>/<model>".`);
}

const exitCode = await main(process.argv.slice(2));
process.exit(exitCode);
