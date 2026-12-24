export type LlmProviderId = "anthropic" | "openai" | "gemini" | "openai-compat";

export interface LlmConfig {
  provider: LlmProviderId;
  model: string;
  apiKey: string;
  baseUrl?: string;
}

export interface LlmStatus {
  mode: "deterministic" | "frontier";
  configured: boolean;
  provider?: LlmProviderId;
  model?: string;
  label: string;
  reason?: string;
}

export interface LlmMessage {
  system: string;
  user: string;
}

export interface LlmAdapter {
  complete(message: LlmMessage): Promise<string>;
}

export interface QueryPlan {
  mode: "b2b" | "b2c";
  summary: string;
  tapinallQueries: Array<{
    toolId: string;
    purpose: string;
    query: string;
  }>;
  keywords: string[];
  titles: string[];
}

export interface OutreachAngle {
  domain: string;
  company: string;
  angle: string;
  rankmyseoHook: string;
}

export interface IntelligenceMeta {
  mode: "deterministic" | "frontier";
  label: string;
  provider?: LlmProviderId;
  model?: string;
  queryPlan?: QueryPlan;
  outreachAngles?: OutreachAngle[];
  keywordPhrases?: string[];
  fallbackReason?: string;
}

export const DEFAULT_LLM_MODELS: Record<LlmProviderId, string> = {
  anthropic: "claude-sonnet-4-5",
  openai: "gpt-4.1",
  gemini: "gemini-2.5-flash",
  "openai-compat": "gpt-4.1",
};

export const DETERMINISTIC_LABEL = "Deterministic mode";
