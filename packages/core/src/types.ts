import type { IntelligenceMeta } from "./llm/types.js";

export type ResearchMode = "b2b" | "b2c";
export type B2BDepth = "lean" | "deep";
export type ExportFormat = "json" | "csv" | "md";
export type HttpMethod = "GET" | "POST";
export type PriceUnit = "call" | "record" | "row" | "result" | "free";
export type CatalogStatus = "verified" | "partial";

export interface CatalogTool {
  id: string;
  name: string;
  description: string;
  method: HttpMethod | null;
  priceUsd: number;
  unit: PriceUnit;
  cachedDiscount: 0.75;
  category: string;
  modes: ResearchMode[];
  status: CatalogStatus;
  blocked?: boolean;
  blockReason?: string;
}

export interface EstimateLine {
  toolId: string;
  calls: number;
  unitPriceUsd: number;
  unit: PriceUnit;
  coldUsd: number;
  cachedUsd: number;
  free: boolean;
  note?: string;
}

export interface CostEstimate {
  mode: ResearchMode;
  depth?: B2BDepth;
  targetCount: number;
  lines: EstimateLine[];
  coldUsd: number;
  cachedUsd: number;
  cacheHitRateAssumed: 0.75;
  currency: "USD";
  label: "ESTIMATE";
  notes: string[];
}

export interface SpendCapDecision {
  allowed: boolean;
  maxCostUsd: number;
  estimatedColdUsd: number;
  estimatedCachedUsd: number;
  reason?: string;
}

export interface B2BQuery {
  product: string;
  icp: string;
  geography: string;
  titles: string[];
  companyCount: number;
  depth: B2BDepth;
  maxCostUsd: number;
}

export interface B2CQuery {
  product: string;
  audience: string;
  keywords: string[];
  geography: string;
  queryCount: number;
  includeBrandContext: boolean;
  maxCostUsd: number;
}

export interface DecisionMaker {
  name: string;
  title: string;
  workEmail?: string;
  emailStatus?: "verified" | "found" | "unverified" | "missing";
  linkedinUrl?: string;
  seniority?: string;
}

export interface B2BProspect {
  id: string;
  company: string;
  domain: string;
  industry: string;
  location: string;
  headcount?: string;
  description: string;
  icpFit: number;
  signals: string[];
  techStack: string[];
  hiring: string[];
  decisionMakers: DecisionMaker[];
  seo?: {
    keywords?: number;
    monthlyAdBudgetUsd?: number;
  };
  adsActive?: boolean;
}

export interface B2CThread {
  id: string;
  source: "reddit" | "x" | "tiktok" | "youtube" | "reviews";
  title: string;
  url: string;
  authorHandle: string;
  excerpt: string;
  intentScore: number;
  painPoints: string[];
  publishedAt?: string;
}

export interface PainCluster {
  id: string;
  label: string;
  phrases: string[];
  mentionCount: number;
  sources: string[];
}

export interface B2CBrand {
  name: string;
  domain?: string;
  mentionCount: number;
  adsActive?: boolean;
}

export interface B2BRunResult {
  mode: "b2b";
  demo: boolean;
  fixtureLabel?: string;
  query: B2BQuery;
  estimate: CostEstimate;
  actualSpendUsd: number;
  prospects: B2BProspect[];
  generatedAt: string;
  intelligence?: IntelligenceMeta;
}

export interface B2CRunResult {
  mode: "b2c";
  demo: boolean;
  fixtureLabel?: string;
  query: B2CQuery;
  estimate: CostEstimate;
  actualSpendUsd: number;
  threads: B2CThread[];
  clusters: PainCluster[];
  brands: B2CBrand[];
  generatedAt: string;
  intelligence?: IntelligenceMeta;
}

export type RunResult = B2BRunResult | B2CRunResult;

export interface RankMySEOAction {
  id: string;
  title: string;
  tool: string;
  plan: "Free" | "Starter+" | "Any";
  detail: string;
  prompt: string;
  href?: string;
}

export interface RankMySEOPlan {
  mode: ResearchMode;
  headline: string;
  verifySiteNotice: string;
  onboarding: {
    title: string;
    steps: string[];
    href: string;
  };
  actions: RankMySEOAction[];
  mcpPrompt: string;
}

export const DEFAULT_MAX_COST_USD = 0.5;
export const CACHE_DISCOUNT = 0.75;
export const CACHED_PRICE_FACTOR = 0.25;
