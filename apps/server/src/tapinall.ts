import { spawn } from "node:child_process";
import { isBlockedTool } from "@marketscout/core";

export interface TapinallCallResult {
  toolId: string;
  stdout: string;
  stderr: string;
  json: unknown;
  chargedUsd: number;
  exitCode: number;
}

export interface TapinallRunnerOptions {
  bin?: string;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
}

export class TapinallError extends Error {
  readonly code: "missing" | "unauthenticated" | "timeout" | "failed" | "blocked";

  constructor(code: TapinallError["code"], message: string) {
    super(message);
    this.name = "TapinallError";
    this.code = code;
  }
}

const DEFAULT_TIMEOUT_MS = 45_000;

export function resolveTapinallBin(explicit?: string): string {
  return explicit || process.env.MARKETSCOUT_TAPINALL_BIN || "tapinall";
}

export function parseChargedUsd(stderr: string): number {
  const match = stderr.match(/Charged:\s*\$([0-9]+(?:\.[0-9]+)?)/i);
  if (!match?.[1]) return 0;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : 0;
}

export function parseJsonOutput(stdout: string): unknown {
  const trimmed = stdout.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return { raw: trimmed };
  }
}

export async function runTapinall(
  args: string[],
  options: TapinallRunnerOptions = {},
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  const bin = resolveTapinallBin(options.bin);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return await new Promise((resolve, reject) => {
    const command = bin.endsWith(".mjs") || bin.endsWith(".js") ? process.execPath : bin;
    const commandArgs = command === process.execPath ? [bin, ...args] : args;
    const child = spawn(command, commandArgs, {
      shell: false,
      env: { ...process.env, ...options.env },
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(
        new TapinallError(
          "timeout",
          `tapinall ${args[0] ?? ""} timed out after ${timeoutMs}ms. No further paid calls were started.`,
        ),
      );
    }, timeoutMs);

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });

    child.on("error", (error: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      if (error.code === "ENOENT") {
        reject(
          new TapinallError(
            "missing",
            "The tapinall CLI was not found. Install it from https://tapinall.com, then run `tapinall login` or set TAPINALL_TOKEN.",
          ),
        );
        return;
      }
      reject(error);
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      const exitCode = code ?? 1;
      const combined = `${stdout}\n${stderr}`.toLowerCase();
      if (
        exitCode !== 0 &&
        (combined.includes("unauth") ||
          combined.includes("login") ||
          combined.includes("token") ||
          combined.includes("401"))
      ) {
        reject(
          new TapinallError(
            "unauthenticated",
            "Tapinall is not authenticated. Run `tapinall login` or set TAPINALL_TOKEN in your local environment. MarketScout never stores or uploads your token.",
          ),
        );
        return;
      }
      resolve({ stdout, stderr, exitCode });
    });
  });
}

export async function callTapinallTool(
  toolId: string,
  data: Record<string, unknown>,
  options: TapinallRunnerOptions & { idempotencyKey?: string } = {},
): Promise<TapinallCallResult> {
  if (isBlockedTool(toolId)) {
    throw new TapinallError(
      "blocked",
      `${toolId} is blocked. MarketScout does not look up personal emails or phone numbers.`,
    );
  }
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(toolId)) {
    throw new TapinallError("failed", `Refusing to call an invalid tool id: ${toolId}`);
  }

  const args = ["call", toolId, "--data", JSON.stringify(data)];
  if (options.idempotencyKey) {
    args.push("--idempotency-key", options.idempotencyKey);
  }

  const result = await runTapinall(args, options);
  if (result.exitCode !== 0) {
    throw new TapinallError(
      "failed",
      `tapinall call ${toolId} failed (exit ${result.exitCode}): ${result.stderr.trim() || result.stdout.trim() || "no output"}`,
    );
  }

  return {
    toolId,
    stdout: result.stdout,
    stderr: result.stderr,
    json: parseJsonOutput(result.stdout),
    chargedUsd: parseChargedUsd(result.stderr),
    exitCode: result.exitCode,
  };
}

export async function probeTapinall(options: TapinallRunnerOptions = {}): Promise<{
  installed: boolean;
  authenticated: boolean;
  detail: string;
}> {
  try {
    const version = await runTapinall(["version"], { ...options, timeoutMs: 8000 });
    if (version.exitCode !== 0) {
      return { installed: true, authenticated: false, detail: version.stderr || version.stdout };
    }
    try {
      const balance = await runTapinall(["balance"], { ...options, timeoutMs: 8000 });
      return {
        installed: true,
        authenticated: balance.exitCode === 0,
        detail: (balance.stdout || balance.stderr).trim(),
      };
    } catch (error) {
      return {
        installed: true,
        authenticated: false,
        detail: error instanceof Error ? error.message : "Tapinall balance check failed.",
      };
    }
  } catch (error) {
    if (error instanceof TapinallError && error.code === "missing") {
      return { installed: false, authenticated: false, detail: error.message };
    }
    return {
      installed: false,
      authenticated: false,
      detail: error instanceof Error ? error.message : "Tapinall probe failed.",
    };
  }
}
