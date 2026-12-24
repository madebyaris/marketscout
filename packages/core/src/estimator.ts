import { requireTool } from "./catalog.js";
import { roundUsd } from "./money.js";
import {
  CACHED_PRICE_FACTOR,
  type B2BDepth,
  type B2BQuery,
  type B2CQuery,
  type CostEstimate,
  type EstimateLine,
  type ResearchMode,
} from "./types.js";

function line(toolId: string, calls: number, note?: string): EstimateLine {
  const tool = requireTool(toolId);
  const coldUsd = roundUsd(tool.priceUsd * calls);
  return {
    toolId,
    calls,
    unitPriceUsd: tool.priceUsd,
    unit: tool.unit,
    coldUsd,
    cachedUsd: roundUsd(coldUsd * CACHED_PRICE_FACTOR),
    free: tool.priceUsd === 0,
    note,
  };
}

function finish(
  mode: ResearchMode,
  targetCount: number,
  lines: EstimateLine[],
  notes: string[],
  depth?: B2BDepth,
): CostEstimate {
  const coldUsd = roundUsd(lines.reduce((sum, item) => sum + item.coldUsd, 0));
  const cachedUsd = roundUsd(coldUsd * CACHED_PRICE_FACTOR);
  return {
    mode,
    depth,
    targetCount,
    lines,
    coldUsd,
    cachedUsd,
    cacheHitRateAssumed: 0.75,
    currency: "USD",
    label: "ESTIMATE",
    notes,
  };
}

export function estimateB2B(query: Pick<B2BQuery, "companyCount" | "depth">): CostEstimate {
  const n = Math.max(1, Math.min(100, Math.floor(query.companyCount)));
  const lines: EstimateLine[] = [
    line("companyenrich.companies.search.count", 1, "Free ICP scope check"),
    line("companyenrich.companies.search.preview", 1, "Free preview of up to 25 companies"),
    line("tap.companies.enrich", n),
    line("tomba.companies.tech_stack", n, "Free tech-stack signal"),
    line("tap.companies.jobs", n, "Hiring signal; quoted from $0.0000 / call"),
    line("crawl4ai.people.search", n, "One decision-maker record per company"),
    line("tap.people.email.find", n, "Work email only"),
    line("tap.people.email.verify", n),
  ];

  if (query.depth === "deep") {
    lines.push(
      line("aiark.companies.search", 2, "Paid firmographic / lookalike search"),
      line("tap.linkedin.user.profile", n),
      line("spyfu.google.domain.overview", n, "One overview row per domain"),
      line("tap.meta-ads.library.advertiser", n),
    );
  }

  return finish(
    "b2b",
    n,
    lines,
    [
      "ESTIMATE uses verified 24 Dec 2026 Tapinall “from $X” unit prices.",
      "Cached Tapinall responses are discounted 75%; cache hits are not guaranteed.",
      "Spend-cap checks use the cold (uncached) estimate so a run cannot silently exceed the cap.",
      "Personal email and phone tools are excluded.",
    ],
    query.depth,
  );
}

export function estimateB2C(
  query: Pick<B2CQuery, "queryCount" | "includeBrandContext">,
): CostEstimate {
  const q = Math.max(1, Math.min(10, Math.floor(query.queryCount)));
  const commentPulls = Math.min(5, Math.max(3, q + 2));
  const reviewPulls = 10;
  const brandCount = 10;

  const lines: EstimateLine[] = [
    line("tap.reddit.search.posts", q),
    line("tap.x.search.posts", q),
    line("tap.tiktok.search.videos", q),
    line("tap.youtube.search.videos", q),
    line("crawl4ai.reddit.post.comments", commentPulls),
    line("tap.tiktok.video.comments", commentPulls),
    line("tap.youtube.video.comments", commentPulls),
    line("tap.google.maps.reviews", reviewPulls, "Review mix may also use G2, Amazon, App Store, or Play at the same $0.0003 rate"),
  ];

  if (query.includeBrandContext) {
    lines.push(
      line("tap.companies.enrich", brandCount, "Mentioned competitor / brand context"),
      line("tap.meta-ads.library.advertiser", brandCount),
    );
  }

  return finish("b2c", 25, lines, [
    "ESTIMATE uses verified 24 Dec 2026 Tapinall “from $X” unit prices.",
    "B2C results keep public handles, public URLs, and aggregated pain points only.",
    "Cached Tapinall responses are discounted 75%; cache hits are not guaranteed.",
    "Spend-cap checks use the cold (uncached) estimate.",
  ]);
}

export function estimateRun(
  mode: ResearchMode,
  input: {
    companyCount?: number;
    depth?: B2BDepth;
    queryCount?: number;
    includeBrandContext?: boolean;
  },
): CostEstimate {
  if (mode === "b2b") {
    return estimateB2B({
      companyCount: input.companyCount ?? 25,
      depth: input.depth ?? "lean",
    });
  }
  return estimateB2C({
    queryCount: input.queryCount ?? 3,
    includeBrandContext: input.includeBrandContext ?? true,
  });
}
