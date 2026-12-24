// The kinds of schedule item, how they repeat, and the days they fall on. Kept apart from lib/schedule.ts,
// which reads the database, so the browser can work out days on its own clock.

/** Something you're doing, or something happening in someone else's life. */
export const SCHEDULE_KINDS = ["plan", "theirs"] as const;
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number];
export const REPEATS = ["never", "weekly", "yearly"] as const;
export type Repeat = (typeof REPEATS)[number];

// Dates are plain YYYY-MM-DD calendar days, counted in UTC so a day never shifts.
const toDay = (date: string) => new Date(`${date}T00:00:00Z`);
const fromDay = (d: Date) => d.toISOString().slice(0, 10);

/** The day `days` after `date`. */
export function addDays(date: string, days: number) {
  const d = toDay(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromDay(d);
}

/** The days an item happens on from `from` to `to`, both included. A Feb 29 yearly item falls on Feb 28 in other years. */
export function occurrences(item: { date: string; repeat: Repeat }, from: string, to: string): string[] {
  const { date, repeat } = item;
  if (repeat === "never") return date >= from && date <= to ? [date] : [];
  if (repeat === "weekly") {
    const start = date >= from ? date : addDays(date, Math.ceil((toDay(from).getTime() - toDay(date).getTime()) / (7 * 86_400_000)) * 7);
    const out: string[] = [];
    for (let d = start; d <= to; d = addDays(d, 7)) out.push(d);
    return out;
  }
  const out: string[] = [];
  for (let year = Math.max(Number(date.slice(0, 4)), Number(from.slice(0, 4))); year <= Number(to.slice(0, 4)); year++) {
    const leap = new Date(Date.UTC(year, 2, 0)).getUTCDate() === 29;
    const d = date.slice(5) === "02-29" && !leap ? `${year}-02-28` : `${year}${date.slice(4)}`;
    if (d >= from && d <= to && d >= date) out.push(d);
  }
  return out;
}

/** The next day an item happens on, from `today` on; undefined once a one-off has passed. */
export function nextOccurrence(item: { date: string; repeat: Repeat }, today: string) {
  const horizon = item.repeat === "yearly" ? addDays(today, 366) : item.repeat === "weekly" ? addDays(today, 7) : item.date;
  return occurrences(item, today, horizon < today ? today : horizon)[0];
}

export const REPEAT_LABELS: Record<Repeat, string> = {
  never: "Doesn't repeat",
  weekly: "Every week",
  yearly: "Every year",
};

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The Monday of the week holding `date`; the schedule's weeks start on Monday. */
export function weekStart(date: string) {
  return addDays(date, -((toDay(date).getUTCDay() + 6) % 7));
}

/** "Every Sunday", "Every year", or "" for a one-off. */
export function repeatLabel(item: { date: string; repeat: Repeat }) {
  if (item.repeat === "weekly") return `Every ${WEEKDAY_NAMES[toDay(item.date).getUTCDay()]}`;
  return item.repeat === "yearly" ? "Every year" : "";
}

/** How far `date` is from `today`: "Today", "Tomorrow", "In 6 days", "Yesterday", "3 days ago". */
export function relativeDay(date: string, today: string) {
  const days = Math.round((toDay(date).getTime() - toDay(today).getTime()) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

/** The first sentence or line of a plan's text, which names it in lists: "Pickleball with Jordan". */
export function firstSentence(text: string) {
  const line = text.trim().split("\n")[0];
  const end = line.search(/[.!?](\s|$)/);
  return (end === -1 ? line : line.slice(0, end)).trim();
}

const JUST_HAPPENED_DAYS = 7; // how long an unlogged plan waits under Just happened before it drops off

type Loggable = { kind: ScheduleKind; date: string; time: string; repeat: Repeat; logged: string[] };

/**
 * Your plans from the last week that haven't been logged on that day, newest first: today's once their time
 * has passed, earlier days' whatever their time. Something in someone's life isn't yours to log, so it never shows.
 */
export function justHappened<T extends Loggable>(items: T[], today: string, now: string) {
  const out: { item: T; date: string }[] = [];
  for (let d = today; d >= addDays(today, -JUST_HAPPENED_DAYS); d = addDays(d, -1)) {
    const onDay = items.filter((i) => i.kind === "plan" && !i.logged.includes(d) && occurrences(i, d, d).length);
    for (const item of onDay.sort((a, b) => b.time.localeCompare(a.time))) {
      if (d === today && !(item.time && now && item.time <= now)) continue;
      out.push({ item, date: d });
    }
  }
  return out;
}
