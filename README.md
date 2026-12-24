# MarketScout

Open-source B2B and B2C customer discovery workbench. Bring your own Tapinall token, see the USD receipt before a run, and hand the findings to RankMySEO without pretending stranger domains can be verified as yours.

MarketScout is MIT licensed. It is a research and qualification tool. It does not send email, DMs, or bulk outreach.

## What you get

- **B2B Company & Decision-Maker Finder** — company preview, enrichment, public decision-makers, work-email find and verify.
- **B2C Buyer-Intent & Community Scout** — Reddit, X, TikTok, YouTube, and public reviews, clustered into pain points and public handles.
- **Upfront cost estimator** — verified Tapinall tool IDs, cold estimate, 75% cache-hit estimate, per-tool breakdown, and a per-run spend cap (default `$0.50`).
- **Local BYOK bridge** — Hono API that shells out to the `tapinall` CLI with argument arrays, timeouts, and no shell interpolation.
- **CLI + agent skill** — `marketscout estimate|b2b|b2c` and `SKILL.md` for Claude Code, Cursor, Codex, and OpenClaw.
- **BYOK frontier intelligence** — optional Claude, OpenAI, Gemini, or OpenAI-compatible models for query planning, ICP scoring, clustering, and RankMySEO phrase extraction. Without a key, MarketScout stays in Deterministic mode.
- **Static demo** — `VITE_DEMO_MODE=true` serves labeled fixtures with `$0.00` API spend and no backend.

## Demo Mode

The public preview is a static Vite build. It never reads a Tapinall token and never calls paid tools.

```bash
pnpm install
VITE_DEMO_MODE=true pnpm --filter @marketscout/web build
pnpm --filter @marketscout/web preview
```

Or during development:

```bash
pnpm dev:demo
```

Demo fixtures are labeled `DEMO FIXTURE` and use `.example` domains, fictional people, and public-style handles.

## Local BYOK quickstart

1. Install the Tapinall CLI from [tapinall.com](https://tapinall.com).
2. Sign in and store a project token:

```bash
tapinall login
# or
export TAPINALL_TOKEN=tap_your_token_here
```

3. Copy `.env.example` to a local env file if you want. Never commit real tokens.
4. Start the workbench and bridge:

```bash
pnpm install
pnpm dev
```

- Web UI: http://127.0.0.1:5173
- Hono bridge: http://127.0.0.1:8787

Live runs bill **your** Tapinall balance. MarketScout refuses a run when the cold estimate exceeds the cap.

Optional BYOK LLM keys belong in `.env.local` for the Hono bridge, never in the browser bundle:

```bash
# Pick one provider. Leave all blank for Deterministic mode.
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
GEMINI_API_KEY=
OPENAI_COMPAT_BASE_URL=https://openrouter.ai/api/v1
OPENAI_COMPAT_API_KEY=
LLM_MODEL=
```

When a key is present, the workbench and CLI show `Frontier LLM: <provider>/<model>`. Demo Mode and missing keys show `Deterministic mode`. Tests mock every LLM adapter and spend `$0.00`.

## CLI

```bash
pnpm --filter @marketscout/cli build
pnpm --filter @marketscout/cli exec marketscout estimate --max-cost 0.50
pnpm --filter @marketscout/cli exec marketscout b2b --demo --format md --max-cost 0.50
pnpm --filter @marketscout/cli exec marketscout b2c --demo --format json --out b2c.json
```

Flags: `--demo`, `--max-cost 0.50`, `--format json|csv|md`, `--out <file>`, `--depth lean|deep`, `--count`, `--queries`, `--llm-provider`, `--llm-model`.

## Agent skill

Installable copies:

- [`SKILL.md`](./SKILL.md)
- [`skills/marketscout/SKILL.md`](./skills/marketscout/SKILL.md)

The skill covers B2B/B2C discovery, spend caps, compliance rules, and the RankMySEO MCP handoff.

## Architecture

```
apps/web          Vite + React + TypeScript + Tailwind workbench
apps/server       Hono local BYOK bridge
packages/core     Catalog, estimator, spend cap, planners, exporters, fixtures
packages/cli      marketscout CLI
skills/marketscout  Agent skill
```

The web app can run as a static demo with no server. Local BYOK mode talks to:

- `GET /api/health`
- `GET /api/catalog`
- `POST /api/estimate`
- `POST /api/run/b2b`
- `POST /api/run/b2c`
- `POST /api/plan`
- `POST /api/export`

`vercel.json` builds the static demo with `VITE_DEMO_MODE=true`. This repository does not deploy itself.

## RankMySEO workflow

Stage 1 is discovery in MarketScout. Stage 2 is ongoing SEO and AI-visibility tracking in [RankMySEO](https://rankmyseo.com).

RankMySEO requires `verify_site` (DNS record or file upload) before site checks. MarketScout never promises to add stranger or prospect domains as your verified sites.

**B2B:** run `agent_readiness` on public prospect URLs, add rivals as competitors on **your** verified site, then use `keyword_gap`, `competitor_traffic`, or `local_scorecard`. Share a free 100-page audit link so a prospect can verify their own domain.

**B2C:** take clustered buyer phrases to `add_keyword` on your verified site (Free tracks 4 keywords). Starter+ adds `content_ideas` and `track_ai` for ChatGPT and Gemini visibility.

RankMySEO Free MCP onboarding is email + 6-digit code, no card: [rankmyseo.com/mcp](https://rankmyseo.com/mcp).

## Compliance

Aligned with Indonesia **UU PDP No. 27/2022** and **GDPR / ePrivacy**:

- B2B enrichment is limited to public corporate/work emails and public professional profiles.
- Personal email and phone lookup tools are blocked from default workflows.
- B2C mode keeps aggregated pain points, public community URLs, and public handles only.
- No automated spam or outreach blaster. Humans review exports before any contact.
- Purpose limitation and opt-out still apply if you later contact a business.

## Cost model

Prices below are **ESTIMATE** totals from Tapinall `catalog get` captures on 24 Dec 2026. Cached calls are −75%. Cap checks use the cold total.

| Run | Cold | Cached −75% |
| --- | ---: | ---: |
| Lean B2B, 25 companies | `$0.2075` | `$0.0519` |
| Deep B2B, 25 companies | `$0.3743` | `$0.0936` |
| B2C discovery with brand context | `$0.1009` | `$0.0252` |

`tap.companies.search` is listed as partial: `catalog get` could not be read during capture, so v1 uses the free CompanyEnrich preview plus verified paid tools.

## Security

- Commit `.env.example` only. `.gitignore` ignores `.env*`.
- The hosted demo must keep `VITE_DEMO_MODE=true` and must not embed tokens.
- The bridge binds to localhost by default.
- Tests mock the `tapinall` subprocess. They do not call paid Tapinall endpoints.

## Develop

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm build:demo
pnpm secrets:check
```

## License

MIT. See [LICENSE](./LICENSE).
