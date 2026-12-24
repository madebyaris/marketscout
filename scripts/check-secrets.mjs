#!/usr/bin/env node
/**
 * Lightweight secret scan for MarketScout.
 * Blocks committed .env files and live-looking Tapinall tokens.
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const tracked = execSync("git ls-files", { encoding: "utf8" })
  .split("\n")
  .map((line) => line.trim())
  .filter(Boolean);

const envFiles = tracked.filter((file) => {
  const base = file.split("/").pop() ?? file;
  return base === ".env" || (base.startsWith(".env.") && base !== ".env.example");
});

if (envFiles.length > 0) {
  console.error("Refusing to proceed: tracked environment files found:");
  for (const file of envFiles) console.error(`  - ${file}`);
  process.exit(1);
}

const tokenPattern = /\btap_[A-Za-z0-9]{16,}\b/;
const placeholder = /tap_your_token_here/;
const llmKeyPattern = /\b(sk-ant-[A-Za-z0-9_-]{16,}|sk-[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{20,})\b/;
const offenders = [];

for (const file of tracked) {
  if (file === ".env.example") continue;
  if (/\.(png|jpg|jpeg|gif|webp|ico|woff2?)$/i.test(file)) continue;
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  if ((tokenPattern.test(text) && !placeholder.test(text)) || llmKeyPattern.test(text)) {
    offenders.push(file);
  }
}

if (offenders.length > 0) {
  console.error("Possible Tapinall token material found in:");
  for (const file of offenders) console.error(`  - ${file}`);
  process.exit(1);
}

console.log("Secret scan passed: no tracked .env files, Tapinall tokens, or live LLM keys.");
