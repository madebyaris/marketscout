import { randomUUID } from "node:crypto";
import {
  assertSpendCap,
  clusterPainPoints,
  demoB2BResult,
  demoB2CResult,
  estimateB2B,
  estimateB2C,
  extractDomain,
  normalizeBrands,
  normalizeCompanyPreview,
  normalizeDecisionMaker,
  normalizeThread,
  resolveB2BQuery,
  resolveB2CQuery,
  scoreIcpFit,
  wouldExceedCap,
  type B2BProspect,
  type B2BQuery,
  type B2BRunResult,
  type B2CQuery,
  type B2CRunResult,
  type CostEstimate,
  applyB2BIntelligence,
  applyB2CIntelligence,
  type LlmAdapter,
  type LlmStatus,
} from "@marketscout/core";
import { callTapinallTool, type TapinallRunnerOptions } from "./tapinall.js";
import { resolveRuntimeLlm } from "./llm.js";

export interface RunOptions extends TapinallRunnerOptions {
  demo?: boolean;
  llmProvider?: string;
  llmModel?: string;
  adapter?: LlmAdapter | null;
}

export async function runB2B(input: Partial<B2BQuery>, options: RunOptions = {}): Promise<B2BRunResult> {
  const query = resolveB2BQuery(input);
  if (options.demo) {
    return demoB2BResult(query);
  }

  const intelligence = resolveRunIntelligence(options);

  const estimate = estimateB2B(query);
  assertSpendCap(estimate, query.maxCostUsd);
  let spent = 0;

  const preview = await guardedCall(
    "companyenrich.companies.search.preview",
    {
      semantic: { query: `${query.icp} ${query.product}`.trim() },
    },
    estimate,
    spent,
    query.maxCostUsd,
    options,
  );
  spent += preview.chargedUsd;

  const companies = normalizeCompanyPreview(preview.json).slice(0, query.companyCount);
  const prospects: B2BProspect[] = [];

  for (const [index, company] of companies.entries()) {
    const domain = extractDomain(company.domain);
    if (!domain) continue;

    const enrich = await guardedCall("tap.companies.enrich", { domain }, estimate, spent, query.maxCostUsd, options);
    spent += enrich.chargedUsd;

    const tech = await guardedCall(
      "tomba.companies.tech_stack",
      { domain },
      estimate,
      spent,
      query.maxCostUsd,
      options,
    );
    spent += tech.chargedUsd;

    const jobs = await guardedCall("tap.companies.jobs", { domain }, estimate, spent, query.maxCostUsd, options);
    spent += jobs.chargedUsd;

    const people = await guardedCall(
      "crawl4ai.people.search",
      {
        find: "people",
        where: {
          company: { domain },
          person: { title: query.titles[0] ?? "Founder" },
        },
        limit: 1,
      },
      estimate,
      spent,
      query.maxCostUsd,
      options,
    );
    spent += people.chargedUsd;

    const makers = normalizeDecisionMaker(people.json);
    for (const maker of makers) {
      if (!maker.workEmail && maker.name !== "Unknown") {
        const found = await guardedCall(
          "tap.people.email.find",
          { domain, full_name: maker.name, linkedin_url: maker.linkedinUrl },
          estimate,
          spent,
          query.maxCostUsd,
          options,
        );
        spent += found.chargedUsd;
        const email = readEmail(found.json);
        if (email) {
          maker.workEmail = email;
          maker.emailStatus = "found";
        }
      }
      if (maker.workEmail) {
        const verified = await guardedCall(
          "tap.people.email.verify",
          { email: maker.workEmail },
          estimate,
          spent,
          query.maxCostUsd,
          options,
        );
        spent += verified.chargedUsd;
        maker.emailStatus = readVerified(verified.json) ? "verified" : "unverified";
      }
    }

    if (query.depth === "deep") {
      if (makers[0]?.linkedinUrl) {
        const profile = await guardedCall(
          "tap.linkedin.user.profile",
          { linkedin_url: makers[0].linkedinUrl },
          estimate,
          spent,
          query.maxCostUsd,
          options,
        );
        spent += profile.chargedUsd;
      }
      const seo = await guardedCall(
        "spyfu.google.domain.overview",
        { domain, pastNMonths: 1 },
        estimate,
        spent,
        query.maxCostUsd,
        options,
      );
      spent += seo.chargedUsd;
      const ads = await guardedCall(
        "tap.meta-ads.library.advertiser",
        { company_domain: domain },
        estimate,
        spent,
        query.maxCostUsd,
        options,
      );
      spent += ads.chargedUsd;
    }

    const draft: B2BProspect = {
      id: `live-b2b-${index + 1}`,
      company: company.company,
      domain,
      industry: company.industry,
      location: company.location,
      description: company.description,
      icpFit: 50,
      signals: [],
      techStack: readTech(tech.json),
      hiring: readJobs(jobs.json),
      decisionMakers: makers,
    };
    draft.icpFit = scoreIcpFit(draft, query.icp);
    if (draft.hiring.length) draft.signals.push("hiring");
    if (draft.techStack.length) draft.signals.push("tech stack detected");
    prospects.push(draft);
  }

  return applyB2BIntelligence(
    {
      mode: "b2b",
      demo: false,
      query,
      estimate,
      actualSpendUsd: spent,
      prospects,
      generatedAt: new Date().toISOString(),
    },
    intelligence,
  );
}

