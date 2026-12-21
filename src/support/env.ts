/**
 * Strictly parses a positive-integer environment variable.
 *
 * Returns `fallback` when the variable is unset or blank, and throws a clear
 * configuration error on `NaN`, non-numeric strings, decimals, zero, negative
 * numbers, or values outside safe integer range.
 */
export function parsePositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }

  const trimmed = raw.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) {
    throw new Error(`Invalid environment variable ${name}="${raw}": expected a positive integer`);
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`Invalid environment variable ${name}="${raw}": exceeds safe integer range`);
  }

  return parsed;
}
