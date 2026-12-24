# MarketScout

Use this skill when the user wants B2B company and decision-maker discovery, B2C buyer-intent and community research, an upfront Tapinall USD estimate, or a RankMySEO next-step handoff.

MarketScout is a research and qualification workbench. It is not an outreach, spam, or DM tool.

## Install

Copy this folder into the agent skills directory used by Claude Code, Cursor, Codex, or OpenClaw, or point the host at the repository `SKILL.md`.

## When to use

- Find companies that match an ICP, then public decision-makers and work emails.
- Mine public Reddit, X, TikTok, YouTube, and review threads for buyer-intent language.
- Quote a per-run USD estimate and refuse work that exceeds the spend cap.
- Hand discovered domains or pain-point phrases to RankMySEO without claiming stranger domains can be verified as the user's sites.

## Intelligence layer

- Default is Deterministic mode: local ICP scoring, pain-point clustering, and query planning.
- Optional BYOK providers: Anthropic, OpenAI, Gemini, or any OpenAI-compatible endpoint such as OpenRouter or Kenari.
- Configure keys only in the local environment. Never hardcode or commit them.
- CLI flags: `--llm-provider` and `--llm-model`.
- When a frontier model is configured, use it for query planning, B2B fit scoring and outreach-angle synthesis, and B2C clustering plus RankMySEO phrase extraction.
- If the model call fails, fall back to Deterministic mode and say so.

## Spend rules

- Default per-run cap: `$0.50`.
- Always estimate first with verified Tapinall unit prices. Cached calls are −75%, but cache hits are not guaranteed. Cap checks use the cold estimate.
- Never call paid `tapinall call` tools until the human confirms the estimate and cap.
- Prefer `--demo` or static fixtures when the user only wants to inspect the workflow.
- Pass `--idempotency-key` on live Tapinall calls.
- If `tapinall` is missing, tell the human to install it from https://tapinall.com and run `tapinall login`. Do not invent a REST fallback.

## Compliance

- Indonesia UU PDP No. 27/2022 and GDPR/ePrivacy apply.
- B2B: public corporate/work emails and public professional profiles only.
- B2C: aggregated pain points, public URLs, and public handles only.
- Do not look up personal emails or phone numbers. Tools such as `tap.people.phone.find` and `tap.people.email.find.personal` are blocked.
- Do not send email, DMs, or bulk outreach. Export for human review.

## B2B workflow

1. Confirm product, ICP, geography, titles, company count, and `--max-cost` (default `0.50`).
2. Estimate the lean or deep run. Lean 25-company cold estimate is about `$0.2075`; deep is about `$0.3743`.
3. If the estimate exceeds the cap, stop.
4. Free preview first when live: `companyenrich.companies.search.preview`.
5. Enrich with `tap.companies.enrich`, free `tomba.companies.tech_stack`, `tap.companies.jobs`, `crawl4ai.people.search`, `tap.people.email.find`, and `tap.people.email.verify`.
6. Export CSV / JSON / Markdown for human review.

## B2C workflow

1. Confirm product, audience, buyer-intent keywords, and cap.
2. Search public threads with `tap.reddit.search.posts`, `tap.x.search.posts`, `tap.tiktok.search.videos`, and `tap.youtube.search.videos`.
3. Mine comments and public reviews. Keep public handles and aggregated pain points only.
4. Cluster recurring phrases. A 25-lead discovery estimate with brand context is about `$0.1009` cold.

## RankMySEO handoff

RankMySEO requires `verify_site` (DNS or file) before site checks. Never promise to add stranger or prospect domains as the user's verified sites.

- B2B discovered domains → `agent_readiness` on public URLs; `add_competitor` plus `keyword_gap` / `competitor_traffic` / `local_scorecard` on the user's verified site; human-reviewed SEO pitch angles; shareable free 100-page audit link.
- B2C pain-point queries → `add_keyword` on the user's verified site (Free tracks 4 keywords); `content_ideas` and `track_ai` (ChatGPT/Gemini) on Starter+.
- Free RankMySEO MCP onboarding is email + 6-digit code, no card: https://rankmyseo.com/mcp

## Commands

```bash
marketscout estimate --max-cost 0.50
marketscout b2b --demo --format md --max-cost 0.50
marketscout b2c --demo --format csv --out leads.csv
```

Demo mode spends `$0.00`. Live mode bills the human's Tapinall balance.
