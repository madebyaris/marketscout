#!/usr/bin/env node
/**
 * Test double for the tapinall CLI.
 * Never contacts Tapinall. Paid `call` invocations are recorded and answered with fixtures.
 */
import { appendFileSync } from "node:fs";

const args = process.argv.slice(2);
const logFile = process.env.MARKETSCOUT_MOCK_LOG;

if (logFile) {
  appendFileSync(logFile, `${JSON.stringify({ args, at: Date.now() })}\n`);
}

if (process.env.MARKETSCOUT_MOCK_MODE === "missing-auth") {
  console.error("unauthenticated: run tapinall login");
  process.exit(1);
}

const command = args[0];

if (command === "version" || command === "--version") {
  console.log("tapinall 0.1.7-mock");
  process.exit(0);
}

if (command === "balance") {
  console.log("Balance: $1.00");
  process.exit(0);
}

if (command === "call") {
  const toolId = args[1];
  const dataIndex = args.indexOf("--data");
  const raw = dataIndex >= 0 ? args[dataIndex + 1] : "{}";
  let data = {};
  try {
    data = JSON.parse(raw ?? "{}");
  } catch {
    console.error("invalid --data JSON");
    process.exit(1);
  }

  const fixtures = {
    "companyenrich.companies.search.preview": {
      companies: [
        {
          name: "Mock Studio",
          domain: "mockstudio.example",
          industry: "Web studio",
          location: "Jakarta",
          description: "Independent web studio selling SEO retainers",
        },
      ],
    },
    "tap.companies.enrich": { name: "Mock Studio", domain: data.domain, employees: 18 },
    "tomba.companies.tech_stack": { technologies: [{ name: "Next.js" }, { name: "GA4" }] },
    "tap.companies.jobs": { jobs: [{ title: "Frontend engineer" }] },
    "crawl4ai.people.search": {
      people: [
        {
          name: "Ayu Pratama",
          title: "Founder",
          work_email: "ayu@mockstudio.example",
          linkedin_url: "https://www.linkedin.com/in/example-ayu",
        },
      ],
    },
    "tap.people.email.find": { email: "ayu@mockstudio.example" },
    "tap.people.email.verify": { status: "valid" },
    "tap.reddit.search.posts": {
      posts: [
        {
          id: "r1",
          title: "Looking for a cheaper rank tracker",
          url: "https://www.reddit.com/r/SEO/comments/mock/rank/",
          author: "u/mock_founder",
          text: "Ahrefs is too expensive for one site",
        },
      ],
    },
    "tap.x.search.posts": { posts: [] },
    "tap.tiktok.search.videos": { videos: [] },
    "tap.youtube.search.videos": { videos: [] },
    "crawl4ai.reddit.post.comments": { comments: [] },
  };

  const payload = fixtures[toolId] ?? { ok: true, toolId, data };
  process.stdout.write(`${JSON.stringify(payload)}\n`);
  const free = toolId?.includes("preview") || toolId?.includes("tech_stack") || toolId?.includes("jobs");
  process.stderr.write(free ? "ok\nCharged: $0.0000\n" : "ok\nCharged: $0.0018\n");
  process.exit(0);
}

console.error(`mock tapinall: unknown command ${command ?? ""}`);
process.exit(1);
