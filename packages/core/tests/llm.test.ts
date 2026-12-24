import { describe, expect, it, vi } from "vitest";
import { resolveLlmConfig, resolveLlmStatus, redactLlmConfig } from "../src/llm/config.js";
import { buildB2BScorePrompt, buildB2CClusterPrompt, buildQueryPlanPrompt } from "../src/llm/prompts.js";
import { applyB2BIntelligence, applyB2CIntelligence, planResearchQueries } from "../src/llm/intelligence.js";
import { demoB2BResult } from "../src/fixtures/b2b.js";
import { demoB2CResult } from "../src/fixtures/b2c.js";
import type { LlmAdapter } from "../src/llm/types.js";

describe("LLM provider config", () => {
  it("resolves Anthropic, OpenAI, Gemini, and OpenAI-compat from env without exposing keys in status", () => {
    expect(
      resolveLlmConfig({
        env: { ANTHROPIC_API_KEY: "anthropic-test-key", LLM_MODEL: "claude-test" },
      }),
    ).toMatchObject({ provider: "anthropic", model: "claude-test" });

    expect(resolveLlmConfig({ env: { OPENAI_API_KEY: "openai-test-key" } })?.provider).toBe("openai");
    expect(resolveLlmConfig({ env: { GEMINI_API_KEY: "gemini-test-key" } })?.provider).toBe("gemini");
    expect(
      resolveLlmConfig({
        env: {
          OPENAI_COMPAT_BASE_URL: "https://openrouter.ai/api/v1",
          OPENAI_COMPAT_API_KEY: "compat-test-key",
        },
        provider: "openai-compat",
      }),
    ).toMatchObject({ provider: "openai-compat", baseUrl: "https://openrouter.ai/api/v1" });

    const status = resolveLlmStatus({ env: { OPENAI_API_KEY: "openai-test-key" } });
    expect(status.label).toBe("Frontier LLM: openai/gpt-4.1");
    expect(JSON.stringify(status)).not.toContain("openai-test-key");
    expect(redactLlmConfig(resolveLlmConfig({ env: { OPENAI_API_KEY: "openai-test-key" } }))).not.toHaveProperty(
      "apiKey",
    );
  });

  it("falls back to deterministic mode when no key is set or demo mode is on", () => {
    expect(resolveLlmConfig({ env: {} })).toBeNull();
    expect(resolveLlmStatus({ env: {} }).label).toBe("Deterministic mode");
    expect(resolveLlmStatus({ demoMode: true, env: { ANTHROPIC_API_KEY: "x" } }).label).toBe(
      "Deterministic mode",
    );
  });

  it("honors an explicit provider flag even when another key exists", () => {
    const config = resolveLlmConfig({
      env: { ANTHROPIC_API_KEY: "a", GEMINI_API_KEY: "g" },
      provider: "gemini",
      model: "gemini-custom",
    });
    expect(config).toMatchObject({ provider: "gemini", model: "gemini-custom" });
  });
});

describe("prompt builders", () => {
  it("asks for JSON and forbids personal contact scraping", () => {
    const plan = buildQueryPlanPrompt({ mode: "b2b", prompt: "SEO agencies in Jakarta" });
    expect(plan.system).toMatch(/JSON only/);
    expect(plan.system).toMatch(/personal emails or phone numbers/);
    expect(buildB2BScorePrompt({ icp: "studios", product: "MarketScout", prospects: [] }).user).toContain(
      "b2b_icp_and_outreach",
    );
    expect(
      buildB2CClusterPrompt({ product: "rank tracker", audience: "founders", threads: [] }).system,
    ).toMatch(/public handles/);
  });
});

describe("intelligence fallback and mocked adapter", () => {
  it("uses the deterministic planner when no adapter is configured", async () => {
    const planned = await planResearchQueries({
      mode: "b2c",
      prompt: "rank tracker too expensive",
      status: resolveLlmStatus({ env: {} }),
    });
    expect(planned.intelligence.label).toBe("Deterministic mode");
    expect(planned.plan.tapinallQueries.some((query) => query.toolId === "tap.reddit.search.posts")).toBe(
      true,
    );
  });

  it("uses a mocked adapter and never performs a live HTTP call", async () => {
    const adapter: LlmAdapter = {
      complete: vi.fn(async (message) => {
        if (message.user.includes("query_planning")) {
          return JSON.stringify({
            summary: "Mock plan",
            keywords: ["seo agency jakarta"],
            titles: ["Founder"],
            tapinallQueries: [
              {
                toolId: "companyenrich.companies.search.preview",
                purpose: "preview",
                query: "seo agency jakarta",
              },
            ],
          });
        }
        return JSON.stringify({
          scores: [{ domain: "northlineatelier.example", icpFit: 97, reason: "studio" }],
          outreachAngles: [
            {
              domain: "northlineatelier.example",
              company: "Northline Atelier",
              angle: "Lead with retainer SEO pages.",
              rankmyseoHook: "agent_readiness",
            },
          ],
        });
      }),
    };

    const status = resolveLlmStatus({
      env: { ANTHROPIC_API_KEY: "anthropic-test-key" },
      provider: "anthropic",
      model: "claude-test",
    });
    const enriched = await applyB2BIntelligence(demoB2BResult(), { adapter, status });
    expect(enriched.intelligence?.label).toBe("Frontier LLM: anthropic/claude-test");
    expect(enriched.prospects.find((row) => row.domain === "northlineatelier.example")?.icpFit).toBe(97);
    expect(adapter.complete).toHaveBeenCalled();
  });

  it("falls back when the mocked adapter returns invalid JSON", async () => {
    const adapter: LlmAdapter = {
      complete: vi.fn(async () => "not json"),
    };
    const status = resolveLlmStatus({ env: { OPENAI_API_KEY: "openai-test-key" } });
    const enriched = await applyB2CIntelligence(demoB2CResult(), { adapter, status });
    expect(enriched.intelligence?.mode).toBe("deterministic");
    expect(enriched.intelligence?.fallbackReason).toBeTruthy();
    expect(enriched.clusters.length).toBeGreaterThan(0);
  });
});
