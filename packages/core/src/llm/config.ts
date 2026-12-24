import {
  DEFAULT_LLM_MODELS,
  DETERMINISTIC_LABEL,
  type LlmConfig,
  type LlmProviderId,
  type LlmStatus,
} from "./types.js";

export interface LlmResolveInput {
  env?: Record<string, string | undefined>;
  provider?: string;
  model?: string;
  demoMode?: boolean;
}

const PROVIDERS: LlmProviderId[] = ["anthropic", "openai", "gemini", "openai-compat"];

export function isLlmProviderId(value: string | undefined): value is LlmProviderId {
  return Boolean(value && (PROVIDERS as string[]).includes(value));
}

export function resolveLlmConfig(input: LlmResolveInput = {}): LlmConfig | null {
  if (input.demoMode) return null;

  const env = input.env ?? {};
  const requested = normalizeProvider(input.provider ?? env.LLM_PROVIDER);
  const modelOverride = firstNonEmpty(input.model, env.LLM_MODEL);

  if (requested) {
    return configForProvider(requested, env, modelOverride);
  }

  for (const provider of PROVIDERS) {
    const config = configForProvider(provider, env, modelOverride);
    if (config) return config;
  }
  return null;
}

export function resolveLlmStatus(input: LlmResolveInput = {}): LlmStatus {
  if (input.demoMode) {
    return {
      mode: "deterministic",
      configured: false,
      label: DETERMINISTIC_LABEL,
      reason: "Demo Mode uses labeled fixtures and the local scorer. No LLM or Tapinall calls.",
    };
  }

  const config = resolveLlmConfig(input);
  if (!config) {
    return {
      mode: "deterministic",
      configured: false,
      label: DETERMINISTIC_LABEL,
      reason: "No BYOK frontier model key is configured. MarketScout uses the local scorer and clusterer.",
    };
  }

  return {
    mode: "frontier",
    configured: true,
    provider: config.provider,
    model: config.model,
    label: `Frontier LLM: ${config.provider}/${config.model}`,
  };
}

function configForProvider(
  provider: LlmProviderId,
  env: Record<string, string | undefined>,
  modelOverride?: string,
): LlmConfig | null {
  const model = modelOverride || DEFAULT_LLM_MODELS[provider];

  if (provider === "anthropic") {
    const apiKey = firstNonEmpty(env.ANTHROPIC_API_KEY);
    return apiKey ? { provider, model, apiKey } : null;
  }
  if (provider === "openai") {
    const apiKey = firstNonEmpty(env.OPENAI_API_KEY);
    return apiKey ? { provider, model, apiKey } : null;
  }
  if (provider === "gemini") {
    const apiKey = firstNonEmpty(env.GEMINI_API_KEY);
    return apiKey ? { provider, model, apiKey } : null;
  }

  const apiKey = firstNonEmpty(env.OPENAI_COMPAT_API_KEY);
  const baseUrl = firstNonEmpty(env.OPENAI_COMPAT_BASE_URL);
  if (!apiKey || !baseUrl) return null;
  return { provider, model, apiKey, baseUrl: baseUrl.replace(/\/$/, "") };
}

function normalizeProvider(value: string | undefined): LlmProviderId | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === "claude") return "anthropic";
  if (normalized === "google") return "gemini";
  if (normalized === "openrouter" || normalized === "kenari" || normalized === "compat") {
    return "openai-compat";
  }
  return isLlmProviderId(normalized) ? normalized : undefined;
}

function firstNonEmpty(...values: Array<string | undefined>): string | undefined {
  for (const value of values) {
    if (typeof value === "string" && value.trim() !== "") return value.trim();
  }
  return undefined;
}

export function redactLlmConfig(config: LlmConfig | null): Omit<LlmConfig, "apiKey"> | null {
  if (!config) return null;
  return {
    provider: config.provider,
    model: config.model,
    baseUrl: config.baseUrl,
  };
}
