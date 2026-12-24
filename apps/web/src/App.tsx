import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  COMPLIANCE_NOTICE,
  COMPLIANCE_POINTS,
  DEFAULT_B2B_QUERY,
  DEFAULT_B2C_QUERY,
  demoB2BResult,
  demoB2CResult,
  formatUsd,
  generateRankMySEOPlan,
  type B2BQuery,
  type B2CQuery,
  type B2BRunResult,
  type B2CRunResult,
  type ExportFormat,
  type RankMySEOPlan,
  type ResearchMode,
  type LlmStatus,
  type RunResult,
} from "@marketscout/core";
import { API_BASE, DEMO_MODE, downloadText, exportLocal, localEstimate, runResearch } from "./lib";

const demoB2B = demoB2BResult();
const demoB2C = demoB2CResult();

export default function App() {
  const [mode, setMode] = useState<ResearchMode>("b2b");
  const [b2b, setB2b] = useState<B2BQuery>(DEFAULT_B2B_QUERY);
  const [b2c, setB2c] = useState<B2CQuery>(DEFAULT_B2C_QUERY);
  const [result, setResult] = useState<RunResult | null>(DEMO_MODE ? demoB2B : null);
  const [plan, setPlan] = useState<RankMySEOPlan | null>(
    DEMO_MODE ? generateRankMySEOPlan(demoB2B) : null,
  );
  const [query, setQuery] = useState("");
  const [minFit, setMinFit] = useState(0);
  const [sourceFilter, setSourceFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(!DEMO_MODE);
  const [llmStatus, setLlmStatus] = useState<LlmStatus>({
    mode: "deterministic",
    configured: false,
    label: "Deterministic mode",
    reason: DEMO_MODE
      ? "Demo Mode uses labeled fixtures and the local scorer. No LLM or Tapinall calls."
      : "No BYOK frontier model key is configured.",
  });

  useEffect(() => {
    if (DEMO_MODE) return;
    void fetch(`${API_BASE}/api/health`)
      .then(async (response) => {
        if (!response.ok) return;
        const payload = (await response.json()) as { llm?: LlmStatus };
        if (payload.llm) setLlmStatus(payload.llm);
      })
      .catch(() => {
        setLlmStatus({
          mode: "deterministic",
          configured: false,
          label: "Deterministic mode",
          reason: "Local bridge is offline. Start pnpm dev for BYOK Tapinall and optional LLM keys.",
        });
      });
  }, []);

  const { estimate, cap } = useMemo(() => localEstimate(mode, b2b, b2c), [mode, b2b, b2c]);

  async function onRun() {
    setBusy(true);
    setError(null);
    try {
      if (!cap.allowed) {
        throw new Error(cap.reason ?? "Estimate exceeds the spend cap.");
      }
      const next = await runResearch(mode, b2b, b2c);
      setResult(next.result);
      setPlan(next.rankmyseo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Run failed.");
    } finally {
      setBusy(false);
    }
  }

  function switchMode(next: ResearchMode) {
    setMode(next);
    setQuery("");
    if (DEMO_MODE) {
      const fixture = next === "b2b" ? demoB2B : demoB2C;
      setResult(fixture);
      setPlan(generateRankMySEOPlan(fixture));
    } else {
      setResult(null);
      setPlan(null);
    }
  }

  function onExport(format: ExportFormat) {
    if (!result) return;
    const content = exportLocal(result, format);
    const mime =
      format === "csv" ? "text/csv" : format === "md" ? "text/markdown" : "application/json";
    downloadText(`marketscout-${result.mode}.${format === "md" ? "md" : format}`, content, mime);
  }

  return (
    <div className="mx-auto min-h-screen max-w-[1280px] px-4 py-6 md:px-8">
      <header className="border-b border-[var(--color-rule)] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] tracking-[0.22em] text-[var(--color-copper)] uppercase">
              Open-source research workbench
            </p>
            <h1 className="font-display mt-1 text-4xl leading-none font-semibold tracking-tight md:text-5xl">
              MarketScout
            </h1>
            <p className="mt-2 max-w-xl text-[15px] text-[var(--color-ink-soft)]">
              Find B2B companies and decision-makers, or scout B2C buyer intent, with an upfront USD
              receipt before any Tapinall call.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 md:items-end">
            <ModeBadge />
            <IntelligenceBadge status={result?.intelligence?.label ? {
              mode: result.intelligence.mode,
              configured: result.intelligence.mode === "frontier",
              label: result.intelligence.label,
              provider: result.intelligence.provider,
              model: result.intelligence.model,
            } : llmStatus} />
            <button
              type="button"
              className="font-mono text-xs underline decoration-[var(--color-rule)] underline-offset-4"
              onClick={() => setShowGuide((value) => !value)}
            >
              {showGuide ? "Hide local BYOK guide" : "Local BYOK setup guide"}
            </button>
          </div>
        </div>
      </header>

      <p className="mt-4 border-l-2 border-[var(--color-forest)] pl-3 text-sm leading-relaxed text-[var(--color-ink-soft)]">
        {COMPLIANCE_NOTICE}
      </p>

      {showGuide ? <SetupGuide /> : null}

      <div className="mt-6 flex flex-wrap gap-2">
        <ModeButton active={mode === "b2b"} onClick={() => switchMode("b2b")}>
          B2B Company & Decision-Maker Finder
        </ModeButton>
        <ModeButton active={mode === "b2c"} onClick={() => switchMode("b2c")}>
          B2C Buyer-Intent & Community Scout
        </ModeButton>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <section className="space-y-5">
          {mode === "b2b" ? (
            <B2BForm value={b2b} onChange={setB2b} />
          ) : (
            <B2CForm value={b2c} onChange={setB2c} />
          )}
          <Estimator
            estimate={estimate}
            capAllowed={cap.allowed}
            capReason={cap.reason}
            maxCost={mode === "b2b" ? b2b.maxCostUsd : b2c.maxCostUsd}
            onMaxCost={(value) =>
              mode === "b2b"
                ? setB2b((current) => ({ ...current, maxCostUsd: value }))
                : setB2c((current) => ({ ...current, maxCostUsd: value }))
            }
          />
          <button
            type="button"
            onClick={() => void onRun()}
            disabled={busy || !cap.allowed}
            className="w-full bg-[var(--color-ink)] px-4 py-3 text-sm font-semibold tracking-wide text-[var(--color-paper)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? "Running…" : DEMO_MODE ? "Load demo research · $0.00" : "Run research"}
          </button>
          {error ? <p className="text-sm text-[var(--color-copper)]">{error}</p> : null}
        </section>

        <section className="space-y-5">
          <ResultsToolbar
            result={result}
            query={query}
            onQuery={setQuery}
            minFit={minFit}
            onMinFit={setMinFit}
            sourceFilter={sourceFilter}
            onSourceFilter={setSourceFilter}
            onExport={onExport}
          />
          {result?.mode === "b2b" ? (
            <B2BResults result={result} query={query} minFit={minFit} />
          ) : null}
          {result?.mode === "b2c" ? (
            <B2CResults result={result} query={query} sourceFilter={sourceFilter} />
          ) : null}
          {!result ? (
            <EmptyState demo={DEMO_MODE} />
          ) : null}
          {plan ? <RankMySEOPanel plan={plan} /> : null}
        </section>
      </div>

      <footer className="mt-10 border-t border-[var(--color-rule)] pt-4 text-xs leading-relaxed text-[var(--color-ink-soft)]">
        MIT licensed. Demo fixtures are labeled and spend $0.00. Live BYOK runs bill your own
        Tapinall balance. RankMySEO site checks require verify_site on a domain you control.
        <ul className="mt-2 list-disc pl-4">
          {COMPLIANCE_POINTS.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </footer>
    </div>
  );
}

function IntelligenceBadge({ status }: { status: LlmStatus }) {
  return (
    <div className="border border-[var(--color-rule)] px-3 py-1 font-mono text-[11px] tracking-wide">
      {status.label}
    </div>
  );
}

function ModeBadge() {
  return (
    <div
      className={`border px-3 py-1 font-mono text-[11px] tracking-wide uppercase ${
        DEMO_MODE
          ? "border-[var(--color-gold)] bg-[#f6edd6] text-[var(--color-ink)]"
          : "border-[var(--color-forest)] bg-[#e4efe8] text-[var(--color-forest)]"
      }`}
    >
      {DEMO_MODE ? "Demo Mode · static fixtures · $0.00" : "Local BYOK Mode · your Tapinall token"}
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`border px-3 py-2 text-left text-sm ${
        active
          ? "border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-paper)]"
          : "border-[var(--color-rule)] bg-transparent"
      }`}
    >
      {children}
    </button>
  );
}

function SetupGuide() {
  return (
    <aside className="mt-4 border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-4 text-sm leading-relaxed">
      <h2 className="font-display text-xl">Local BYOK setup</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>
          Install the Tapinall CLI from{" "}
          <a className="underline" href="https://tapinall.com">
            tapinall.com
          </a>{" "}
          and run <code className="font-mono">tapinall login</code>, or set{" "}
          <code className="font-mono">TAPINALL_TOKEN</code> in a local env file.
        </li>
        <li>
          From the repo root: <code className="font-mono">pnpm install && pnpm dev</code>. The Hono
          bridge listens on <code className="font-mono">127.0.0.1:8787</code>.
        </li>
        <li>
          Keep <code className="font-mono">VITE_DEMO_MODE=false</code> for live BYOK. The public
          static demo uses fixtures only and never needs a token.
        </li>
        <li>Set a per-run spend cap before you click Run. Default is $0.50.</li>
        <li>
          Optional frontier LLM keys stay on the local bridge in <code className="font-mono">.env.local</code>:
          <code className="font-mono"> ANTHROPIC_API_KEY</code>,
          <code className="font-mono"> OPENAI_API_KEY</code>,
          <code className="font-mono"> GEMINI_API_KEY</code>, or
          <code className="font-mono"> OPENAI_COMPAT_BASE_URL</code> +
          <code className="font-mono"> OPENAI_COMPAT_API_KEY</code> (OpenRouter, Kenari, and similar).
          Set <code className="font-mono">LLM_MODEL</code> to override the default model. Without a key,
          MarketScout stays in Deterministic mode.
        </li>
      </ol>
    </aside>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="font-mono text-[11px] tracking-[0.16em] text-[var(--color-ink-soft)] uppercase">
        {label}
      </span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

const inputClass =
  "w-full border border-[var(--color-rule)] bg-[#f7f1e4] px-3 py-2 text-sm outline-none focus:border-[var(--color-ink)]";

function B2BForm({ value, onChange }: { value: B2BQuery; onChange: (next: B2BQuery) => void }) {
  return (
    <div className="space-y-3 border border-[var(--color-rule)] p-4">
      <h2 className="font-display text-2xl">B2B brief</h2>
      <Field label="Product">
        <textarea
          className={inputClass}
          rows={2}
          value={value.product}
          onChange={(event) => onChange({ ...value, product: event.target.value })}
        />
      </Field>
      <Field label="ICP">
        <input
          className={inputClass}
          value={value.icp}
          onChange={(event) => onChange({ ...value, icp: event.target.value })}
        />
      </Field>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Geography">
          <input
            className={inputClass}
            value={value.geography}
            onChange={(event) => onChange({ ...value, geography: event.target.value })}
          />
        </Field>
        <Field label="Company count">
          <input
            className={inputClass}
            type="number"
            min={1}
            max={100}
            value={value.companyCount}
            onChange={(event) => onChange({ ...value, companyCount: Number(event.target.value) })}
          />
        </Field>
      </div>
      <Field label="Depth">
        <select
          className={inputClass}
          value={value.depth}
          onChange={(event) =>
            onChange({ ...value, depth: event.target.value === "deep" ? "deep" : "lean" })
          }
        >
          <option value="lean">Lean — enrich, people, work email</option>
          <option value="deep">Deep — adds LinkedIn, SEO, Meta ads</option>
        </select>
      </Field>
    </div>
  );
}

function B2CForm({ value, onChange }: { value: B2CQuery; onChange: (next: B2CQuery) => void }) {
  return (
    <div className="space-y-3 border border-[var(--color-rule)] p-4">
      <h2 className="font-display text-2xl">B2C brief</h2>
      <Field label="Product">
        <textarea
          className={inputClass}
          rows={2}
          value={value.product}
          onChange={(event) => onChange({ ...value, product: event.target.value })}
        />
      </Field>
      <Field label="Audience">
        <input
          className={inputClass}
          value={value.audience}
          onChange={(event) => onChange({ ...value, audience: event.target.value })}
        />
      </Field>
      <Field label="Buyer-intent keywords">
        <input
          className={inputClass}
          value={value.keywords.join(", ")}
          onChange={(event) =>
            onChange({
              ...value,
              keywords: event.target.value
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean),
            })
          }
        />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={value.includeBrandContext}
          onChange={(event) => onChange({ ...value, includeBrandContext: event.target.checked })}
        />
        Include competitor brand and Meta ads context
      </label>
    </div>
  );
}

function Estimator({
  estimate,
  capAllowed,
  capReason,
  maxCost,
  onMaxCost,
}: {
  estimate: ReturnType<typeof localEstimate>["estimate"];
  capAllowed: boolean;
  capReason?: string;
  maxCost: number;
  onMaxCost: (value: number) => void;
}) {
  return (
    <div className="border border-[var(--color-ink)] bg-[#f7f1e4] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl">Cost estimator</h2>
        <span className="font-mono text-[11px] tracking-widest uppercase">ESTIMATE</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-sm">
        <Receipt label="Cold" value={formatUsd(estimate.coldUsd)} />
        <Receipt label="Cached −75%" value={formatUsd(estimate.cachedUsd)} />
        <Receipt label="Cap" value={formatUsd(maxCost)} />
      </div>
      <label className="mt-3 block text-sm">
        Per-run spend cap (USD)
        <input
          className={`${inputClass} mt-1`}
          type="number"
          min={0}
          step={0.05}
          value={maxCost}
          onChange={(event) => onMaxCost(Number(event.target.value))}
        />
      </label>
      <ul className="mt-3 max-h-48 space-y-1 overflow-auto font-mono text-[11px] leading-relaxed">
        {estimate.lines.map((line) => (
          <li key={line.toolId} className="flex justify-between gap-3 border-b border-[var(--color-rule)] py-1">
            <span>{line.toolId}</span>
            <span>
              {line.calls} × {formatUsd(line.unitPriceUsd)} = {formatUsd(line.coldUsd)}
            </span>
          </li>
        ))}
      </ul>
      <p className={`mt-3 text-sm ${capAllowed ? "text-[var(--color-forest)]" : "text-[var(--color-copper)]"}`}>
        {capAllowed
          ? "Cold estimate is within the cap. Cache hits are not guaranteed, so the cap uses the cold total."
          : capReason}
      </p>
    </div>
  );
}

function Receipt({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-[var(--color-rule)] p-2">
      <div className="text-[10px] tracking-widest text-[var(--color-ink-soft)] uppercase">{label}</div>
      <div className="mt-1 text-base">{value}</div>
    </div>
  );
}

function ResultsToolbar({
  result,
  query,
  onQuery,
  minFit,
  onMinFit,
  sourceFilter,
  onSourceFilter,
  onExport,
}: {
  result: RunResult | null;
  query: string;
  onQuery: (value: string) => void;
  minFit: number;
  onMinFit: (value: number) => void;
  sourceFilter: string;
  onSourceFilter: (value: string) => void;
  onExport: (format: ExportFormat) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2 border border-[var(--color-rule)] p-3">
      <Field label="Search results">
        <input
          className={inputClass}
          value={query}
          placeholder="Company, domain, handle, or thread"
          onChange={(event) => onQuery(event.target.value)}
        />
      </Field>
      {result?.mode !== "b2c" ? (
        <Field label="Min ICP fit">
          <input
            className={inputClass}
            type="number"
            min={0}
            max={100}
            value={minFit}
            onChange={(event) => onMinFit(Number(event.target.value))}
          />
        </Field>
      ) : (
        <Field label="Source">
          <select
            className={inputClass}
            value={sourceFilter}
            onChange={(event) => onSourceFilter(event.target.value)}
          >
            <option value="all">All sources</option>
            <option value="reddit">Reddit</option>
            <option value="x">X</option>
            <option value="tiktok">TikTok</option>
            <option value="youtube">YouTube</option>
            <option value="reviews">Reviews</option>
          </select>
        </Field>
      )}
      <div className="ml-auto flex gap-2">
        {(["csv", "json", "md"] as const).map((format) => (
          <button
            key={format}
            type="button"
            disabled={!result}
            onClick={() => onExport(format)}
            className="border border-[var(--color-ink)] px-3 py-2 font-mono text-xs uppercase disabled:opacity-40"
          >
            {format}
          </button>
        ))}
      </div>
    </div>
  );
}

function B2BResults({
  result,
  query,
  minFit,
}: {
  result: B2BRunResult;
  query: string;
  minFit: number;
}) {
  const needle = query.toLowerCase();
  const rows = result.prospects.filter((prospect) => {
    const hay = `${prospect.company} ${prospect.domain} ${prospect.industry} ${prospect.location}`.toLowerCase();
    return prospect.icpFit >= minFit && (!needle || hay.includes(needle));
  });

  return (
    <div className="space-y-3">
      {result.fixtureLabel ? (
        <p className="font-mono text-[11px] tracking-wide text-[var(--color-copper)] uppercase">
          {result.fixtureLabel}
        </p>
      ) : null}
      {result.intelligence?.queryPlan ? (
        <QueryPlanCard summary={result.intelligence.queryPlan.summary} queries={result.intelligence.queryPlan.tapinallQueries} />
      ) : null}
      {rows.map((prospect) => {
        const angle = result.intelligence?.outreachAngles?.find((item) => item.domain === prospect.domain);
        return (
        <article key={prospect.id} className="border border-[var(--color-rule)] bg-[#f7f1e4] p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-2xl leading-none">{prospect.company}</h3>
              <p className="mt-1 font-mono text-xs text-[var(--color-ink-soft)]">{prospect.domain}</p>
            </div>
            <div className="font-mono text-sm">ICP {prospect.icpFit}</div>
          </div>
          <p className="mt-2 text-sm text-[var(--color-ink-soft)]">{prospect.description}</p>
          <div className="mt-3 flex flex-wrap gap-1">
            {prospect.signals.map((signal) => (
              <span key={signal} className="border border-[var(--color-rule)] px-2 py-0.5 font-mono text-[11px]">
                {signal}
              </span>
            ))}
          </div>
          <ul className="mt-3 space-y-1 text-sm">
            {prospect.decisionMakers.map((maker) => (
              <li key={maker.name}>
                {maker.name} · {maker.title}
                {maker.workEmail ? ` · ${maker.workEmail}` : ""}
                {maker.emailStatus ? ` · ${maker.emailStatus}` : ""}
              </li>
            ))}
          </ul>
          {angle ? (
            <p className="mt-3 text-sm">
              <span className="font-medium">Outreach angle:</span> {angle.angle}{" "}
              <span className="font-mono text-xs text-[var(--color-ink-soft)]">{angle.rankmyseoHook}</span>
            </p>
          ) : null}
        </article>
        );
      })}
    </div>
  );
}

function B2CResults({
  result,
  query,
  sourceFilter,
}: {
  result: B2CRunResult;
  query: string;
  sourceFilter: string;
}) {
  const needle = query.toLowerCase();
  const threads = result.threads.filter((thread) => {
    const hay = `${thread.title} ${thread.excerpt} ${thread.authorHandle}`.toLowerCase();
    return (sourceFilter === "all" || thread.source === sourceFilter) && (!needle || hay.includes(needle));
  });

  return (
    <div className="space-y-4">
      {result.fixtureLabel ? (
        <p className="font-mono text-[11px] tracking-wide text-[var(--color-copper)] uppercase">
          {result.fixtureLabel}
        </p>
      ) : null}
      {result.intelligence?.queryPlan ? (
        <QueryPlanCard summary={result.intelligence.queryPlan.summary} queries={result.intelligence.queryPlan.tapinallQueries} />
      ) : null}
      {result.intelligence?.keywordPhrases?.length ? (
        <div className="border border-[var(--color-rule)] p-3">
          <h2 className="font-display text-xl">RankMySEO keyword phrases</h2>
          <div className="mt-2 flex flex-wrap gap-1">
            {result.intelligence.keywordPhrases.map((phrase) => (
              <span key={phrase} className="border border-[var(--color-rule)] px-2 py-0.5 font-mono text-[11px]">
                {phrase}
              </span>
            ))}
          </div>
        </div>
      ) : null}
      <div>
        <h2 className="font-display text-2xl">Pain-point clusters</h2>
        <div className="mt-2 grid gap-2 md:grid-cols-2">
          {result.clusters.map((cluster) => (
            <div key={cluster.id} className="border border-[var(--color-rule)] p-3">
              <div className="font-medium">{cluster.label}</div>
              <div className="mt-1 font-mono text-[11px] text-[var(--color-ink-soft)]">
                {cluster.mentionCount} mentions · {cluster.sources.join(", ")}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <h2 className="font-display text-2xl">Buyer-intent threads</h2>
        {threads.map((thread) => (
          <article key={thread.id} className="border border-[var(--color-rule)] bg-[#f7f1e4] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-[var(--color-ink)] px-2 py-0.5 font-mono text-[10px] tracking-widest text-[var(--color-paper)] uppercase">
                {thread.source}
              </span>
              <span className="font-mono text-xs">{thread.authorHandle}</span>
              <span className="ml-auto font-mono text-xs">intent {thread.intentScore}</span>
            </div>
            <h3 className="mt-2 text-lg font-semibold">{thread.title}</h3>
            <p className="mt-1 text-sm text-[var(--color-ink-soft)]">{thread.excerpt}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

function RankMySEOPanel({ plan }: { plan: RankMySEOPlan }) {
  return (
    <section id="rankmyseo" className="border border-[var(--color-forest)] bg-[#e7efe9] p-4">
      <p className="font-mono text-[11px] tracking-[0.18em] text-[var(--color-forest)] uppercase">
        Next step in RankMySEO
      </p>
      <h2 className="font-display mt-1 text-2xl">{plan.headline}</h2>
      <p className="mt-2 text-sm leading-relaxed">{plan.verifySiteNotice}</p>
      <div className="mt-4 space-y-3">
        {plan.actions.map((action) => (
          <article key={action.id} className="border border-[#c5d5cb] bg-[#f4faf6] p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold">{action.title}</h3>
              <span className="font-mono text-[11px]">
                {action.tool} · {action.plan}
              </span>
            </div>
            <p className="mt-1 text-sm text-[var(--color-ink-soft)]">{action.detail}</p>
          </article>
        ))}
      </div>
      <div className="mt-4 border border-[#c5d5cb] bg-[#f4faf6] p-3">
        <h3 className="font-semibold">{plan.onboarding.title}</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
          {plan.onboarding.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <a className="mt-2 inline-block text-sm underline" href={plan.onboarding.href}>
          {plan.onboarding.href}
        </a>
      </div>
      <pre className="mt-3 overflow-auto whitespace-pre-wrap break-words bg-[var(--color-ink)] p-3 font-mono text-[11px] leading-relaxed text-[var(--color-paper)]">
        {plan.mcpPrompt}
      </pre>
    </section>
  );
}

function QueryPlanCard({
  summary,
  queries,
}: {
  summary: string;
  queries: Array<{ toolId: string; purpose: string; query: string }>;
}) {
  return (
    <div className="border border-[var(--color-rule)] p-3">
      <h2 className="font-display text-xl">Query plan</h2>
      <p className="mt-1 text-sm text-[var(--color-ink-soft)]">{summary}</p>
      <ul className="mt-2 space-y-1 font-mono text-[11px]">
        {queries.map((query) => (
          <li key={`${query.toolId}-${query.query}`}>
            {query.toolId} · {query.purpose}
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyState({ demo }: { demo: boolean }) {
  return (
    <div className="border border-dashed border-[var(--color-rule)] p-8 text-sm text-[var(--color-ink-soft)]">
      {demo
        ? "Demo fixtures load with the workbench. Switch modes to inspect the other sample run."
        : "Run a local BYOK search to populate results. The estimator stays visible so you can set a cap first."}
    </div>
  );
}
