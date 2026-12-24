import type {
  B2BProspect,
  B2CBrand,
  B2CThread,
  DecisionMaker,
  PainCluster,
} from "./types.js";

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function extractDomain(input: string): string {
  return input
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .split("/")[0]
    ?.toLowerCase() ?? "";
}

export function normalizeCompanyPreview(payload: unknown): Array<{
  company: string;
  domain: string;
  industry: string;
  location: string;
  description: string;
}> {
  const root = asRecord(payload);
  const rows = asArray(root.companies ?? root.results ?? root.data ?? payload);
  return rows.map((row, index) => {
    const item = asRecord(row);
    const domain = extractDomain(str(item.domain ?? item.website ?? item.url));
    return {
      company: str(item.name ?? item.company ?? item.title, `Company ${index + 1}`),
      domain,
      industry: str(item.industry ?? item.category, "Unknown"),
      location: str(item.location ?? item.country ?? item.city, "Unknown"),
      description: str(item.description ?? item.summary, ""),
    };
  });
}

export function normalizeDecisionMaker(payload: unknown): DecisionMaker[] {
  const root = asRecord(payload);
  const rows = asArray(root.people ?? root.results ?? root.data ?? payload);
  return rows.map((row) => {
    const item = asRecord(row);
    const email = str(item.work_email ?? item.email ?? item.workEmail);
    return {
      name: str(item.name ?? item.full_name, "Unknown"),
      title: str(item.title ?? item.job_title, "Unknown title"),
      workEmail: email || undefined,
      emailStatus: email ? "found" : "missing",
      linkedinUrl: str(item.linkedin_url ?? item.linkedin) || undefined,
      seniority: str(item.seniority) || undefined,
    };
  });
}

export function scoreIcpFit(prospect: Pick<B2BProspect, "industry" | "description" | "signals">, icp: string): number {
  const haystack = `${prospect.industry} ${prospect.description} ${prospect.signals.join(" ")}`.toLowerCase();
  const needles = icp
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2);
  if (needles.length === 0) return 50;
  const hits = needles.filter((token) => haystack.includes(token)).length;
  if (hits === 0) return 42;
  return Math.max(48, Math.min(99, 55 + Math.round((hits / needles.length) * 44)));
}

const PAIN_HINTS = [
  "too expensive",
  "can't find",
  "cannot find",
  "looking for",
  "alternative",
  "recommend",
  "hate",
  "frustrated",
  "wish",
  "need",
  "pricing",
  "onboarding",
  "setup",
];

export function extractPainPhrases(text: string): string[] {
  const lower = text.toLowerCase();
  return PAIN_HINTS.filter((hint) => lower.includes(hint));
}

export function clusterPainPoints(threads: B2CThread[]): PainCluster[] {
  const buckets = new Map<string, { phrases: Set<string>; sources: Set<string>; count: number }>();
  for (const thread of threads) {
    const labels = thread.painPoints.length > 0 ? thread.painPoints : extractPainPhrases(`${thread.title} ${thread.excerpt}`);
    for (const label of labels) {
      const key = label.toLowerCase();
      const bucket = buckets.get(key) ?? { phrases: new Set<string>(), sources: new Set<string>(), count: 0 };
      bucket.phrases.add(thread.title);
      bucket.sources.add(thread.source);
      bucket.count += 1;
      buckets.set(key, bucket);
    }
  }
  return [...buckets.entries()]
    .map(([label, bucket], index) => ({
      id: `cluster-${index + 1}`,
      label,
      phrases: [...bucket.phrases].slice(0, 6),
      mentionCount: bucket.count,
      sources: [...bucket.sources],
    }))
    .sort((a, b) => b.mentionCount - a.mentionCount);
}

export function normalizeThread(row: unknown, source: B2CThread["source"], index: number): B2CThread {
  const item = asRecord(row);
  const title = str(item.title ?? item.text ?? item.caption, `Thread ${index + 1}`);
  const excerpt = str(item.excerpt ?? item.text ?? item.body ?? item.snippet, title).slice(0, 280);
  return {
    id: str(item.id, `${source}-${index + 1}`),
    source,
    title,
    url: str(item.url ?? item.link, ""),
    authorHandle: str(item.author ?? item.handle ?? item.username ?? item.authorHandle, "public"),
    excerpt,
    intentScore: num(item.intentScore ?? item.score, 50),
    painPoints: extractPainPhrases(`${title} ${excerpt}`),
  };
}

export function normalizeBrands(names: string[]): B2CBrand[] {
  const counts = new Map<string, number>();
  for (const name of names) {
    const key = name.trim();
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, mentionCount]) => ({ name, mentionCount }))
    .sort((a, b) => b.mentionCount - a.mentionCount);
}
