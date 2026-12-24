import type { B2BQuery, B2BRunResult, B2CQuery, B2CRunResult, RunResult } from "../types.js";
import {
  deterministicB2BScores,
  deterministicB2CClusters,
  deterministicKeywordPhrases,
  deterministicOutreachAngles,
  deterministicQueryPlan,
} from "./deterministic.js";
import { asRecord, asStringArray, extractJsonObject } from "./parse.js";
import { buildB2BScorePrompt, buildB2CClusterPrompt, buildQueryPlanPrompt } from "./prompts.js";
import { DETERMINISTIC_LABEL, type IntelligenceMeta, type LlmAdapter, type LlmStatus, type QueryPlan } from "./types.js";

export async function planResearchQueries(input: {
  mode: "b2b" | "b2c";
  prompt: string;
  geography?: string;
  titles?: string[];
  keywords?: string[];
  adapter?: LlmAdapter | null;
  status: LlmStatus;
}): Promise<{ plan: QueryPlan; intelligence: IntelligenceMeta }> {
  const fallback = deterministicQueryPlan(input);
  if (!input.adapter || input.status.mode !== "frontier") {
    return {
      plan: fallback,
      intelligence: metaFromStatus(input.status, { queryPlan: fallback }),
    };
  }

  try {
    const raw = await input.adapter.complete(
      buildQueryPlanPrompt({ mode: input.mode, prompt: input.prompt, geography: input.geography }),
    );
    const parsed = asRecord(extractJsonObject(raw));
    const plan: QueryPlan = {
      mode: input.mode,
      summary: typeof parsed.summary === "string" ? parsed.summary : fallback.summary,
      keywords: asStringArray(parsed.keywords).length ? asStringArray(parsed.keywords) : fallback.keywords,
      titles: asStringArray(parsed.titles).length ? asStringArray(parsed.titles) : fallback.titles,
      tapinallQueries: Array.isArray(parsed.tapinallQueries)
        ? parsed.tapinallQueries
            .map((row) => asRecord(row))
            .filter((row) => typeof row.toolId === "string")
            .map((row) => ({
              toolId: String(row.toolId),
              purpose: typeof row.purpose === "string" ? row.purpose : String(row.toolId),
              query: typeof row.query === "string" ? row.query : input.prompt,
            }))
        : fallback.tapinallQueries,
    };
    return { plan, intelligence: metaFromStatus(input.status, { queryPlan: plan }) };
  } catch (error) {
    return {
      plan: fallback,
      intelligence: metaFromStatus(input.status, {
        queryPlan: fallback,
        fallbackReason: error instanceof Error ? error.message : "LLM query planning failed.",
        forceDeterministic: true,
      }),
    };
  }
}

export async function applyB2BIntelligence(
  result: B2BRunResult,
  options: { adapter?: LlmAdapter | null; status: LlmStatus; prompt?: string },
): Promise<B2BRunResult> {
  const planned = await planResearchQueries({
    mode: "b2b",
    prompt: options.prompt ?? `${result.query.product}. ${result.query.icp}`,
    geography: result.query.geography,
    titles: result.query.titles,
    adapter: options.adapter,
    status: options.status,
  });

  let prospects = deterministicB2BScores(result.prospects, result.query.icp);
  let outreachAngles = deterministicOutreachAngles(prospects);
  let intelligence = planned.intelligence;

  if (options.adapter && options.status.mode === "frontier" && !planned.intelligence.fallbackReason) {
    try {
      const raw = await options.adapter.complete(
        buildB2BScorePrompt({
          icp: result.query.icp,
          product: result.query.product,
          prospects: prospects.map((prospect) => ({
            company: prospect.company,
            domain: prospect.domain,
            industry: prospect.industry,
            description: prospect.description,
            signals: prospect.signals,
          })),
        }),
      );
      const parsed = asRecord(extractJsonObject(raw));
      prospects = applyScores(prospects, parsed.scores);
      outreachAngles = applyAngles(prospects, parsed.outreachAngles) ?? outreachAngles;
      intelligence = metaFromStatus(options.status, {
        queryPlan: planned.plan,
        outreachAngles,
      });
    } catch (error) {
      intelligence = metaFromStatus(options.status, {
        queryPlan: planned.plan,
        outreachAngles,
        fallbackReason: error instanceof Error ? error.message : "LLM scoring failed.",
        forceDeterministic: true,
      });
    }
  } else {
    intelligence = {
      ...intelligence,
      outreachAngles,
    };
  }

  return { ...result, prospects, intelligence };
}

