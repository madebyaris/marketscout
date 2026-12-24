import { clusterPainPoints, scoreIcpFit } from "../normalize.js";
import type { B2BProspect, B2BQuery, B2CQuery, B2CThread, PainCluster } from "../types.js";
import type { OutreachAngle, QueryPlan } from "./types.js";

export function deterministicQueryPlan(input: {
  mode: "b2b" | "b2c";
  prompt: string;
  geography?: string;
  titles?: string[];
  keywords?: string[];
}): QueryPlan {
  const tokens = tokenize(input.prompt);
  const keywords = unique([...(input.keywords ?? []), ...tokens]).slice(0, 8);
  const titles = input.titles?.length ? input.titles : ["Founder", "Head of Growth"];

  if (input.mode === "b2b") {
    return {
      mode: "b2b",
      summary: `Deterministic B2B plan for: ${input.prompt}`,
      keywords,
      titles,
      tapinallQueries: [
        {
          toolId: "companyenrich.companies.search.preview",
          purpose: "Free ICP preview",
          query: `${input.prompt} ${input.geography ?? ""}`.trim(),
        },
        {
          toolId: "tap.companies.enrich",
          purpose: "Enrich matching company domains",
          query: keywords[0] ?? input.prompt,
        },
        {
          toolId: "crawl4ai.people.search",
          purpose: "Find public decision-makers by title",
          query: titles[0] ?? "Founder",
        },
      ],
    };
  }

  return {
    mode: "b2c",
    summary: `Deterministic B2C plan for: ${input.prompt}`,
    keywords,
    titles: [],
    tapinallQueries: [
      { toolId: "tap.reddit.search.posts", purpose: "Buyer-intent Reddit threads", query: keywords[0] ?? input.prompt },
      { toolId: "tap.x.search.posts", purpose: "Buyer-intent X posts", query: keywords[0] ?? input.prompt },
      { toolId: "tap.tiktok.search.videos", purpose: "Buyer-intent TikTok videos", query: keywords[1] ?? keywords[0] ?? input.prompt },
      { toolId: "tap.youtube.search.videos", purpose: "Buyer-intent YouTube videos", query: keywords[0] ?? input.prompt },
    ],
  };
}

export function deterministicB2BScores(prospects: B2BProspect[], icp: string): B2BProspect[] {
  return prospects.map((prospect) => ({
    ...prospect,
    icpFit: scoreIcpFit(prospect, icp),
  }));
}

export function deterministicOutreachAngles(prospects: B2BProspect[]): OutreachAngle[] {
  return prospects.slice(0, 8).map((prospect) => {
    const hook = prospect.signals.includes("no llms.txt") || prospect.signals.includes("missing llms.txt")
      ? "agent_readiness: missing llms.txt or AI crawler files"
      : prospect.hiring.length > 0
        ? "hiring signal plus public site review"
        : "public site and agent-readiness review";
    return {
      domain: prospect.domain,
      company: prospect.company,
      angle: `${prospect.company} looks like a ${prospect.industry.toLowerCase()} fit. Review public pages and agent-readiness before any human outreach.`,
      rankmyseoHook: hook,
    };
  });
}

export function deterministicB2CClusters(threads: B2CThread[]): PainCluster[] {
  return clusterPainPoints(threads);
}

export function deterministicKeywordPhrases(input: {
  query: B2CQuery | B2BQuery;
  clusters?: PainCluster[];
}): string[] {
  const fromQuery = "keywords" in input.query ? input.query.keywords : tokenize(input.query.icp);
  const fromClusters = (input.clusters ?? []).map((cluster) => cluster.label);
  return unique([...fromClusters, ...fromQuery]).slice(0, 8);
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 3)
    .slice(0, 8);
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}