export async function runB2C(input: Partial<B2CQuery>, options: RunOptions = {}): Promise<B2CRunResult> {
  const query = resolveB2CQuery(input);
  if (options.demo) {
    return demoB2CResult(query);
  }

  const estimate = estimateB2C(query);
  assertSpendCap(estimate, query.maxCostUsd);
  const intelligence = resolveRunIntelligence(options);

  let spent = 0;
  const threads: B2CRunResult["threads"] = [];
  const keywords = query.keywords.slice(0, query.queryCount);

  for (const keyword of keywords) {
    for (const [toolId, source] of [
      ["tap.reddit.search.posts", "reddit"],
      ["tap.x.search.posts", "x"],
      ["tap.tiktok.search.videos", "tiktok"],
      ["tap.youtube.search.videos", "youtube"],
    ] as const) {
      const result = await guardedCall(toolId, { q: keyword }, estimate, spent, query.maxCostUsd, options);
      spent += result.chargedUsd;
      extractRows(result.json)
        .slice(0, 3)
        .forEach((row, index) => {
          threads.push(normalizeThread(row, source, threads.length + index));
        });
    }
  }

  for (const thread of threads.slice(0, 5)) {
    if (thread.source === "reddit" && thread.url) {
      const comments = await guardedCall(
        "crawl4ai.reddit.post.comments",
        { url: thread.url, limit: 20, sort: "top" },
        estimate,
        spent,
        query.maxCostUsd,
        options,
      );
      spent += comments.chargedUsd;
    }
    if (thread.source === "tiktok") {
      const comments = await guardedCall(
        "tap.tiktok.video.comments",
        { url: thread.url },
        estimate,
        spent,
        query.maxCostUsd,
        options,
      );
      spent += comments.chargedUsd;
    }
    if (thread.source === "youtube") {
      const comments = await guardedCall(
        "tap.youtube.video.comments",
        { url: thread.url },
        estimate,
        spent,
        query.maxCostUsd,
        options,
      );
      spent += comments.chargedUsd;
    }
  }

  return applyB2CIntelligence(
    {
      mode: "b2c",
      demo: false,
      query,
      estimate,
      actualSpendUsd: spent,
      threads,
      clusters: clusterPainPoints(threads),
      brands: normalizeBrands([]),
      generatedAt: new Date().toISOString(),
    },
    intelligence,
  );
}

function resolveRunIntelligence(options: RunOptions): {
  adapter: LlmAdapter | null;
  status: LlmStatus;
} {
  const runtime = resolveRuntimeLlm({
    provider: options.llmProvider,
    model: options.llmModel,
  });
  if (options.adapter) {
    const provider = options.llmProvider ?? runtime.status.provider ?? "openai";
    const model = options.llmModel ?? runtime.status.model ?? "mock";
    return {
      adapter: options.adapter,
      status: {
        mode: "frontier",
        configured: true,
        provider: provider as "anthropic" | "openai" | "gemini" | "openai-compat",
        model,
        label: `Frontier LLM: ${provider}/${model}`,
      },
    };
  }
  return { adapter: runtime.adapter, status: runtime.status };
}

async function guardedCall(
  toolId: string,
  data: Record<string, unknown>,
  estimate: CostEstimate,
  spent: number,
  maxCostUsd: number,
  options: RunOptions,
) {
  const line = estimate.lines.find((item) => item.toolId === toolId);
  const next = line ? line.unitPriceUsd : 0;
  if (wouldExceedCap(spent, next, maxCostUsd)) {
    throw new Error(
      `Stopping before ${toolId}: running spend would exceed the per-run cap of $${maxCostUsd.toFixed(4)}.`,
    );
  }
  return callTapinallTool(toolId, data, {
    ...options,
    idempotencyKey: `marketscout-${toolId}-${randomUUID()}`,
  });
}

function extractRows(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    for (const key of ["posts", "videos", "results", "data", "items"]) {
      if (Array.isArray(record[key])) return record[key] as unknown[];
    }
  }
  return [];
}

function readEmail(payload: unknown): string | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const record = payload as Record<string, unknown>;
  const email = record.email ?? record.work_email;
  return typeof email === "string" ? email : undefined;
}

function readVerified(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  const record = payload as Record<string, unknown>;
  const status = String(record.status ?? record.result ?? "").toLowerCase();
  return status.includes("valid") || status.includes("deliverable") || record.valid === true;
}

function readTech(payload: unknown): string[] {
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  const rows = Array.isArray(record.technologies)
    ? record.technologies
    : Array.isArray(payload)
      ? payload
      : [];
  return rows
    .map((row) => {
      if (typeof row === "string") return row;
      if (row && typeof row === "object" && "name" in row) return String((row as { name: unknown }).name);
      return "";
    })
    .filter(Boolean)
    .slice(0, 8);
}

function readJobs(payload: unknown): string[] {
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  const rows = Array.isArray(record.jobs) ? record.jobs : [];
  return rows
    .map((row) => {
      if (row && typeof row === "object" && "title" in row) return String((row as { title: unknown }).title);
      return "";
    })
    .filter(Boolean)
    .slice(0, 6);
}
