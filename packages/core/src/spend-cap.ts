import { formatUsd, roundUsd } from "./money.js";
import { DEFAULT_MAX_COST_USD, type CostEstimate, type SpendCapDecision } from "./types.js";

export class SpendCapError extends Error {
  readonly decision: SpendCapDecision;

  constructor(decision: SpendCapDecision) {
    super(decision.reason ?? "Estimated cost exceeds the per-run spend cap.");
    this.name = "SpendCapError";
    this.decision = decision;
  }
}

export function evaluateSpendCap(
  estimate: CostEstimate,
  maxCostUsd: number = DEFAULT_MAX_COST_USD,
): SpendCapDecision {
  const cap = roundUsd(maxCostUsd);
  if (!Number.isFinite(cap) || cap < 0) {
    return {
      allowed: false,
      maxCostUsd: cap,
      estimatedColdUsd: estimate.coldUsd,
      estimatedCachedUsd: estimate.cachedUsd,
      reason: "Spend cap must be a non-negative USD amount.",
    };
  }

  if (estimate.coldUsd > cap) {
    return {
      allowed: false,
      maxCostUsd: cap,
      estimatedColdUsd: estimate.coldUsd,
      estimatedCachedUsd: estimate.cachedUsd,
      reason: `Estimated cold cost ${formatUsd(estimate.coldUsd)} exceeds the per-run spend cap of ${formatUsd(cap)}. Raise --max-cost or reduce the run size. Cached estimate is ${formatUsd(estimate.cachedUsd)}, but cache hits are not guaranteed.`,
    };
  }

  return {
    allowed: true,
    maxCostUsd: cap,
    estimatedColdUsd: estimate.coldUsd,
    estimatedCachedUsd: estimate.cachedUsd,
  };
}

export function assertSpendCap(
  estimate: CostEstimate,
  maxCostUsd: number = DEFAULT_MAX_COST_USD,
): SpendCapDecision {
  const decision = evaluateSpendCap(estimate, maxCostUsd);
  if (!decision.allowed) {
    throw new SpendCapError(decision);
  }
  return decision;
}

export function wouldExceedCap(spentUsd: number, nextCallUsd: number, maxCostUsd: number): boolean {
  return roundUsd(spentUsd + nextCallUsd) > roundUsd(maxCostUsd);
}
