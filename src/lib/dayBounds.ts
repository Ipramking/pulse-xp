/** ISO timestamps for the start/end of a *local* calendar day.
 *
 * Building bounds as `${date}T00:00:00` and handing them to Postgres reads
 * them as UTC, so for anyone not on UTC an early-morning or late-night entry
 * lands on the wrong day. `new Date("YYYY-MM-DDTHH:mm:ss")` (no zone) parses
 * as local time, so converting that to ISO gives the true local-day window. */
export function dayBounds(dateStr: string): { start: string; end: string } {
  return {
    start: new Date(`${dateStr}T00:00:00`).toISOString(),
    end: new Date(`${dateStr}T23:59:59.999`).toISOString(),
  };
}
