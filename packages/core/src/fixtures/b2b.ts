import { estimateB2B } from "../estimator.js";
import { deterministicOutreachAngles, deterministicQueryPlan } from "../llm/deterministic.js";
import { DETERMINISTIC_LABEL } from "../llm/types.js";
import type { B2BQuery, B2BRunResult } from "../types.js";

export const DEMO_B2B_LABEL =
  "DEMO FIXTURE — realistic sample B2B run — $0.00 Tapinall spend — not live provider data.";

export const DEFAULT_B2B_QUERY: B2BQuery = {
  product: "MarketScout — local-first customer discovery for studios and agencies",
  icp: "independent web studios and SEO agencies selling retainers",
  geography: "Indonesia and Southeast Asia",
  titles: ["Founder", "Managing Director", "Head of Growth"],
  companyCount: 25,
  depth: "lean",
  maxCostUsd: 0.5,
};

export function demoB2BResult(query: Partial<B2BQuery> = {}): B2BRunResult {
  const merged: B2BQuery = { ...DEFAULT_B2B_QUERY, ...query, maxCostUsd: query.maxCostUsd ?? 0.5 };
  const result: B2BRunResult = {
    mode: "b2b",
    demo: true,
    fixtureLabel: DEMO_B2B_LABEL,
    query: merged,
    estimate: estimateB2B(merged),
    actualSpendUsd: 0,
    generatedAt: "2026-12-24T10:00:00.000Z",
    prospects: [
      {
        id: "b2b-1",
        company: "Northline Atelier",
        domain: "northlineatelier.example",
        industry: "Web studio",
        location: "Jakarta, ID",
        headcount: "11-50",
        description: "Independent studio shipping marketing sites and retainer SEO for regional brands.",
        icpFit: 92,
        signals: ["hiring frontend", "wordpress + next.js", "active retainer pages"],
        techStack: ["Next.js", "WordPress", "GA4"],
        hiring: ["Frontend engineer"],
        decisionMakers: [
          {
            name: "Ayu Pratama",
            title: "Founder",
            workEmail: "ayu@northlineatelier.example",
            emailStatus: "verified",
            linkedinUrl: "https://www.linkedin.com/in/example-ayu-pratama",
            seniority: "owner_founder",
          },
        ],
        seo: { keywords: 180, monthlyAdBudgetUsd: 0 },
      },
      {
        id: "b2b-2",
        company: "Cedar & Quill",
        domain: "cedarquill.example",
        industry: "SEO agency",
        location: "Bandung, ID",
        headcount: "11-50",
        description: "SEO and content agency for clinics and education brands.",
        icpFit: 88,
        signals: ["content retainers", "hiring strategist"],
        techStack: ["Webflow", "Ahrefs", "Looker Studio"],
        hiring: ["SEO strategist"],
        decisionMakers: [
          {
            name: "Bima Santoso",
            title: "Managing Director",
            workEmail: "bima@cedarquill.example",
            emailStatus: "verified",
            linkedinUrl: "https://www.linkedin.com/in/example-bima-santoso",
            seniority: "c_level",
          },
        ],
      },
      {
        id: "b2b-3",
        company: "Harbor Metrics",
        domain: "harbormetrics.example",
        industry: "Analytics consultancy",
        location: "Singapore, SG",
        headcount: "51-200",
        description: "Measurement studio helping agencies prove pipeline from organic search.",
        icpFit: 81,
        signals: ["paid search", "hiring analyst"],
        techStack: ["GA4", "BigQuery", "Looker"],
        hiring: ["Analytics engineer"],
        adsActive: true,
        decisionMakers: [
          {
            name: "Mei Lin Tan",
            title: "Head of Growth",
            workEmail: "meilin@harbormetrics.example",
            emailStatus: "found",
            linkedinUrl: "https://www.linkedin.com/in/example-mei-lin-tan",
            seniority: "director",
          },
        ],
        seo: { keywords: 640, monthlyAdBudgetUsd: 4200 },
      },
      {
        id: "b2b-4",
        company: "Saffron Ledger",
        domain: "saffronledger.example",
        industry: "B2B SaaS",
        location: "Kuala Lumpur, MY",
        headcount: "11-50",
        description: "Invoicing software sold to studios; marketing site is thin on comparison pages.",
        icpFit: 74,
        signals: ["product-led", "missing llms.txt"],
        techStack: ["Laravel", "Stripe"],
        hiring: [],
        decisionMakers: [
          {
            name: "Daniel Ong",
            title: "Co-founder",
            workEmail: "daniel@saffronledger.example",
            emailStatus: "verified",
            seniority: "owner_founder",
          },
        ],
      },
      {
        id: "b2b-5",
        company: "Pinecrest Digital",
        domain: "pinecrestdigital.example",
        industry: "Performance agency",
        location: "Surabaya, ID",
        headcount: "11-50",
        description: "Paid social and search agency looking for a cheaper rank-tracking workflow.",
        icpFit: 86,
        signals: ["meta ads active", "hiring media buyer"],
        techStack: ["WordPress", "Meta Pixel"],
        hiring: ["Media buyer"],
        adsActive: true,
        decisionMakers: [
          {
            name: "Raka Wijaya",
            title: "Founder",
            workEmail: "raka@pinecrestdigital.example",
            emailStatus: "verified",
            seniority: "owner_founder",
          },
        ],
      },
      {
        id: "b2b-6",
        company: "Lumen & Co",
        domain: "lumenco.example",
        industry: "Brand studio",
        location: "Bali, ID",
        headcount: "2-10",
        description: "Boutique brand studio that recently added SEO retainers for hospitality clients.",
        icpFit: 79,
        signals: ["new SEO offer", "local maps presence"],
        techStack: ["Framer", "GA4"],
        hiring: [],
        decisionMakers: [
          {
            name: "Sinta Maharani",
            title: "Creative Director",
            workEmail: "sinta@lumenco.example",
            emailStatus: "unverified",
            seniority: "director",
          },
        ],
      },
      {
        id: "b2b-7",
        company: "Atlas Foundry",
        domain: "atlasfoundry.example",
        industry: "Product studio",
        location: "Ho Chi Minh City, VN",
        headcount: "51-200",
        description: "Product studio building internal tools; public site lacks agent-readiness files.",
        icpFit: 71,
        signals: ["hiring product designer", "no llms.txt"],
        techStack: ["React", "Node.js"],
        hiring: ["Product designer"],
        decisionMakers: [
          {
            name: "Linh Tran",
            title: "Head of Delivery",
            workEmail: "linh@atlasfoundry.example",
            emailStatus: "found",
            seniority: "director",
          },
        ],
      },
      {
        id: "b2b-8",
        company: "Meridian Workshop",
        domain: "meridianworkshop.example",
        industry: "Web studio",
        location: "Yogyakarta, ID",
        headcount: "2-10",
        description: "Small workshop selling brochure sites; wants a research tool before pitching SEO.",
        icpFit: 84,
        signals: ["local clients", "thin service pages"],
        techStack: ["WordPress"],
        hiring: [],
        decisionMakers: [
          {
            name: "Fajar Nugroho",
            title: "Founder",
            workEmail: "fajar@meridianworkshop.example",
            emailStatus: "verified",
            seniority: "owner_founder",
          },
        ],
      },
    ],
  };
  const prospects = result.prospects;
  const queryPlan = deterministicQueryPlan({
    mode: "b2b",
    prompt: `${merged.product}. ${merged.icp}`,
    geography: merged.geography,
    titles: merged.titles,
  });
  return {
    ...result,
    prospects,
    intelligence: {
      mode: "deterministic",
      label: DETERMINISTIC_LABEL,
      queryPlan,
      outreachAngles: deterministicOutreachAngles(prospects),
    },
  };
}
