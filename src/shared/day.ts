/** Day ids are UTC dates. A new day starts at 00:00 UTC, when the scheduler runs. */
export const dayIdFor = (date: Date): string => date.toISOString().slice(0, 10);

export const previousDayId = (dayId: string): string => {
  const d = new Date(`${dayId}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return dayIdFor(d);
};

export const isDayId = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
