import { serve } from "@hono/node-server";
import { createApp } from "./app.js";

const port = Number(process.env.MARKETSCOUT_PORT ?? 8787);
const hostname = process.env.MARKETSCOUT_HOST ?? "127.0.0.1";

serve({ fetch: createApp().fetch, port, hostname }, (info) => {
  console.log(`MarketScout bridge listening on http://${info.address}:${info.port}`);
  console.log("BYOK only. Tokens stay on this machine. Default spend cap: $0.50 per run.");
});

export { createApp } from "./app.js";
export { runB2B, runB2C } from "./engine.js";
export { callTapinallTool, probeTapinall, parseChargedUsd } from "./tapinall.js";
export { createLlmAdapter, resolveRuntimeLlm } from "./llm.js";
