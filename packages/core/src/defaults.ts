import { DEFAULT_B2B_QUERY } from "./fixtures/b2b.js";
import { DEFAULT_B2C_QUERY } from "./fixtures/b2c.js";
import { parseUsd } from "./money.js";
import { DEFAULT_MAX_COST_USD, type B2BQuery, type B2CQuery } from "./types.js";

export function resolveB2BQuery(input: Partial<B2BQuery> = {}): B2BQuery {
  return {
    ...DEFAULT_B2B_QUERY,
    ...input,
    titles: input.titles?.length ? input.titles : DEFAULT_B2B_QUERY.titles,
    companyCount: clamp(input.companyCount ?? DEFAULT_B2B_QUERY.companyCount, 1, 100),
    depth: input.depth ?? DEFAULT_B2B_QUERY.depth,
    maxCostUsd: parseUsd(input.maxCostUsd, DEFAULT_MAX_COST_USD),
  };
}

export function resolveB2CQuery(input: Partial<B2CQuery> = {}): B2CQuery {
  return {
    ...DEFAULT_B2C_QUERY,
    ...input,
    keywords: input.keywords?.length ? input.keywords : DEFAULT_B2C_QUERY.keywords,
    queryCount: clamp(input.queryCount ?? DEFAULT_B2C_QUERY.queryCount, 1, 10),
    includeBrandContext: input.includeBrandContext ?? DEFAULT_B2C_QUERY.includeBrandContext,
    maxCostUsd: parseUsd(input.maxCostUsd, DEFAULT_MAX_COST_USD),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.floor(value)));
}
