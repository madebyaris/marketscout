import {
  resolveLlmConfig,
  resolveLlmStatus,
  type LlmAdapter,
  type LlmConfig,
  type LlmMessage,
  type LlmResolveInput,
  type LlmStatus,
} from "@marketscout/core";

export interface LlmRuntimeOptions extends LlmResolveInput {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export function readProcessEnv(): Record<string, string | undefined> {
  return { ...process.env };
}

export function resolveRuntimeLlm(options: LlmRuntimeOptions = {}): {
  config: LlmConfig | null;
  status: LlmStatus;
  adapter: LlmAdapter | null;
} {
  const env = options.env ?? readProcessEnv();
  const status = resolveLlmStatus({ ...options, env });
  const config = resolveLlmConfig({ ...options, env });
  return {
    config,
    status,
    adapter: config ? createLlmAdapter(config, options) : null,
  };
}

export function createLlmAdapter(config: LlmConfig, options: LlmRuntimeOptions = {}): LlmAdapter {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 30_000;

  return {
    async complete(message: LlmMessage): Promise<string> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        if (config.provider === "anthropic") {
          return await callAnthropic(config, message, fetchImpl, controller.signal);
        }
        if (config.provider === "gemini") {
          return await callGemini(config, message, fetchImpl, controller.signal);
        }
        return await callOpenAICompat(config, message, fetchImpl, controller.signal);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

async function callAnthropic(
  config: LlmConfig,
  message: LlmMessage,
  fetchImpl: typeof fetch,
  signal: AbortSignal,
): Promise<string> {
  const response = await fetchImpl("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal,
    headers: {
      "content-type": "application/json",
      "x-api-key": config.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 1200,
      system: message.system,
      messages: [{ role: "user", content: message.user }],
    }),
  });
  const json = (await readJson(response)) as {
    content?: Array<{ text?: string }>;
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(json.error?.message ?? `Anthropic request failed (${response.status})`);
  }
  return json.content?.map((part) => part.text ?? "").join("\n") ?? "";
}

async function callOpenAICompat(
  config: LlmConfig,
  message: LlmMessage,
  fetchImpl: typeof fetch,
  signal: AbortSignal,
): Promise<string> {
  const base = config.provider === "openai" ? "https://api.openai.com/v1" : config.baseUrl;
  if (!base) throw new Error("OPENAI_COMPAT_BASE_URL is required for openai-compat.");
  const response = await fetchImpl(`${base.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    signal,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.2,
      messages: [
        { role: "system", content: message.system },
        { role: "user", content: message.user },
      ],
    }),
  });
  const json = (await readJson(response)) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(json.error?.message ?? `OpenAI-compatible request failed (${response.status})`);
  }
  return json.choices?.[0]?.message?.content ?? "";
}

async function callGemini(
  config: LlmConfig,
  message: LlmMessage,
  fetchImpl: typeof fetch,
  signal: AbortSignal,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;
  const response = await fetchImpl(url, {
    method: "POST",
    signal,
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": config.apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: message.system }] },
      contents: [{ role: "user", parts: [{ text: message.user }] }],
    }),
  });
  const json = (await readJson(response)) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    error?: { message?: string };
  };
  if (!response.ok) {
    throw new Error(json.error?.message ?? `Gemini request failed (${response.status})`);
  }
  return json.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("\n") ?? "";
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return {};
  }
}
