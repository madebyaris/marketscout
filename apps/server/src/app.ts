import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  COMPLIANCE_NOTICE,
  COMPLIANCE_POINTS,
  DEFAULT_MAX_COST_USD,
  estimateRun,
  evaluateSpendCap,
  exportRun,
  generateRankMySEOPlan,
  listCatalog,
  planResearchQueries,
  resolveB2BQuery,
  resolveB2CQuery,
  SpendCapError,
  type B2BQuery,
  type B2CQuery,
  type ExportFormat,
  type ResearchMode,
  type RunResult,
} from "@marketscout/core";
import { runB2B, runB2C } from "./engine.js";
import { probeTapinall, TapinallError } from "./tapinall.js";
import { resolveRuntimeLlm } from "./llm.js";

export function createApp() {
  const app = new Hono();

  app.use(
    "*",
    cors({
      origin: ["http://127.0.0.1:5173", "http://localhost:5173", "http://127.0.0.1:4173", "http://localhost:4173"],
    }),
  );

  app.get("/api/health", async (c) => {
    const tapinall = await probeTapinall();
    const llm = resolveRuntimeLlm();
    return c.json({
      ok: true,
      service: "marketscout-bridge",
      demoAvailable: true,
      defaultMaxCostUsd: DEFAULT_MAX_COST_USD,
      tapinall,
      llm: llm.status,
      compliance: COMPLIANCE_NOTICE,
    });
  });

  app.get("/api/catalog", (c) => {
    const mode = c.req.query("mode");
    const catalog = mode === "b2b" || mode === "b2c" ? listCatalog(mode) : listCatalog();
    return c.json({
      captured: "2026-12-24",
      source: "tapinall catalog get (CLI 0.1.7)",
      cacheDiscount: 0.75,
      tools: catalog,
      compliance: COMPLIANCE_POINTS,
    });
  });

  app.post("/api/estimate", async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const mode = body.mode === "b2c" ? "b2c" : "b2b";
    const maxCostUsd = Number(body.maxCostUsd ?? DEFAULT_MAX_COST_USD);
    const estimate = estimateRun(mode, {
      companyCount: Number(body.companyCount ?? 25),
      depth: body.depth === "deep" ? "deep" : "lean",
      queryCount: Number(body.queryCount ?? 3),
      includeBrandContext: body.includeBrandContext !== false,
    });
    return c.json({
      estimate,
      cap: evaluateSpendCap(estimate, maxCostUsd),
    });
  });

  app.post("/api/run/b2b", async (c) => {
    try {
      const body = (await c.req.json().catch(() => ({}))) as Partial<B2BQuery> & {
        demo?: boolean;
        llmProvider?: string;
        llmModel?: string;
      };
      const query = resolveB2BQuery(body);
      const result = await runB2B(query, {
        demo: Boolean(body.demo),
        llmProvider: body.llmProvider,
        llmModel: body.llmModel,
      });
      return c.json({
        result,
        rankmyseo: generateRankMySEOPlan(result),
      });
    } catch (error) {
      return errorResponse(c, error);
    }
  });

  app.post("/api/run/b2c", async (c) => {
    try {
      const body = (await c.req.json().catch(() => ({}))) as Partial<B2CQuery> & {
        demo?: boolean;
        llmProvider?: string;
        llmModel?: string;
      };
      const query = resolveB2CQuery(body);
      const result = await runB2C(query, {
        demo: Boolean(body.demo),
        llmProvider: body.llmProvider,
        llmModel: body.llmModel,
      });
      return c.json({
        result,
        rankmyseo: generateRankMySEOPlan(result),
      });
    } catch (error) {
      return errorResponse(c, error);
    }
  });

  app.post("/api/plan", async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as {
      mode?: "b2b" | "b2c";
      prompt?: string;
      geography?: string;
      demo?: boolean;
      llmProvider?: string;
      llmModel?: string;
    };
    const llm = resolveRuntimeLlm({
      provider: body.llmProvider,
      model: body.llmModel,
      demoMode: Boolean(body.demo),
    });
    const planned = await planResearchQueries({
      mode: body.mode === "b2c" ? "b2c" : "b2b",
      prompt: body.prompt ?? "",
      geography: body.geography,
      adapter: llm.adapter,
      status: llm.status,
    });
    return c.json(planned);
  });

  app.post("/api/export", async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as {
      result?: RunResult;
      format?: ExportFormat;
      verifiedSite?: string;
    };
    if (!body.result) {
      return c.json({ error: "Export requires a result payload." }, 400);
    }
    const format = body.format === "csv" || body.format === "md" ? body.format : "json";
    const content = exportRun(body.result, format, body.verifiedSite);
    const mime = format === "csv" ? "text/csv" : format === "md" ? "text/markdown" : "application/json";
    return c.body(content, 200, {
      "Content-Type": `${mime}; charset=utf-8`,
    });
  });

  app.get("/", (c) =>
    c.json({
      name: "MarketScout local bridge",
      endpoints: [
        "/api/health",
        "/api/catalog",
        "/api/estimate",
        "/api/plan",
        "/api/run/b2b",
        "/api/run/b2c",
        "/api/export",
      ],
    }),
  );

  return app;
}

function errorResponse(
  c: { json: (body: unknown, status?: number) => Response },
  error: unknown,
) {
  if (error instanceof SpendCapError) {
    return c.json({ error: error.message, cap: error.decision }, 402);
  }
  if (error instanceof TapinallError) {
    const status = error.code === "missing" || error.code === "unauthenticated" ? 503 : 502;
    return c.json({ error: error.message, code: error.code }, status);
  }
  const message = error instanceof Error ? error.message : "Unexpected bridge error.";
  return c.json({ error: message }, 500);
}

export type { ResearchMode };
