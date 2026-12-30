/** Checks for values in the configuration of a card. */

/** Empty values come from the visual editor and mean "not set". */
const unset = (value: unknown): boolean => value === undefined || value === null || value === '';

export const isMapping = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function text(value: unknown, fail: () => never): string | undefined {
  if (unset(value)) return undefined;
  return typeof value === 'string' ? value : fail();
}

export function flag(value: unknown, fallback: boolean, fail: () => never): boolean {
  if (unset(value)) return fallback;
  return typeof value === 'boolean' ? value : fail();
}

export function oneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
  fail: () => never,
): T {
  if (unset(value)) return fallback;
  return allowed.find((item) => item === value) ?? fail();
}

export function numberWithin(
  value: unknown,
  fallback: number,
  isValid: (value: number) => boolean,
  fail: () => never,
): number {
  if (unset(value)) return fallback;
  return typeof value === 'number' && Number.isFinite(value) && isValid(value) ? value : fail();
}
