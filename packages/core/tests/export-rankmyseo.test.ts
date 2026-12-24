import { describe, expect, it } from "vitest";
import { demoB2BResult } from "../src/fixtures/b2b.js";
import { demoB2CResult } from "../src/fixtures/b2c.js";
import { exportCsv, exportJson, exportMarkdown } from "../src/export.js";
import { generateRankMySEOPlan } from "../src/rankmyseo.js";
import { COMPLIANCE_NOTICE } from "../src/compliance.js";

describe("demo fixtures", () => {
  it("labels B2B and B2C fixtures and records $0 spend", () => {
    const b2b = demoB2BResult();
    const b2c = demoB2CResult();
    expect(b2b.demo).toBe(true);
    expect(b2c.demo).toBe(true);
    expect(b2b.actualSpendUsd).toBe(0);
    expect(b2c.actualSpendUsd).toBe(0);
    expect(b2b.fixtureLabel).toMatch(/DEMO FIXTURE/);
    expect(b2b.intelligence?.label).toBe("Deterministic mode");
    expect(b2b.prospects[0]?.icpFit).toBeGreaterThanOrEqual(80);
    expect(b2c.intelligence?.keywordPhrases?.length).toBeGreaterThan(0);
    expect(b2c.fixtureLabel).toMatch(/DEMO FIXTURE/);
    expect(b2b.prospects.length).toBeGreaterThan(3);
    expect(b2c.threads.length).toBeGreaterThan(3);
    expect(b2c.clusters.length).toBeGreaterThan(2);
  });
});

describe("exporters", () => {
  it("exports CSV, JSON, and Markdown for both modes", () => {
    const b2b = demoB2BResult();
    const b2c = demoB2CResult();
    expect(exportCsv(b2b)).toContain("northlineatelier.example");
    expect(exportCsv(b2c)).toContain("u/studio_founder");
    expect(JSON.parse(exportJson(b2b)).mode).toBe("b2b");
    expect(exportMarkdown(b2c)).toContain("Next step in RankMySEO");
    expect(exportMarkdown(b2b)).toContain(COMPLIANCE_NOTICE.slice(0, 24));
  });
});

describe("RankMySEO next steps", () => {
  it("never promises verifying stranger domains and includes B2B tools", () => {
    const plan = generateRankMySEOPlan(demoB2BResult(), "madebyaris.com");
    expect(plan.verifySiteNotice).toMatch(/verify_site/);
    expect(plan.verifySiteNotice).toMatch(/never promises to add stranger/);
    expect(plan.actions.map((action) => action.tool)).toEqual(
      expect.arrayContaining(["agent_readiness", "add_competitor", "keyword_gap", "local_scorecard"]),
    );
    expect(plan.onboarding.steps.join(" ")).toMatch(/6-digit/);
    expect(plan.mcpPrompt).toMatch(/Do not add unverified stranger domains/);
  });

  it("maps B2C pain points to add_keyword, content_ideas, and track_ai", () => {
    const plan = generateRankMySEOPlan(demoB2CResult(), "madebyaris.com");
    expect(plan.actions.map((action) => action.tool)).toEqual(
      expect.arrayContaining(["add_keyword", "content_ideas", "track_ai"]),
    );
    expect(plan.actions.find((action) => action.tool === "add_keyword")?.plan).toBe("Free");
    expect(plan.actions.find((action) => action.tool === "track_ai")?.plan).toBe("Starter+");
  });
});
