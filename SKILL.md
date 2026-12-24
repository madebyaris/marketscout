# MarketScout

Use this skill when the user wants B2B company and decision-maker discovery, B2C buyer-intent and community research, an upfront Tapinall USD estimate, or a RankMySEO next-step handoff.

MarketScout is a research and qualification workbench. It is not an outreach, spam, or DM tool.

## When to use

- Find companies that match an ICP, then public decision-makers and work emails.
- Mine public Reddit, X, TikTok, YouTube, and review threads for buyer-intent language.
- Quote a per-run USD estimate and refuse work that exceeds the spend cap.
- Hand discovered domains or pain-point phrases to RankMySEO without claiming stranger domains can be verified as the user's sites.

## Intelligence layer

- If no BYOK LLM key is configured, or the run is `--demo`, use Deterministic mode.
- Supported providers: Anthropic (`ANTHROPIC_API_KEY`), OpenAI (`OPENAI_API_KEY`), Gemini (`GEMINI_API_KEY`), and OpenAI-compatible endpoints (`OPENAI_COMPAT_BASE_URL` + `OPENAI_COMPAT_API_KEY`, including OpenRouter and Kenari).
- `LLM_MODEL`, `--llm-provider`, and `--llm-model` override the default model.
- When configured, use the model for query planning, B2B ICP scoring and RankMySEO outreach angles, and B2C clustering plus keyword / content / AI-visibility phrases.
- Never send API keys to the browser. Never call a live LLM or paid Tapinall tool during tests.

## Spend rules

- Default per-run cap: `$0.50`.
- Always estimate first with verified Tapinall unit prices. Cached calls are −75%, but cache hits are not guaranteed. Cap checks use the cold estimate.
- Never call paid `tapinall call` tools until the human confirms the estimate and cap.
- Prefer `--demo` or static fixtures when the user only wants to inspect the workflow.
- Pass `--idempotency-key` on live Tapinall calls.

## Compliance

- Indonesia UU PDP No. 27/2022 and GDPR/ePrivacy apply.
- B2B: public corporate/work emails and public professional profiles only.
- B2C: aggregated pain points, public URLs, and public handles only.
- Do not look up personal emails or phone numbers.
- Do not send email, DMs, or bulk outreach. Export for human review.

## Workflow

1. Decide B2B or B2C.
2. Collect product, ICP or audience, geography, and cap.
3. Run `marketscout estimate --max-cost 0.50` or the workbench estimator.
4. If the cold estimate exceeds the cap, stop and reduce scope.
5. Run `marketscout b2b --demo` or `marketscout b2c --demo` for a $0 walkthrough, or a live BYOK run after confirmation.
6. Export CSV, JSON, or Markdown.
7. Generate RankMySEO next steps:
   - B2B: `agent_readiness` on public prospect URLs; `add_competitor` + `keyword_gap` / `competitor_traffic` / `local_scorecard` on the user's **verified** site; share a free 100-page audit link.
   - B2C: `add_keyword` (Free: 4 keywords), `content_ideas` and `track_ai` on Starter+.
   - RankMySEO requires `verify_site`. Never promise to add unverified stranger domains as the user's sites.
   - RankMySEO Free MCP onboarding is email + 6-digit code, no card: https://rankmyseo.com/mcp

## CLI

```bash
marketscout estimate --max-cost 0.50
marketscout b2b --demo --format md --max-cost 0.50
marketscout b2c --demo --format json --out b2c.json
marketscout b2b --llm-provider anthropic --llm-model claude-sonnet-4-5 --max-cost 0.50
```

Live BYOK needs the local `tapinall` CLI and `TAPINALL_TOKEN` or `tapinall login`.

## Workbench

```bash
pnpm install
pnpm dev                 # local BYOK UI + Hono bridge
pnpm dev:demo            # static demo UI, $0.00
```

See `skills/marketscout/SKILL.md` for the installable skill copy.
