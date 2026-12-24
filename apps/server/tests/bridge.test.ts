import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { callTapinallTool, TapinallError } from "../src/tapinall.js";
import { runB2B } from "../src/engine.js";

const mockBin = join(process.cwd(), "apps/server/tests/mock-tapinall.mjs");

function withMockEnv(logFile: string) {
  process.env.MARKETSCOUT_TAPINALL_BIN = mockBin;
  process.env.MARKETSCOUT_MOCK_LOG = logFile;
}

describe("Hono bridge", () => {
  it("exposes health, catalog, and estimate without calling paid tools", async () => {
    const app = createApp();
    const health = await app.request("/api/health");
    expect(health.status).toBe(200);
    const healthJson = (await health.json()) as { ok: boolean };
    expect(healthJson.ok).toBe(true);

    const catalog = await app.request("/api/catalog?mode=b2b");
    const catalogJson = (await catalog.json()) as { tools: Array<{ id: string }> };
    expect(catalogJson.tools.some((tool) => tool.id === "tap.companies.enrich")).toBe(true);

    const estimate = await app.request("/api/estimate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "b2b", companyCount: 25, depth: "lean", maxCostUsd: 0.5 }),
    });
    const estimateJson = (await estimate.json()) as {
      estimate: { coldUsd: number };
      cap: { allowed: boolean };
    };
    expect(estimateJson.estimate.coldUsd).toBe(0.2075);
    expect(estimateJson.cap.allowed).toBe(true);
  });

  it("refuses a run when the estimate exceeds the spend cap, before any paid call", async () => {
    const dir = mkdtempSync(join(tmpdir(), "marketscout-"));
    const logFile = join(dir, "calls.log");
    writeFileSync(logFile, "");
    withMockEnv(logFile);

    const app = createApp();
    const response = await app.request("/api/run/b2b", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyCount: 80, depth: "deep", maxCostUsd: 0.5 }),
    });
    expect(response.status).toBe(402);
    const log = readFileSync(logFile, "utf8");
    expect(log).toBe("");
  });

  it("runs a mocked B2B pipeline and never shells out through a string", async () => {
    const dir = mkdtempSync(join(tmpdir(), "marketscout-"));
    const logFile = join(dir, "calls.log");
    writeFileSync(logFile, "");
    withMockEnv(logFile);

    const result = await runB2B(
      { companyCount: 1, depth: "lean", maxCostUsd: 0.5 },
      { bin: mockBin },
    );
    expect(result.demo).toBe(false);
    expect(result.prospects[0]?.domain).toBe("mockstudio.example");
    const log = readFileSync(logFile, "utf8");
    expect(log).toContain("tap.companies.enrich");
    expect(log).not.toContain("tap.people.phone.find");
  });

  it("returns demo fixtures from /api/run/b2c without a token", async () => {
    const app = createApp();
    const response = await app.request("/api/run/b2c", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demo: true }),
    });
    expect(response.status).toBe(200);
    const json = (await response.json()) as { result: { demo: boolean; actualSpendUsd: number } };
    expect(json.result.demo).toBe(true);
    expect(json.result.actualSpendUsd).toBe(0);
  });

  it("exports markdown from a fixture result", async () => {
    const app = createApp();
    const run = await app.request("/api/run/b2b", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ demo: true }),
    });
    const payload = (await run.json()) as { result: unknown };
    const exported = await app.request("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result: payload.result, format: "md" }),
    });
    const text = await exported.text();
    expect(text).toContain("Next step in RankMySEO");
  });
});

describe("tapinall subprocess safety", () => {
  it("rejects blocked tools before spawn", async () => {
    await expect(callTapinallTool("tap.people.phone.find", { name: "x" })).rejects.toBeInstanceOf(
      TapinallError,
    );
  });

  it("explains a missing binary", async () => {
    await expect(
      callTapinallTool("tap.companies.enrich", { domain: "example.com" }, { bin: "tapinall-definitely-missing" }),
    ).rejects.toMatchObject({ code: "missing" });
  });
});
