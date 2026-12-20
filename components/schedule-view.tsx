"use client";

import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, MapPin, PartyPopper, PenLine, Plus, Repeat as RepeatIcon, User, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ActivityIcon } from "@/components/activity-icon";
import { Faces } from "@/components/faces";
import { PanelLink } from "@/components/nav-stack";
import { SectionLabel } from "@/components/section-label";
import { localNow, localToday, monthLabel, shiftMonth, timeLabel } from "@/lib/dates";
import { firstName, initials } from "@/lib/names";
import { addDays, justHappened, nextOccurrence, occurrences, relativeDay, repeatLabel, weekStart, type Repeat } from "@/lib/occurrences";
import { personColor } from "@/lib/person-colors";

export type ViewItem = {
  id: number;
  kind: "plan" | "theirs";
  title: string;
  date: string;
  time: string;
  repeat: Repeat;
  people: { id: number; name: string; color: number }[];
  activities: { id: number; name: string; icon: string }[];
  places: { id: number; title: string }[];
  /** The days it was logged as a moment. */
  logged: string[];
};

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const noSubscribe = () => () => {};
const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options });
const at = (date: string) => new Date(`${date}T00:00:00Z`);
const weekdayShort = (date: string) => fmt({ weekday: "short" }).format(at(date));
const weekdayLong = (date: string) => fmt({ weekday: "long" }).format(at(date));
const monthName = (date: string) => fmt({ month: "long" }).format(at(date));
const fullDay = (date: string) => fmt({ weekday: "long", month: "long", day: "numeric" }).format(at(date));
const day = (date: string) => Number(date.slice(8));

/** Today on the viewer's clock, read in the browser; empty while prerendering. */
function useToday() {
  return useSyncExternalStore(noSubscribe, localToday, () => "");
}

/** Everything on a day, by time, all-day first. */
function onDay(items: ViewItem[], date: string) {
  return items.filter((i) => occurrences(i, date, date).length).sort((a, b) => a.time.localeCompare(b.time));
}

/** Whose colour marks an item: the person whose life it's in, or none for your own plans. */
const whoseColor = (item: ViewItem) => (item.kind === "theirs" && item.people[0] ? personColor(item.people[0].color) : null);

// ——— Phone: the whole schedule on one page ———

/** Phones: the week strip (or month), then this week and later; a picked day shows just that day. */
export function PhoneSchedule({ items }: { items: ViewItem[] }) {
  const today = useToday();
  const [month, setMonth] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  if (!today) return null;
  const shown = picked ?? today;
  return (
    <div className="mx-auto max-w-xl pt-14 pb-10">
      <div className="px-7">
        <Header items={items} />
        <Calendar
          items={items}
          today={today}
          picked={shown}
          month={month}
          onToggle={() => setMonth(!month)}
          onPick={(d) => setPicked(d === picked && !month ? null : d)}
          onToday={() => setPicked(null)}
        />
      </div>
      <div className="border-t border-line px-7 pt-6">
        {month || picked ? <DayList items={items} date={shown} today={today} /> : <Upcoming items={items} today={today} />}
      </div>
    </div>
  );
}

// ——— Desktop: this week and later beside a calendar panel ———

/** Desktop's main column: this week, then later. */
export function DeskSchedule({ items }: { items: ViewItem[] }) {
  const today = useToday();
  return (
    <div className="mx-auto max-w-160 px-10 pt-8 pb-10">
      <Header items={items} desk />
      {today && (
        <div className="mt-8">
          <Upcoming items={items} today={today} />
        </div>
      )}
    </div>
  );
}

/** Desktop's panel when nothing is open: the month, then the day picked on it. */
export function CalendarPanel({ items }: { items: ViewItem[] }) {
  const today = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  if (!today) return null;
  const shown = picked ?? today;
  return (
    <>
      <Calendar items={items} today={today} picked={shown} month onPick={setPicked} onToday={() => setPicked(null)} />
      <div className="mt-6 border-t border-line pt-6">
        <DayList items={items} date={shown} today={today} />
      </div>
    </>
  );
}

// ——— Pieces ———

