"use client";

import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Repeat as RepeatIcon,
} from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { PanelLink } from "@/components/nav-stack";
import { SectionLabel } from "@/components/section-label";
import { RowLink } from "@/app/(app)/activities/row-link";
import {
  dayHeading,
  dayLabel,
  localToday,
  longDate,
  monthGrid,
  monthLabel,
  shiftMonth,
  timeLabel,
} from "@/lib/dates";
import { firstName } from "@/lib/names";
import {
  addDays,
  nextOccurrence,
  occurrences,
  type Repeat,
} from "@/lib/occurrences";
import { personColor } from "@/lib/person-colors";

export type ViewItem = {
  id: number;
  kind: "plan" | "theirs";
  title: string;
  date: string;
  time: string;
  repeat: Repeat;
  people: { id: number; name: string; color: number }[];
  activities: { id: number; name: string }[];
  places: { id: number; title: string }[];
};

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const WEEK = 7;
const noSubscribe = () => () => {};

/** Everything on a day, untimed first, then by time. */
function onDay(items: ViewItem[], day: string) {
  return items
    .filter((i) => occurrences(i, day, day).length)
    .sort((a, b) => a.time.localeCompare(b.time));
}

/** "Today", "Tomorrow", or "Saturday, Dec 20". */
function relativeDay(day: string, today: string) {
  if (day === today) return "Today";
  if (day === addDays(today, 1)) return "Tomorrow";
  return dayHeading(day);
}

/** The month calendar, then this week by day, then what's later. A day picked on the calendar shows just that day. */
export function ScheduleView({ items }: { items: ViewItem[] }) {
  // Today comes from the viewer's clock, so it's read in the browser, never at build time.
  const today = useSyncExternalStore(noSubscribe, localToday, () => "");
  const [month, setMonth] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  if (!today) return null;
  const shown = month ?? `${today.slice(0, 8)}01`;

  const weekEnd = addDays(today, WEEK - 1);
  const week = Array.from({ length: WEEK }, (_, i) => addDays(today, i))
    .map((day) => ({ day, items: onDay(items, day) }))
    .filter((d) => d.items.length);
  const weekCount = week.reduce((n, d) => n + d.items.length, 0);
  const later = items
    .map((item) => ({ item, next: nextOccurrence(item, addDays(weekEnd, 1)) }))
    .filter((x): x is { item: ViewItem; next: string } => !!x.next)
    .sort(
      (a, b) =>
        a.next.localeCompare(b.next) || a.item.time.localeCompare(b.item.time),
    );

  return (
    <div className="mx-auto max-w-xl px-7 pt-14 pb-10 desk:px-10 desk:pt-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium desk:text-[1.75rem]">Schedule</h1>
          <p className="mt-1 text-[0.8125rem] text-muted">
            {weekCount === 0 ? "Nothing this week" : `${weekCount} this week`}
          </p>
        </div>
        <PanelLink
          href={picked ? `/schedule/new?date=${picked}` : "/schedule/new"}
          aria-label="Add to schedule"
          className="flex items-center gap-1.5 rounded-full border border-line p-2.5 text-ink transition-colors hover:bg-surface desk:px-3.5 desk:py-2 desk:text-[0.8125rem] desk:font-medium"
        >
          <Plus size="1.125rem" className="desk:size-4" />
          <span className="hidden desk:inline">Add</span>
        </PanelLink>
      </div>

      <Calendar
        month={shown}
        today={today}
        picked={picked}
        items={items}
        onMonth={setMonth}
        onPick={(day) => setPicked(day === picked ? null : day)}
      />

      {picked ? (
        <section
          aria-label={longDate(picked)}
          className="mt-8 flex flex-col gap-2"
        >
          <div className="flex items-baseline justify-between">
            <SectionLabel>{relativeDay(picked, today)}</SectionLabel>
            <button
              type="button"
              onClick={() => setPicked(null)}
              className="text-xs text-accent underline-offset-4 hover:underline"
            >
              Back to this week
            </button>
          </div>
          <Rows items={onDay(items, picked)} empty="Nothing on this day." />
        </section>
      ) : items.length === 0 ? (
        <div className="mt-14 text-center">
          <p className="font-serif text-[1.375rem]">Nothing planned yet.</p>
          <p className="mt-1.5 text-[0.8125rem] text-muted">
            Add your plans, and the days that matter to people you know.
          </p>
        </div>
      ) : (
        <>
          <section aria-label="This week" className="mt-8 flex flex-col gap-5">
            <SectionLabel>This week</SectionLabel>
            {week.length === 0 && (
              <p className="font-serif text-[1.0625rem] text-muted/70">
                Nothing this week.
              </p>
            )}
            {week.map(({ day, items }) => (
              <div key={day} className="flex flex-col gap-1">
                <p
                  className={`text-[0.8125rem] font-medium ${day === today ? "text-accent" : ""}`}
                >
                  {relativeDay(day, today)}
                </p>
                <Rows items={items} />
              </div>
            ))}
          </section>
          {later.length > 0 && (
            <section aria-label="Later" className="mt-10 flex flex-col gap-2">
              <SectionLabel>Later</SectionLabel>
              <Rows
                items={later.map((l) => l.item)}
                dates={later.map((l) => l.next)}
              />
            </section>
          )}
        </>
      )}
    </div>
  );
}

