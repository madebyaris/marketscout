import { describe, expect, it } from "vitest";
import { estimateB2B, estimateB2C, estimateRun } from "../src/estimator.js";
import { CATALOG, getTool } from "../src/catalog.js";
import { evaluateSpendCap, assertSpendCap, SpendCapError } from "../src/spend-cap.js";
import { planB2B, planB2C } from "../src/planners.js";
import { resolveB2BQuery, resolveB2CQuery } from "../src/defaults.js";

describe("catalog", () => {
  it("includes verified tool ids and exact unit prices from the 24 Dec 2026 captures", () => {
    expect(getTool("tap.companies.enrich")?.priceUsd).toBe(0.0018);
    expect(getTool("tap.companies.enrich")?.method).toBe("POST");
    expect(getTool("crawl4ai.people.search")?.priceUsd).toBe(0.0023);
    expect(getTool("tap.people.email.find")?.priceUsd).toBe(0.0024);
    expect(getTool("tap.people.email.verify")?.priceUsd).toBe(0.0018);
    expect(getTool("tomba.companies.tech_stack")?.priceUsd).toBe(0);
    expect(getTool("tap.reddit.search.posts")?.priceUsd).toBe(0.0022);
    expect(getTool("tap.x.search.posts")?.priceUsd).toBe(0.0016);
    expect(getTool("litescrape.google_play.reviews")?.method).toBe("GET");
    expect(getTool("tap.companies.search")?.status).toBe("partial");
    expect(CATALOG.some((tool) => tool.id === "tap.people.phone.find" && tool.blocked)).toBe(true);
  });
});

describe("cost estimator", () => {
  it("matches the lean 25-company B2B estimate", () => {
    const estimate = estimateB2B({ companyCount: 25, depth: "lean" });
    expect(estimate.coldUsd).toBe(0.2075);
    expect(estimate.cachedUsd).toBe(0.0519);
    expect(estimate.label).toBe("ESTIMATE");
  });

  it("matches the deep 25-company B2B estimate", () => {
    const estimate = estimateB2B({ companyCount: 25, depth: "deep" });
    expect(estimate.coldUsd).toBe(0.3743);
    expect(estimate.cachedUsd).toBe(0.0936);
  });

  it("matches the B2C discovery estimate with brand context", () => {
    const estimate = estimateB2C({ queryCount: 3, includeBrandContext: true });
    expect(estimate.coldUsd).toBe(0.1009);
    expect(estimate.cachedUsd).toBe(0.0252);
  });

  it("exposes a per-tool breakdown", () => {
    const estimate = estimateRun("b2b", { companyCount: 25, depth: "lean" });
    expect(estimate.lines.length).toBeGreaterThan(5);
    expect(estimate.lines.every((line) => line.toolId.includes("."))).toBe(true);
  });
});

describe("spend cap", () => {
  it("allows a lean B2B run under the default $0.50 cap", () => {
    const estimate = estimateB2B({ companyCount: 25, depth: "lean" });
    expect(evaluateSpendCap(estimate, 0.5).allowed).toBe(true);
  });

  it("refuses execution when the cold estimate exceeds the cap", () => {
    const estimate = estimateB2B({ companyCount: 80, depth: "deep" });
    const decision = evaluateSpendCap(estimate, 0.5);
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toMatch(/exceeds the per-run spend cap/);
    expect(() => assertSpendCap(estimate, 0.5)).toThrow(SpendCapError);
  });
});

describe("pipeline planners", () => {
  it("never includes blocked personal-contact tools", () => {
    const b2b = planB2B(resolveB2BQuery());
    const b2c = planB2C(resolveB2CQuery());
    const ids = [...b2b.calls, ...b2c.calls].map((call) => call.toolId);
    expect(ids).not.toContain("tap.people.phone.find");
    expect(ids).not.toContain("tap.people.email.find.personal");
  });
});
