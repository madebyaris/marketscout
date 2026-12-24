import { describe, expect, it, vi } from "vitest";
import { createLlmAdapter } from "../src/llm.js";
import { createApp } from "../src/app.js";

describe("mocked LLM adapters", () => {
  it("calls Anthropic through an injected fetch and never hits the network", async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response(JSON.stringify({ content: [{ text: '{"ok":true}' }] }), { status: 200 });
    }) as unknown as typeof fetch;

    const adapter = createLlmAdapter(
      { provider: "anthropic", model: "claude-test", apiKey: "anthropic-test-key" },
      { fetchImpl },
    );
    const text = await adapter.complete({ system: "sys", user: "user" });
    expect(text).toContain("ok");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(String(init.headers && (init.headers as Record<string, string>)["x-api-key"])).toBe(
      "anthropic-test-key",
    );
  });

  it("routes OpenAI-compatible Kenari-style endpoints through the configured base URL", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      expect(url).toBe("https://kenari.id/v1/chat/completions");
      return new Response(JSON.stringify({ choices: [{ message: { content: "planned" } }] }), {
        status: 200,
      });
    }) as unknown as typeof fetch;

    const adapter = createLlmAdapter(
      {
        provider: "openai-compat",
        model: "kenari-test",
        apiKey: "compat-test-key",
        baseUrl: "https://kenari.id/v1",
      },
      { fetchImpl },
    );
    await expect(adapter.complete({ system: "s", user: "u" })).resolves.toBe("planned");
  });
});

describe("bridge LLM status", () => {
  it("reports deterministic mode on health when no key is configured", async () => {
    const previous = {
      ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
      OPENAI_API_KEY: process.env.OPENAI_API_KEY,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      OPENAI_COMPAT_API_KEY: process.env.OPENAI_COMPAT_API_KEY,
    };
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_COMPAT_API_KEY;

    const app = createApp();
    const response = await app.request("/api/health");
    const json = (await response.json()) as { llm: { label: string } };
    expect(json.llm.label).toBe("Deterministic mode");

    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
});