function Calendar({
  month,
  today,
  picked,
  items,
  onMonth,
  onPick,
}: {
  month: string;
  today: string;
  picked: string | null;
  items: ViewItem[];
  onMonth: (month: string) => void;
  onPick: (day: string) => void;
}) {
  const { blanks, days } = monthGrid(month);
  const last = days[days.length - 1];
  // Which kinds fall on each day of the month, for the dots.
  const marks = new Map<string, Set<ViewItem["kind"]>>();
  for (const item of items)
    for (const d of occurrences(item, days[0], last))
      marks.set(d, new Set([...(marks.get(d) ?? []), item.kind]));
  return (
    <div className="mt-6 rounded-2xl border border-line px-3 pt-3 pb-2">
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => onMonth(shiftMonth(month, -1))}
          aria-label="Previous month"
          className="rounded-full p-1.5 hover:bg-surface"
        >
          <ChevronLeft size="1.125rem" />
        </button>
        <p
          className="flex-1 text-center font-serif text-lg italic"
          aria-live="polite"
        >
          {monthLabel(month)}
        </p>
        <button
          type="button"
          onClick={() => onMonth(shiftMonth(month, 1))}
          aria-label="Next month"
          className="rounded-full p-1.5 hover:bg-surface"
        >
          <ChevronRight size="1.125rem" />
        </button>
      </div>
      <div
        className="mt-2 grid grid-cols-7 text-center text-[0.625rem] font-medium tracking-[0.14em] text-muted"
        aria-hidden
      >
        {WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7">
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {days.map((d) => {
          const kinds = marks.get(d);
          const on = d === picked;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onPick(d)}
              aria-label={longDate(d)}
              aria-pressed={on}
              aria-current={d === today ? "date" : undefined}
              className="group flex h-11 flex-col items-center justify-center gap-0.5 outline-none"
            >
              <span
                className={`flex size-8 items-center justify-center rounded-full text-sm transition-colors group-focus-visible:ring-2 group-focus-visible:ring-accent/40 ${
                  on
                    ? "bg-accent font-medium text-on-accent"
                    : d === today
                      ? "font-medium text-accent ring-[1.5px] ring-line ring-inset group-hover:bg-surface"
                      : `${d < today ? "text-muted" : "text-ink"} group-hover:bg-surface`
                }`}
              >
                {Number(d.slice(8))}
              </span>
              <span className="flex h-1 gap-0.5" aria-hidden>
                {kinds?.has("plan") && (
                  <span className="size-1 rounded-full bg-accent" />
                )}
                {kinds?.has("theirs") && (
                  <span className="size-1 rounded-full bg-muted" />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Rows({
  items,
  dates,
  empty,
}: {
  items: ViewItem[];
  dates?: string[];
  empty?: string;
}) {
  if (!items.length)
    return empty ? (
      <p className="font-serif text-[1.0625rem] text-muted/70">{empty}</p>
    ) : null;
  return (
    <ul className="flex flex-col desk:-mx-3">
      {items.map((item, i) => (
        <li key={item.id}>
          <Row item={item} date={dates?.[i]} />
        </li>
      ))}
    </ul>
  );
}

/** "with Sam, Priya · Board games · The park" */
function details(item: ViewItem) {
  const people = item.kind === "plan" ? item.people : item.people.slice(1);
  const parts = [
    people.length
      ? `${item.kind === "plan" ? "with" : "also"} ${people.map((p) => firstName(p.name)).join(", ")}`
      : "",
    ...item.activities.map((a) => a.name),
    ...item.places.map((p) => p.title),
  ];
  return parts.filter(Boolean).join(" · ");
}

/**
 * Your plans carry the accent; something in someone's life carries that person's colour and name, so
 * the two read apart at a glance.
 */
function Row({ item, date }: { item: ViewItem; date?: string }) {
  const whose = item.kind === "theirs" ? item.people[0] : undefined;
  const c = whose ? personColor(whose.color) : null;
  const line = details(item);
  return (
    <RowLink href={`/schedule/${item.id}`}>
      <span className="w-14 shrink-0 text-xs text-muted tabular-nums">
        {date ? dayLabel(date) : item.time ? timeLabel(item.time) : "All day"}
      </span>
      <span
        aria-hidden
        className={`w-1 self-stretch rounded-full ${c ? c.fill : "bg-accent"}`}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {whose && c && (
          <span
            className={`text-[0.6875rem] font-medium tracking-[0.08em] uppercase ${c.ink}`}
          >
            In {firstName(whose.name)}&apos;s life
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[1.0625rem] font-medium">
            {item.title}
          </span>
          {item.repeat !== "never" && (
            <RepeatIcon
              size="0.8125rem"
              className="shrink-0 text-muted"
              aria-label="Repeats"
            />
          )}
        </span>
        {line && (
          <span className="truncate text-[0.8125rem] text-muted">{line}</span>
        )}
      </span>
      <ChevronRight size="1.125rem" className="shrink-0 text-muted" />
    </RowLink>
  );
}
