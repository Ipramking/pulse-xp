// Calendar-week helpers. Weeks run Monday-Sunday in the USER'S local timezone,
// which is what "this week" means to them (and what the server functions expect).

/** Local YYYY-MM-DD (not UTC, which can be a different day late at night). */
export const toLocalDateString = (d: Date): string => d.toLocaleDateString("en-CA");

/** Monday 00:00 local time of the week containing `d`. */
export function mondayOf(d: Date = new Date()): Date {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const sinceMonday = (m.getDay() + 6) % 7; // Sun=0 -> 6, Mon=1 -> 0
  m.setDate(m.getDate() - sinceMonday);
  return m;
}

/** Monday of the week `weeksBack` weeks before the current one (0 = this week). */
export function mondayWeeksAgo(weeksBack: number, from: Date = new Date()): Date {
  const m = mondayOf(from);
  m.setDate(m.getDate() - 7 * weeksBack);
  return m;
}

export const addDaysTo = (d: Date, days: number): Date => {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r;
};

export const userTimeZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

/** "21 Sep - 27 Sep" for a Monday start. */
export function formatWeekRange(monday: Date): string {
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return `${fmt(monday)} - ${fmt(addDaysTo(monday, 6))}`;
}
