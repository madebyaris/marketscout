import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const cli = join(process.cwd(), "packages/cli/src/index.ts");

function run(args: string[]) {
  return spawnSync("pnpm", ["exec", "tsx", cli, ...args], {
    encoding: "utf8",
    env: {
      ...process.env,
      MARKETSCOUT_TAPINALL_BIN: "tapinall-must-not-run",
      ANTHROPIC_API_KEY: "",
      OPENAI_API_KEY: "",
      GEMINI_API_KEY: "",
      OPENAI_COMPAT_API_KEY: "",
    },
  });
}

describe("marketscout CLI", () => {
  it("prints help with compliance and spend-cap flags", () => {
    const result = run(["--help"]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("--max-cost");
    expect(result.stdout).toContain("UU PDP");
    expect(result.stdout).toContain("--demo");
    expect(result.stdout).toContain("--llm-provider");
    expect(result.stdout).toContain("Deterministic mode");
  });

  it("estimates lean B2B cost without calling Tapinall", () => {
    const result = run(["estimate", "--max-cost", "0.50"]);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain("Deterministic mode");
    expect(result.stdout).toContain("$0.2075");
    expect(result.stdout).toContain("Cached");
  });

  it("runs B2B demo fixtures and writes markdown", () => {
    const dir = mkdtempSync(join(tmpdir(), "marketscout-cli-"));
    const out = join(dir, "b2b.md");
    const result = run(["b2b", "--demo", "--format", "md", "--out", out, "--max-cost", "0.50"]);
    expect(result.status).toBe(0);
    const text = readFileSync(out, "utf8");
    expect(text).toContain("DEMO FIXTURE");
    expect(text).toContain("RankMySEO");
    expect(text).toContain("verify_site");
  });

  it("refuses a live-sized run that exceeds the cap", () => {
    const result = run(["b2b", "--demo", "--count", "80", "--depth", "deep", "--max-cost", "0.10"]);
    expect(result.status).toBe(2);
    expect(result.stderr + result.stdout).toMatch(/exceeds the per-run spend cap/);
  });
});
