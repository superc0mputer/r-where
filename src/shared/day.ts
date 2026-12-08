/** Day ids are UTC dates. A new day starts at 00:00 UTC, when the scheduler runs. */
export const dayIdFor = (date: Date): string => date.toISOString().slice(0, 10);

export const previousDayId = (dayId: string): string => {
  const d = new Date(`${dayId}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return dayIdFor(d);
};

export const isDayId = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Milliseconds until the next day starts (00:00 UTC). */
export const msToNextDay = (now: Date): number => {
  const next = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
  );
  return next - now.getTime();
};

/** A countdown as h:mm:ss, never negative: "3:41:07". */
export const countdown = (ms: number): string => {
  const t = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(t / 3600)}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}`;
};
