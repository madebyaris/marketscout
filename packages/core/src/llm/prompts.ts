import type { B2BProspect, B2BQuery, B2CQuery, B2CThread, PainCluster } from "../types.js";

export function buildQueryPlanPrompt(input: {
  mode: "b2b" | "b2c";
  prompt: string;
  geography?: string;
}): { system: string; user: string } {
  return {
    system:
      "You plan MarketScout research. Return JSON only. Do not invent personal emails or phone numbers. Use only public business or community research. Never suggest automated outreach.",
    user: JSON.stringify({
      task: "query_planning",
      mode: input.mode,
      prompt: input.prompt,
      geography: input.geography ?? "",
      schema: {
        summary: "string",
        keywords: ["string"],
        titles: ["string"],
        tapinallQueries: [{ toolId: "string", purpose: "string", query: "string" }],
      },
    }),
  };
}

export function buildB2BScorePrompt(input: {
  icp: string;
  product: string;
  prospects: Array<Pick<B2BProspect, "company" | "domain" | "industry" | "description" | "signals">>;
}): { system: string; user: string } {
  return {
    system:
      "You score B2B ICP fit and write human-reviewed RankMySEO outreach angles. Return JSON only. Use public company facts. Do not draft spam or send instructions.",
    user: JSON.stringify({
      task: "b2b_icp_and_outreach",
      icp: input.icp,
      product: input.product,
      prospects: input.prospects,
      schema: {
        scores: [{ domain: "string", icpFit: 0, reason: "string" }],
        outreachAngles: [
          { domain: "string", company: "string", angle: "string", rankmyseoHook: "string" },
        ],
      },
    }),
  };
}

export function buildB2CClusterPrompt(input: {
  product: string;
  audience: string;
  threads: Array<Pick<B2CThread, "source" | "title" | "excerpt" | "authorHandle">>;
}): { system: string; user: string } {
  return {
    system:
      "You cluster B2C buyer-intent pain points from public threads. Return JSON only. Keep public handles and aggregated phrases. Never extract private emails or phone numbers.",
    user: JSON.stringify({
      task: "b2c_cluster_and_keywords",
      product: input.product,
      audience: input.audience,
      threads: input.threads,
      schema: {
        clusters: [{ label: "string", phrases: ["string"], mentionCount: 0, sources: ["string"] }],
        keywordPhrases: ["string"],
      },
    }),
  };
}

export function buildKeywordPrompt(input: {
  product: string;
  clusters: PainCluster[];
  query: B2CQuery | B2BQuery;
}): { system: string; user: string } {
  return {
    system:
      "Extract high-intent RankMySEO keyword, content, and AI-visibility phrases. Return JSON only. Phrases must be searchable buyer language, not personal data.",
    user: JSON.stringify({
      task: "rankmyseo_phrases",
      product: input.product,
      clusters: input.clusters.map((cluster) => cluster.label),
      schema: { keywordPhrases: ["string"] },
    }),
  };
}