export async function applyB2CIntelligence(
  result: B2CRunResult,
  options: { adapter?: LlmAdapter | null; status: LlmStatus; prompt?: string },
): Promise<B2CRunResult> {
  const planned = await planResearchQueries({
    mode: "b2c",
    prompt: options.prompt ?? `${result.query.product}. ${result.query.audience}`,
    geography: result.query.geography,
    keywords: result.query.keywords,
    adapter: options.adapter,
    status: options.status,
  });

  let clusters = deterministicB2CClusters(result.threads);
  let keywordPhrases = deterministicKeywordPhrases({ query: result.query, clusters });
  let intelligence = planned.intelligence;

  if (options.adapter && options.status.mode === "frontier" && !planned.intelligence.fallbackReason) {
    try {
      const raw = await options.adapter.complete(
        buildB2CClusterPrompt({
          product: result.query.product,
          audience: result.query.audience,
          threads: result.threads.map((thread) => ({
            source: thread.source,
            title: thread.title,
            excerpt: thread.excerpt,
            authorHandle: thread.authorHandle,
          })),
        }),
      );
      const parsed = asRecord(extractJsonObject(raw));
      clusters = applyClusters(parsed.clusters) ?? clusters;
      const phrases = asStringArray(parsed.keywordPhrases);
      keywordPhrases = phrases.length ? phrases.slice(0, 8) : deterministicKeywordPhrases({ query: result.query, clusters });
      intelligence = metaFromStatus(options.status, {
        queryPlan: planned.plan,
        keywordPhrases,
      });
    } catch (error) {
      intelligence = metaFromStatus(options.status, {
        queryPlan: planned.plan,
        keywordPhrases,
        fallbackReason: error instanceof Error ? error.message : "LLM clustering failed.",
        forceDeterministic: true,
      });
    }
  } else {
    intelligence = { ...intelligence, keywordPhrases };
  }

  return { ...result, clusters, intelligence };
}

export async function applyRunIntelligence(
  result: RunResult,
  options: { adapter?: LlmAdapter | null; status: LlmStatus; prompt?: string },
): Promise<RunResult> {
  return result.mode === "b2b"
    ? applyB2BIntelligence(result, options)
    : applyB2CIntelligence(result, options);
}

export function deterministicStatus(): LlmStatus {
  return {
    mode: "deterministic",
    configured: false,
    label: DETERMINISTIC_LABEL,
  };
}

function metaFromStatus(
  status: LlmStatus,
  extra: Partial<IntelligenceMeta> & { forceDeterministic?: boolean },
): IntelligenceMeta {
  const deterministic = extra.forceDeterministic || status.mode !== "frontier";
  return {
    mode: deterministic ? "deterministic" : "frontier",
    label: deterministic ? DETERMINISTIC_LABEL : status.label,
    provider: deterministic ? undefined : status.provider,
    model: deterministic ? undefined : status.model,
    queryPlan: extra.queryPlan,
    outreachAngles: extra.outreachAngles,
    keywordPhrases: extra.keywordPhrases,
    fallbackReason: extra.fallbackReason,
  };
}

function applyScores(prospects: B2BRunResult["prospects"], scores: unknown) {
  if (!Array.isArray(scores)) return prospects;
  const byDomain = new Map<string, number>();
  for (const row of scores) {
    const item = asRecord(row);
    if (typeof item.domain === "string" && typeof item.icpFit === "number") {
      byDomain.set(item.domain, Math.max(1, Math.min(99, Math.round(item.icpFit))));
    }
  }
  return prospects.map((prospect) => ({
    ...prospect,
    icpFit: byDomain.get(prospect.domain) ?? prospect.icpFit,
  }));
}

function applyAngles(prospects: B2BRunResult["prospects"], angles: unknown) {
  if (!Array.isArray(angles)) return null;
  const parsed = angles
    .map((row) => asRecord(row))
    .filter((row) => typeof row.domain === "string" && typeof row.angle === "string")
    .map((row) => ({
      domain: String(row.domain),
      company: typeof row.company === "string" ? row.company : String(row.domain),
      angle: String(row.angle),
      rankmyseoHook: typeof row.rankmyseoHook === "string" ? row.rankmyseoHook : "agent_readiness",
    }));
  return parsed.length ? parsed : deterministicOutreachAngles(prospects);
}

function applyClusters(clusters: unknown) {
  if (!Array.isArray(clusters)) return null;
  const parsed = clusters
    .map((row, index) => {
      const item = asRecord(row);
      if (typeof item.label !== "string") return null;
      return {
        id: `llm-cluster-${index + 1}`,
        label: item.label,
        phrases: asStringArray(item.phrases),
        mentionCount: typeof item.mentionCount === "number" ? item.mentionCount : 1,
        sources: asStringArray(item.sources),
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);
  return parsed.length ? parsed : null;
}

export type { B2BQuery, B2CQuery };
