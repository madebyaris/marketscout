import type { B2BRunResult, B2CRunResult, RankMySEOPlan, RunResult } from "./types.js";

const VERIFY_NOTICE =
  "RankMySEO requires verify_site (DNS record or file upload) before site checks run. MarketScout never promises to add stranger or prospect domains as your verified sites. Use prospect domains as competitor or agent-readiness research, and run keyword / AI-visibility tracking on a site you control and have verified.";

const ONBOARDING = {
  title: "Connect RankMySEO MCP — free, no card",
  steps: [
    "Open rankmyseo.com/mcp and start Free onboarding.",
    "Enter your email and the 6-digit verification code. No credit card and no OAuth screen.",
    "Add the site you own, then complete verify_site with the DNS record or file RankMySEO gives you.",
    "Free includes 1 site, 4 tracked keywords, 100 audit pages, and weekly rank checks.",
  ],
  href: "https://rankmyseo.com/mcp",
};

export function generateRankMySEOPlan(result: RunResult, verifiedSite = "yourdomain.com"): RankMySEOPlan {
  return result.mode === "b2b"
    ? planB2B(result, verifiedSite)
    : planB2C(result, verifiedSite);
}

function planB2B(result: B2BRunResult, verifiedSite: string): RankMySEOPlan {
  const domains = result.prospects.map((prospect) => prospect.domain).filter(Boolean).slice(0, 8);
  const top = domains[0] ?? "prospect.example";
  const actions = [
    {
      id: "agent-readiness",
      title: "Check prospect agent readiness",
      tool: "agent_readiness",
      plan: "Any" as const,
      detail:
        "Scan robots.txt, AI crawler rules, sitemap, llms.txt, and well-known manifests on public prospect URLs. This is a research check, not a claim that you own those domains.",
      prompt: `Use RankMySEO agent_readiness on these public prospect URLs and list concrete outreach hooks: ${domains.join(", ")}`,
    },
    {
      id: "add-competitor",
      title: "Add rivals as competitors on your verified site",
      tool: "add_competitor",
      plan: "Free" as const,
      detail: `Add top prospect or rival domains as competitors of ${verifiedSite} after you verify that site. Free includes 1 competitor slot; paid plans add more. This does not verify the prospect domain as yours.`,
      prompt: `On my verified site ${verifiedSite}, add_competitor for ${top}, then run keyword_gap and competitor_traffic.`,
    },
    {
      id: "keyword-gap",
      title: "Keyword gap and competitor traffic",
      tool: "keyword_gap",
      plan: "Starter+" as const,
      detail:
        "keyword_gap and competitor_traffic compare your verified site with saved competitors. They need a verified site you control.",
      prompt: `For ${verifiedSite}, run keyword_gap against ${top} and summarize keywords they rank for that I do not.`,
    },
    {
      id: "local-scorecard",
      title: "Local scorecard",
      tool: "local_scorecard",
      plan: "Free" as const,
      detail:
        "Compare Google Maps rating, claimed status, and reviews for your verified business against a local rival. Free compares 1 rival.",
      prompt: `Run local_scorecard for ${verifiedSite} and compare it with ${top} if that business is local.`,
    },
    {
      id: "pitch-angles",
      title: "SEO outreach pitch angles",
      tool: "agent_readiness",
      plan: "Any" as const,
      detail:
        "Turn readiness gaps into a human-reviewed pitch: missing llms.txt, blocked AI crawlers, thin titles, or absent sitemap. MarketScout does not send the pitch.",
      prompt: `Draft three non-spammy outreach angles for ${top} using only public agent_readiness findings. Do not send any message.`,
    },
    {
      id: "free-audit",
      title: "Share a free 100-page audit link",
      tool: "check_site",
      plan: "Free" as const,
      detail:
        "Invite a prospect to run their own free RankMySEO audit on a domain they control. Free covers 100 audit pages. You cannot verify their domain for them.",
      prompt: `Share https://rankmyseo.com with ${top} so they can start a free 100-page audit on a site they verify themselves.`,
      href: "https://rankmyseo.com",
    },
  ];

  return {
    mode: "b2b",
    headline: "Next step in RankMySEO — prospect research, then track the site you own",
    verifySiteNotice: VERIFY_NOTICE,
    onboarding: ONBOARDING,
    actions,
    mcpPrompt: `I found B2B prospects with MarketScout. On my verified site ${verifiedSite}, add_competitor ${top}, then keyword_gap. Also run agent_readiness on ${domains.slice(0, 3).join(", ")}. Do not add unverified stranger domains as my sites.`,
  };
}

function planB2C(result: B2CRunResult, verifiedSite: string): RankMySEOPlan {
  const phrases = uniquePhrases(result).slice(0, 8);
  const top4 = phrases.slice(0, 4);
  const actions = [
    {
      id: "add-keyword",
      title: "Track buyer-intent phrases",
      tool: "add_keyword",
      plan: "Free" as const,
      detail: `Free tracks 4 keywords on your verified site. Add the top buyer phrases from this run to ${verifiedSite} after verify_site.`,
      prompt: `On my verified site ${verifiedSite}, add_keyword for: ${top4.join("; ")}`,
    },
    {
      id: "content-ideas",
      title: "Turn pain points into content ideas",
      tool: "content_ideas",
      plan: "Starter+" as const,
      detail:
        "content_ideas is a Starter+ RankMySEO tool. Use clustered buyer language as the seed, then decide what to write.",
      prompt: `For ${verifiedSite}, run content_ideas with keyword "${top4[0] ?? "buyer intent"}" and propose articles that answer the pain points from this research.`,
    },
    {
      id: "track-ai",
      title: "Track ChatGPT and Gemini visibility",
      tool: "track_ai",
      plan: "Starter+" as const,
      detail:
        "track_ai checks whether ChatGPT and Gemini mention or cite your brand. Starter includes 6 prompts per site. This tracks your verified site, not a stranger domain.",
      prompt: `On ${verifiedSite}, track_ai with prompts based on: ${top4.join("; ")}. Report whether ChatGPT or Gemini mention my brand.`,
    },
  ];

  return {
    mode: "b2c",
    headline: "Next step in RankMySEO — turn community language into rankings and AI visibility",
    verifySiteNotice: VERIFY_NOTICE,
    onboarding: ONBOARDING,
    actions,
    mcpPrompt: `MarketScout found B2C buyer phrases: ${top4.join("; ")}. On my verified site ${verifiedSite}, add_keyword for the top 4. If I am on Starter or higher, also run content_ideas and track_ai. Do not add unverified domains as my sites.`,
  };
}

function uniquePhrases(result: B2CRunResult): string[] {
  const phrases = [
    ...(result.intelligence?.keywordPhrases ?? []),
    ...result.clusters.map((cluster) => cluster.label),
    ...result.query.keywords,
    ...result.threads.flatMap((thread) => thread.painPoints),
  ]
    .map((phrase) => phrase.trim())
    .filter(Boolean);
  return [...new Set(phrases)];
}
