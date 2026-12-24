import { isBlockedTool } from "./compliance.js";
import { estimateB2B, estimateB2C } from "./estimator.js";
import type { B2BQuery, B2CQuery, CostEstimate } from "./types.js";

export interface PlannedCall {
  toolId: string;
  purpose: string;
  paid: boolean;
}

export interface PipelinePlan {
  mode: "b2b" | "b2c";
  estimate: CostEstimate;
  calls: PlannedCall[];
}

function paid(toolId: string, estimate: CostEstimate): boolean {
  return (estimate.lines.find((line) => line.toolId === toolId)?.coldUsd ?? 0) > 0;
}

export function planB2B(query: B2BQuery): PipelinePlan {
  const estimate = estimateB2B(query);
  const calls: PlannedCall[] = estimate.lines.map((line) => ({
    toolId: line.toolId,
    purpose: line.note ?? line.toolId,
    paid: paid(line.toolId, estimate),
  }));
  assertNoBlocked(calls);
  return { mode: "b2b", estimate, calls };
}

export function planB2C(query: B2CQuery): PipelinePlan {
  const estimate = estimateB2C(query);
  const calls: PlannedCall[] = estimate.lines.map((line) => ({
    toolId: line.toolId,
    purpose: line.note ?? line.toolId,
    paid: paid(line.toolId, estimate),
  }));
  assertNoBlocked(calls);
  return { mode: "b2c", estimate, calls };
}

function assertNoBlocked(calls: PlannedCall[]): void {
  for (const call of calls) {
    if (isBlockedTool(call.toolId)) {
      throw new Error(`Blocked tool in pipeline: ${call.toolId}`);
    }
  }
}
