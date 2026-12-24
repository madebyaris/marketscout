export function roundUsd(value: number): number {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

export function formatUsd(value: number): string {
  return `$${roundUsd(value).toFixed(4)}`;
}

export function parseUsd(value: string | number | undefined, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}
