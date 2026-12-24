import { estimateB2C } from "../estimator.js";
import { deterministicKeywordPhrases, deterministicQueryPlan } from "../llm/deterministic.js";
import { DETERMINISTIC_LABEL } from "../llm/types.js";
import type { B2CQuery, B2CRunResult } from "../types.js";

export const DEMO_B2C_LABEL =
  "DEMO FIXTURE — realistic sample B2C run — $0.00 Tapinall spend — public handles and aggregated pain points only.";

export const DEFAULT_B2C_QUERY: B2CQuery = {
  product: "Affordable rank tracking and AI visibility for indie sites",
  audience: "indie founders and freelance SEOs",
  keywords: [
    "rank tracker too expensive",
    "chatgpt brand mentions",
    "alternative to ahrefs",
    "weekly rank tracking",
  ],
  geography: "Global / English + Indonesia",
  queryCount: 3,
  includeBrandContext: true,
  maxCostUsd: 0.5,
};

export function demoB2CResult(query: Partial<B2CQuery> = {}): B2CRunResult {
  const merged: B2CQuery = { ...DEFAULT_B2C_QUERY, ...query, maxCostUsd: query.maxCostUsd ?? 0.5 };
  const result: B2CRunResult = {
    mode: "b2c",
    demo: true,
    fixtureLabel: DEMO_B2C_LABEL,
    query: merged,
    estimate: estimateB2C(merged),
    actualSpendUsd: 0,
    generatedAt: "2026-12-24T10:00:00.000Z",
    clusters: [
      {
        id: "cluster-1",
        label: "rank trackers too expensive",
        phrases: [
          "Ahrefs is priced for agencies, not a one-site founder",
          "I only need weekly checks, not a $129 seat",
        ],
        mentionCount: 14,
        sources: ["reddit", "x", "youtube"],
      },
      {
        id: "cluster-2",
        label: "need chatgpt and gemini visibility",
        phrases: [
          "Does ChatGPT even mention my studio?",
          "Clients now ask if Gemini cites us",
        ],
        mentionCount: 11,
        sources: ["reddit", "tiktok", "youtube"],
      },
      {
        id: "cluster-3",
        label: "agency reporting takes too long",
        phrases: ["Monday rank screenshots eat the morning", "I want one brief, not five tabs"],
        mentionCount: 8,
        sources: ["reddit", "x"],
      },
      {
        id: "cluster-4",
        label: "cannot see competitor keyword gaps",
        phrases: ["I can see they rank, not which queries I am missing"],
        mentionCount: 6,
        sources: ["youtube", "reviews"],
      },
    ],
    brands: [
      { name: "Ahrefs", domain: "ahrefs.com", mentionCount: 9, adsActive: true },
      { name: "Semrush", domain: "semrush.com", mentionCount: 7, adsActive: true },
      { name: "RankMySEO", domain: "rankmyseo.com", mentionCount: 3 },
    ],
    threads: [
      {
        id: "t-1",
        source: "reddit",
        title: "Looking for a rank tracker that is not priced like an agency suite",
        url: "https://www.reddit.com/r/SEO/comments/example1/rank_tracker_pricing/",
        authorHandle: "u/studio_founder",
        excerpt:
          "I run one site. I need weekly positions and a short fix list. The usual tools are too expensive for that.",
        intentScore: 91,
        painPoints: ["too expensive", "looking for"],
        publishedAt: "2026-12-18",
      },
      {
        id: "t-2",
        source: "reddit",
        title: "How do you check if ChatGPT recommends your brand?",
        url: "https://www.reddit.com/r/juststart/comments/example2/chatgpt_brand/",
        authorHandle: "u/content_ops",
        excerpt:
          "Clients ask whether ChatGPT or Gemini mention us. I cannot find a simple weekly check.",
        intentScore: 88,
        painPoints: ["can't find", "need"],
        publishedAt: "2026-12-19",
      },
      {
        id: "t-3",
        source: "x",
        title: "Ahrefs alternative for weekly rank checks",
        url: "https://x.com/example/status/1",
        authorHandle: "@growthnotes",
        excerpt: "Need an Ahrefs alternative that only tracks 4-20 keywords without a huge seat fee.",
        intentScore: 84,
        painPoints: ["alternative", "need"],
        publishedAt: "2026-12-20",
      },
      {
        id: "t-4",
        source: "tiktok",
        title: "SEO tools that do not wreck a freelance budget",
        url: "https://www.tiktok.com/@example/video/1",
        authorHandle: "@seowithnina",
        excerpt: "Freelance SEOs keep asking for cheaper rank tracking and a client PDF that is not watermarked.",
        intentScore: 80,
        painPoints: ["pricing", "need"],
        publishedAt: "2026-12-16",
      },
      {
        id: "t-5",
        source: "youtube",
        title: "I tried three rank trackers for a one-site business",
        url: "https://www.youtube.com/watch?v=example1",
        authorHandle: "@indiehacks",
        excerpt:
          "Setup took an afternoon. I wish the tool told me what to fix after the rank moved.",
        intentScore: 77,
        painPoints: ["setup", "wish"],
        publishedAt: "2026-12-12",
      },
      {
        id: "t-6",
        source: "youtube",
        title: "Do AI answers cite local studios?",
        url: "https://www.youtube.com/watch?v=example2",
        authorHandle: "@localsearchlab",
        excerpt: "We tested Gemini answers for jasa website. Most studios never appear.",
        intentScore: 73,
        painPoints: ["need"],
        publishedAt: "2026-12-11",
      },
      {
        id: "t-7",
        source: "reviews",
        title: "G2 review: reporting is powerful, price is the blocker",
        url: "https://www.g2.com/products/example/reviews",
        authorHandle: "public-reviewer",
        excerpt: "The data is fine. I cannot justify the monthly price for four keywords.",
        intentScore: 86,
        painPoints: ["pricing", "too expensive"],
        publishedAt: "2026-12-08",
      },
      {
        id: "t-8",
        source: "x",
        title: "Monday reporting ritual is broken",
        url: "https://x.com/example/status/2",
        authorHandle: "@agencylife",
        excerpt: "I still paste rank screenshots into a deck. There has to be a calmer weekly brief.",
        intentScore: 70,
        painPoints: ["frustrated"],
        publishedAt: "2026-12-21",
      },
    ],
  };
  const queryPlan = deterministicQueryPlan({
    mode: "b2c",
    prompt: `${merged.product}. ${merged.audience}`,
    geography: merged.geography,
    keywords: merged.keywords,
  });
  return {
    ...result,
    intelligence: {
      mode: "deterministic",
      label: DETERMINISTIC_LABEL,
      queryPlan,
      keywordPhrases: deterministicKeywordPhrases({ query: merged, clusters: result.clusters }),
    },
  };
}
