import {
  demoB2BResult,
  demoB2CResult,
  estimateRun,
  evaluateSpendCap,
  exportRun,
  generateRankMySEOPlan,
  resolveB2BQuery,
  resolveB2CQuery,
  type B2BQuery,
  type B2CQuery,
  type CostEstimate,
  type ExportFormat,
  type RankMySEOPlan,
  type ResearchMode,
  type RunResult,
  type SpendCapDecision,
} from "@marketscout/core";

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";
export const API_BASE = import.meta.env.VITE_API_BASE ?? "";

export function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function localEstimate(
  mode: ResearchMode,
  b2b: B2BQuery,
  b2c: B2CQuery,
): { estimate: CostEstimate; cap: SpendCapDecision } {
  const estimate =
    mode === "b2b"
      ? estimateRun("b2b", b2b)
      : estimateRun("b2c", b2c);
  const cap = evaluateSpendCap(estimate, mode === "b2b" ? b2b.maxCostUsd : b2c.maxCostUsd);
  return { estimate, cap };
}

export async function runResearch(
  mode: ResearchMode,
  b2b: B2BQuery,
  b2c: B2CQuery,
): Promise<{ result: RunResult; rankmyseo: RankMySEOPlan }> {
  if (DEMO_MODE) {
    const result = mode === "b2b" ? demoB2BResult(b2b) : demoB2CResult(b2c);
    return { result, rankmyseo: generateRankMySEOPlan(result) };
  }

  const response = await fetch(`${API_BASE}/api/run/${mode}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(mode === "b2b" ? b2b : b2c),
  });
  const payload = (await response.json()) as {
    result?: RunResult;
    rankmyseo?: RankMySEOPlan;
    error?: string;
  };
  if (!response.ok || !payload.result || !payload.rankmyseo) {
    throw new Error(payload.error ?? `Bridge returned ${response.status}`);
  }
  return { result: payload.result, rankmyseo: payload.rankmyseo };
}

export function exportLocal(result: RunResult, format: ExportFormat): string {
  return exportRun(result, format);
}

export { resolveB2BQuery, resolveB2CQuery };