function Header({ items, desk }: { items: ViewItem[]; desk?: boolean }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h1 className="text-[1.75rem] font-medium">Schedule</h1>
        {desk && <p className="mt-1 text-[0.8125rem] text-muted">{items.length ? "This week, and what's coming up" : "Nothing coming up"}</p>}
      </div>
      <button
        type="button"
        onClick={() => setAdding(true)}
        aria-label="Add to schedule"
        className="flex items-center gap-1.5 rounded-full border border-line bg-paper p-2.5 text-ink transition-colors hover:bg-surface desk:mt-1 desk:px-4 desk:py-2.5 desk:text-sm desk:font-medium"
      >
        <Plus size="1.25rem" className="desk:size-4" />
        <span className="hidden desk:inline">Add to schedule</span>
      </button>
      {adding && <AddSheet onClose={() => setAdding(false)} />}
    </div>
  );
}

/** Pick what kind of thing to add: a sheet on phones, a dialog on desktop. */
export function AddSheet({ date, onClose }: { date?: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const href = (kind: string) => `/schedule/new?kind=${kind}${date ? `&date=${date}` : ""}`;
  return (
    <div className="fixed inset-0 z-30 flex items-end bg-black/25 desk:items-center desk:justify-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Add to schedule"
        onClick={(e) => e.stopPropagation()}
        className="w-full rounded-t-3xl bg-paper px-6 pt-3 pb-10 shadow-(--shadow-pop) desk:w-120 desk:rounded-3xl desk:px-10 desk:pt-8 desk:pb-10"
      >
        <div className="mx-auto mb-5 h-1 w-9 rounded-full bg-line desk:hidden" />
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-medium">Add to schedule</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="hidden rounded-full p-1.5 text-muted transition-colors hover:bg-surface hover:text-ink desk:flex"
          >
            <X size="1.25rem" />
          </button>
        </div>
        <div className="mt-5 flex flex-col gap-3">
          <PanelLink
            href={href("plan")}
            onClick={onClose}
            className="flex items-center gap-4 rounded-2xl border border-line bg-raised p-4 transition-[filter] hover:brightness-97"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface">
              <PartyPopper size="1.25rem" />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-base font-medium">Something I&apos;m doing</span>
              <span className="text-[0.8125rem] text-muted">Dinner, a trip, game night. You&apos;ll be there.</span>
            </span>
          </PanelLink>
          <PanelLink
            href={href("theirs")}
            onClick={onClose}
            className="flex items-center gap-4 rounded-2xl bg-sage p-4 text-sage-ink transition-[filter] hover:brightness-97"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-paper">
              <User size="1.25rem" />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-base font-medium">Something in someone&apos;s life</span>
              <span className="text-[0.8125rem] opacity-85">A new job, a move, a big day. It&apos;s theirs.</span>
            </span>
          </PanelLink>
        </div>
      </div>
    </div>
  );
}

type CalendarProps = {
  items: ViewItem[];
  today: string;
  picked: string;
  /** The whole month; otherwise the week holding today. */
  month: boolean;
  onToggle?: () => void;
  onPick: (date: string) => void;
  onToday: () => void;
};

/** "December ⌄" over the week strip, or over the whole month when opened. Dots mark what's on each day. */
function Calendar({ items, today, picked, month, onToggle, onPick, onToday }: CalendarProps) {
  const [shownMonth, setShownMonth] = useState(`${today.slice(0, 8)}01`);
  const first = month ? weekStart(shownMonth) : weekStart(today);
  const last = month ? addDays(weekStart(addDays(shiftMonth(shownMonth, 1), -1)), 6) : addDays(first, 6);
  const days: string[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) days.push(d);
  const marks = new Map<string, string[]>();
  for (const item of items) {
    const dot = whoseColor(item)?.dot ?? "bg-accent";
    for (const d of occurrences(item, first, last)) if (!marks.get(d)?.includes(dot)) marks.set(d, [...(marks.get(d) ?? []), dot]);
  }
  const Chevron = month ? ChevronUp : ChevronDown;
  const label = monthName(month ? shownMonth : today);

  return (
    <div className="mt-5">
      <div className="flex items-center justify-between">
        {onToggle ? (
          <button type="button" onClick={onToggle} aria-expanded={month} className="flex items-center gap-1.5 text-[1.0625rem] font-medium">
            {label}
            <Chevron size="1rem" className="text-muted" />
          </button>
        ) : (
          <p className="text-[1.0625rem] font-medium" aria-live="polite">
            {monthLabel(shownMonth).replace(` ${today.slice(0, 4)}`, "")}
          </p>
        )}
        {month ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShownMonth(shiftMonth(shownMonth, -1))}
              aria-label="Previous month"
              className="rounded-full p-1 text-muted hover:bg-surface hover:text-ink"
            >
              <ChevronLeft size="1rem" />
            </button>
            <button
              type="button"
              onClick={() => setShownMonth(shiftMonth(shownMonth, 1))}
              aria-label="Next month"
              className="rounded-full p-1 text-muted hover:bg-surface hover:text-ink"
            >
              <ChevronRight size="1rem" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShownMonth(`${today.slice(0, 8)}01`);
                onToday();
              }}
              className="ml-1 text-[0.8125rem] text-accent hover:underline"
            >
              Today
            </button>
          </div>
        ) : (
          <p className="text-[0.8125rem] text-muted">Week of the {ordinal(day(first))}</p>
        )}
      </div>
      <div className="mt-4 grid grid-cols-7 text-center text-[0.625rem] font-medium text-muted" aria-hidden>
        {LETTERS.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-y-1">
        {days.map((d) => {
          const outside = month && d.slice(0, 7) !== shownMonth.slice(0, 7);
          const isToday = d === today;
          const on = d === picked && !isToday;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onPick(d)}
              aria-label={fullDay(d)}
              aria-pressed={d === picked}
              aria-current={isToday ? "date" : undefined}
              className="group flex h-11 flex-col items-center justify-start gap-1 outline-none"
            >
              <span
                className={`flex size-8 items-center justify-center rounded-full text-[0.9375rem] transition-colors group-focus-visible:ring-2 group-focus-visible:ring-accent/40 ${
                  isToday ? "bg-accent font-medium text-on-accent" : on ? "ring-[1.5px] ring-ink" : outside ? "text-muted/50" : "group-hover:bg-surface"
                }`}
              >
                {day(d)}
              </span>
              <span className={`flex h-1 gap-0.5 ${outside ? "opacity-50" : ""}`} aria-hidden>
                {(marks.get(d) ?? []).slice(0, 3).map((dot) => (
                  <span key={dot} className={`size-1 rounded-full ${dot}`} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      {month && (
        <p className="mt-3 flex gap-4 text-xs text-muted" aria-hidden>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-accent" />
            Mine
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-sage-ink" />
            Theirs
          </span>
        </p>
      )}
    </div>
  );
}

function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
}

/** One day: its heading, what's on it, and a way to add to it. */
function DayList({ items, date, today }: { items: ViewItem[]; date: string; today: string }) {
  const [adding, setAdding] = useState(false);
  const list = onDay(items, date);
  return (
    <section aria-label={fullDay(date)} className="flex flex-col gap-3">
      <SectionLabel>
        {fullDay(date)}
        {date === today && " · Today"}
      </SectionLabel>
      {list.map((item) => (
        <Card key={item.id} item={item} />
      ))}
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="flex items-center gap-2.5 rounded-2xl border border-dashed border-line px-4 py-3.5 text-sm text-muted transition-colors hover:border-muted hover:text-ink"
      >
        <Plus size="1rem" />
        Add to {weekdayLong(date)}
      </button>
      {adding && <AddSheet date={date} onClose={() => setAdding(false)} />}
    </section>
  );
}

/** The rest of this week by day, then what's later, grouped by month. */
function Upcoming({ items, today }: { items: ViewItem[]; today: string }) {
  const [adding, setAdding] = useState(false);
  const now = useSyncExternalStore(noSubscribe, localNow, () => "");
  const happened = justHappened(items, today, now);
  const weekEnd = addDays(weekStart(today), 6);
  const week: { date: string; items: ViewItem[] }[] = [];
  for (let d = today; d <= weekEnd; d = addDays(d, 1)) {
    const list = onDay(items, d);
    if (list.length) week.push({ date: d, items: list });
  }
  // Weekly items already show every week, so Later leaves them out.
  const later = items
    .filter((item) => item.repeat !== "weekly")
    .map((item) => ({ item, next: nextOccurrence(item, addDays(weekEnd, 1)) }))
    .filter((x): x is { item: ViewItem; next: string } => !!x.next)
    .sort((a, b) => a.next.localeCompare(b.next) || a.item.time.localeCompare(b.item.time));
  const months = new Map<string, typeof later>();
  for (const l of later) months.set(l.next.slice(0, 7), [...(months.get(l.next.slice(0, 7)) ?? []), l]);

  const just = happened.length > 0 && <JustHappened list={happened} today={today} />;
  if (!week.length && !later.length) {
    return (
      <>
        {just}
        <div className="py-24 text-center">
          <p className="font-serif text-[1.375rem]">Nothing coming up.</p>
          <p className="mx-auto mt-1.5 max-w-80 text-[0.8125rem] text-muted">Your plans, and big days in other people&apos;s lives, show up here.</p>
          <button type="button" onClick={() => setAdding(true)} className="mt-3 text-[0.8125rem] text-accent hover:underline">
            Add to schedule
          </button>
          {adding && <AddSheet onClose={() => setAdding(false)} />}
        </div>
      </>
    );
  }

  return (
    <>
      {just}
      {week.length > 0 && (
        <section aria-label="This week" className="flex flex-col gap-4">
          <SectionLabel>This week</SectionLabel>
          {week.map(({ date, items }) => (
            <div key={date} className="flex gap-3">
              <div className={`w-10 shrink-0 pt-2 text-center ${date === today ? "text-accent" : ""}`}>
                <p className={`text-[0.625rem] font-medium tracking-[0.08em] uppercase ${date === today ? "" : "text-muted"}`}>
                  {date === today ? "Today" : weekdayShort(date)}
                </p>
                <p className="text-[1.375rem] leading-tight">{day(date)}</p>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                {items.map((item) => (
                  <Card key={item.id} item={item} />
                ))}
              </div>
            </div>
          ))}
        </section>
      )}
      {later.length > 0 && (
        <section aria-label="Later" className={`flex flex-col gap-2 ${week.length ? "mt-9" : ""}`}>
          <SectionLabel>Later</SectionLabel>
          {[...months].map(([key, list]) => (
            <div key={key} className="mt-2 flex flex-col">
              <p className="mb-1 text-[0.8125rem] text-muted">{key.slice(0, 4) === today.slice(0, 4) ? monthName(`${key}-01`) : monthLabel(`${key}-01`)}</p>
              {list.map(({ item, next }) => (
                <LaterRow key={item.id} item={item} date={next} />
              ))}
            </div>
          ))}
        </section>
      )}
    </>
  );
}

/** Links to an item, outlined while it's open in the panel beside the list. */
function ItemLink({ item, className, children }: { item: ViewItem; className: string; children: React.ReactNode }) {
  const href = `/schedule/${item.id}`;
  const path = usePathname();
  const open = path === href || path.startsWith(`${href}/`);
  return (
    <PanelLink href={href} aria-current={open ? "page" : undefined} className={`${className} ${open ? "ring-[1.5px] ring-ink" : ""}`}>
      {children}
    </PanelLink>
  );
}

/** Something in someone's life fills with their colour; your own plans are white cards with what you're doing. */
function Card({ item }: { item: ViewItem }) {
  const c = whoseColor(item);
  const repeat = repeatLabel(item);
  if (c) {
    const whose = item.people[0];
    return (
      <ItemLink item={item} className={`flex items-center gap-3 rounded-2xl px-3 py-3 transition-[filter] hover:brightness-97 ${c.fill} ${c.ink}`}>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-paper font-serif text-[0.9375rem]">{initials(whose.name)}</span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[0.9375rem] font-medium">{item.title}</span>
          <span className="text-xs opacity-85">
            {item.time ? timeLabel(item.time) : "All day"}
            {repeat && ` · ${repeat}`}
          </span>
        </span>
      </ItemLink>
    );
  }
  const activity = item.activities[0];
  return (
    <ItemLink item={item} className="flex items-start gap-3 rounded-2xl border border-line bg-raised px-3 py-3 transition-colors hover:border-muted/60">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface">
        {activity ? <ActivityIcon icon={activity.icon} size="1.125rem" /> : <PartyPopper size="1.125rem" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[0.9375rem] font-medium">{item.title}</span>
          {item.time && <span className="shrink-0 text-[0.8125rem] font-medium">{timeLabel(item.time)}</span>}
        </span>
        {item.people.length > 0 ? (
          <span className="flex items-center gap-2 text-xs text-muted">
            <Faces people={item.people} />
            <span className="truncate">{item.people.map((p) => firstName(p.name)).join(", ")}</span>
          </span>
        ) : (
          item.places[0] && (
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <MapPin size="0.75rem" />
              {item.places[0].title}
            </span>
          )
        )}
        {repeat && (
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <RepeatIcon size="0.75rem" />
            {repeat}
          </span>
        )}
      </span>
    </ItemLink>
  );
}

/** A compact row: the day, a dot (or whose face), the title, and the time or how many years it's been. */
function LaterRow({ item, date }: { item: ViewItem; date: string }) {
  const c = whoseColor(item);
  const years = item.repeat === "yearly" ? Number(date.slice(0, 4)) - Number(item.date.slice(0, 4)) : 0;
  return (
    <ItemLink item={item} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface/60">
      <span className="w-6 shrink-0 text-[0.9375rem]">{day(date)}</span>
      <span className="flex w-5 shrink-0 justify-center">
        {c ? (
          <span className={`flex size-5 items-center justify-center rounded-full font-serif text-[0.5rem] ${c.fill} ${c.ink}`}>
            {initials(item.people[0].name)}
          </span>
        ) : (
          <span className="size-1.5 rounded-full bg-accent" />
        )}
      </span>
      <span className={`min-w-0 flex-1 truncate text-[0.9375rem] ${c ? `font-medium ${c.ink}` : ""}`}>{item.title}</span>
      <span className="flex shrink-0 items-center gap-1 text-xs text-muted">
        {years > 0 ? (
          <>
            <RepeatIcon size="0.75rem" />
            {years} {years === 1 ? "year" : "years"}
          </>
        ) : item.time ? (
          timeLabel(item.time)
        ) : (
          "All day"
        )}
      </span>
    </ItemLink>
  );
}

/** Plans that just happened, each with Log it, which opens the journal filled in from it. */
function JustHappened({ list, today }: { list: { item: ViewItem; date: string }[]; today: string }) {
  return (
    <section aria-label="Just happened" className="mb-8 flex flex-col gap-3 border-b border-line pb-6">
      <p className="flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.12em] text-accent uppercase">
        <span className="size-1.5 rounded-full bg-current" />
        Just happened
      </p>
      {list.map(({ item, date }) => {
        const who = item.people[0];
        const c = who ? personColor(who.color) : null;
        const where = item.places[0]?.title ?? item.people.map((p) => firstName(p.name)).join(", ");
        const when = `${relativeDay(date, today)}${item.time ? `, ${timeLabel(item.time)}` : ""}`;
        return (
          <div key={`${item.id}-${date}`} className="flex items-center gap-3">
            <PanelLink
              href={`/schedule/${item.id}`}
              className="-mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1 transition-colors hover:bg-surface/60"
            >
              {who && c ? (
                <span className={`flex size-6 shrink-0 items-center justify-center rounded-full font-serif text-[0.5625rem] ${c.fill} ${c.ink}`}>
                  {initials(who.name)}
                </span>
              ) : (
                <span className="flex size-6 shrink-0 items-center justify-center">
                  <span className="size-1.5 rounded-full bg-accent" />
                </span>
              )}
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[0.9375rem] font-medium">{item.title}</span>
                <span className="truncate text-xs text-muted">{where ? `${when} · ${where}` : when}</span>
              </span>
            </PanelLink>
            <Link
              href={`/write?event=${item.id}&date=${date}`}
              aria-label={`Log ${item.title}`}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-[0.8125rem] font-medium text-on-accent transition hover:brightness-110 active:scale-[0.98]"
            >
              <PenLine size="0.875rem" />
              Log it
            </Link>
          </div>
        );
      })}
    </section>
  );
}
