"use client";

import { Check, MapPin, Repeat as RepeatIcon, Search, Sparkles, User, UserPlus, X } from "lucide-react";
import { useActionState, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ScheduleFormState } from "@/app/(app)/schedule/actions";
import { ActivityIcon } from "@/components/activity-icon";
import { DatePicker } from "@/components/date-picker";
import { CloseLink, useCloseOnDone } from "@/components/nav-stack";
import { TimePicker } from "@/components/time-picker";
import { localNow, localToday, longDate, timeLabel } from "@/lib/dates";
import { firstName, initials } from "@/lib/names";
import { REPEATS, relativeDay, repeatLabel, type Repeat, type ScheduleKind } from "@/lib/occurrences";
import { personColor } from "@/lib/person-colors";

type Person = { id: number; name: string; color: number; endedAt?: string | null };
type Activity = { id: number; name: string; icon: string };
type Place = { id: number; title: string };

type Props = {
  action: (prev: ScheduleFormState, form: FormData) => Promise<ScheduleFormState>;
  kind: ScheduleKind;
  people: Person[];
  activities: Activity[];
  places: Place[];
  closeHref: string;
  defaults?: {
    title?: string;
    date?: string;
    time?: string;
    repeat?: Repeat;
    notes?: string;
    personIds?: number[];
    activityIds?: number[];
    placeIds?: number[];
  };
};

type Sheet = "whose" | "who" | "doing" | "where" | "repeats" | null;

const noSubscribe = () => () => {};

/**
 * A plan is written like a journal entry under its date, with who, what and where as chips. Something in
 * someone's life opens in that person's colour, with whose it is and what's happening at the top.
 */
export function ScheduleForm({ action, kind, people, activities, places, closeHref, defaults }: Props) {
  const [state, formAction, pending] = useActionState(useCloseOnDone(action), {});
  // Today comes from the viewer's clock, so it's read in the browser, never at build time.
  const today = useSyncExternalStore(noSubscribe, localToday, () => "");
  const now = useSyncExternalStore(noSubscribe, localNow, () => "");
  const [picked, setPicked] = useState<string | null>(defaults?.date || null);
  const date = picked ?? today;
  const [time, setTime] = useState(defaults?.time ?? "");
  const [repeat, setRepeat] = useState<Repeat>(defaults?.repeat ?? "never");
  // Held here so a failed save, which resets the form, keeps what was typed.
  const [title, setTitle] = useState(defaults?.title ?? "");
  const [notes, setNotes] = useState(defaults?.notes ?? "");
  const plan = kind === "plan";
  // For something in someone's life, the first person is whose it is.
  const [whose, setWhose] = useState<number | null>(plan ? null : (defaults?.personIds?.[0] ?? null));
  const [others, setOthers] = useState(plan ? (defaults?.personIds ?? []) : (defaults?.personIds?.slice(1) ?? []));
  const [activityIds, setActivityIds] = useState(defaults?.activityIds ?? []);
  const [placeIds, setPlaceIds] = useState(defaults?.placeIds ?? []);
  // A new item in someone's life starts by asking whose.
  const [sheet, setSheet] = useState<Sheet>(!plan && !defaults?.personIds?.length ? "whose" : null);

  const byId = new Map(people.map((p) => [p.id, p]));
  const owner = whose === null ? undefined : byId.get(whose);
  const c = owner ? personColor(owner.color) : null;
  const personIds = [...(whose === null ? [] : [whose]), ...others.filter((id) => id !== whose)];
  const current = people.filter((p) => !p.endedAt);
  const toggle = (ids: number[], id: number) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  const closeSheet = useCallback(() => setSheet(null), []);

  const save = (
    <button
      disabled={pending || !date}
      className={`rounded-full px-3 py-1.5 text-[0.9375rem] font-medium transition-colors hover:bg-surface/60 disabled:opacity-50 ${c ? c.ink : "text-accent"}`}
    >
      {pending ? "Saving…" : "Save"}
    </button>
  );
  const close = (
    <CloseLink href={closeHref} aria-label="Close" className={`-ml-1.5 rounded-full p-1.5 transition-colors hover:bg-surface/60 ${c ? c.ink : "text-ink"}`}>
      <X size="1.375rem" />
    </CloseLink>
  );

  return (
    <form action={formAction} className="flex flex-col">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={time} />
      <input type="hidden" name="repeat" value={repeat} />
      {personIds.map((id) => (
        <input key={id} type="hidden" name="personIds" value={id} />
      ))}
      {activityIds.map((id) => (
        <input key={id} type="hidden" name="activityIds" value={id} />
      ))}
      {placeIds.map((id) => (
        <input key={id} type="hidden" name="placeIds" value={id} />
      ))}

      {plan ? (
        <>
          <div className="flex items-center justify-between">
            {close}
            {save}
          </div>
          <Eyebrow className="mt-6 text-accent">
            Plan
            {date && today && ` · ${relativeDay(date, today)}`}
          </Eyebrow>
        </>
      ) : (
        <div className={`-mx-7 -mt-12 px-7 pt-12 pb-6 desk:-mx-9 desk:-mt-8 desk:px-9 desk:pt-8 ${c ? `${c.fill} ${c.ink}` : "bg-surface"}`}>
          <div className="flex items-center justify-between">
            {close}
            {save}
          </div>
          <Eyebrow className="mt-5">In someone&apos;s life</Eyebrow>
          <div className="mt-4 flex items-center gap-4">
            <span
              className={`flex size-14 shrink-0 items-center justify-center rounded-full font-serif text-xl ${owner ? "bg-paper" : "border border-dashed border-current/40"}`}
            >
              {owner ? initials(owner.name) : <User size="1.375rem" />}
            </span>
            <div className="flex flex-col items-start">
              {owner && <span className="text-xl font-medium">{owner.name}</span>}
              <button
                type="button"
                onClick={() => setSheet("whose")}
                className={owner ? "text-[0.8125rem] opacity-85 hover:underline" : "text-[1.0625rem] font-medium hover:underline"}
              >
                {owner ? "Change person" : "Whose life is it in?"}
              </button>
            </div>
          </div>
          <input
            name="title"
            required
            autoComplete="off"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={owner ? `What's happening for ${firstName(owner.name)}?` : "What's happening?"}
            className="mt-5 w-full border-b border-current/30 bg-transparent pb-2 font-serif text-[1.875rem] leading-tight outline-none placeholder:text-current/45 focus:border-current"
          />
          <p className="mt-2 text-xs opacity-85">A new job, a move, an exam, a hospital stay, an anniversary…</p>
        </div>
      )}

      <div className={`relative flex flex-wrap items-baseline gap-x-2.5 ${plan ? "mt-1.5" : "mt-6"}`}>
        <DateHeading date={date} today={today} onChange={setPicked} />
        <TimeHeading time={time} now={now} onChange={setTime} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 empty:hidden">
        {(plan ? personIds : others).map((id) => {
          const p = byId.get(id);
          if (!p) return null;
          const pc = personColor(p.color);
          return (
            <Chip key={id} label={p.name} onRemove={() => setOthers(others.filter((x) => x !== id))}>
              <span className={`flex size-4.5 items-center justify-center rounded-full font-serif text-[0.4375rem] ${pc.fill} ${pc.ink}`}>
                {initials(p.name)}
              </span>
              {firstName(p.name)}
            </Chip>
          );
        })}
        {activityIds.map((id) => {
          const a = activities.find((x) => x.id === id);
          return (
            a && (
              <Chip key={id} label={a.name} onRemove={() => setActivityIds(activityIds.filter((x) => x !== id))}>
                <ActivityIcon icon={a.icon} size="0.875rem" />
                {a.name}
              </Chip>
            )
          );
        })}
        {placeIds.map((id) => {
          const p = places.find((x) => x.id === id);
          return (
            p && (
              <Chip key={id} label={p.title} onRemove={() => setPlaceIds(placeIds.filter((x) => x !== id))}>
                <MapPin size="0.875rem" />
                {p.title}
              </Chip>
            )
          );
        })}
        {repeat !== "never" && (
          <Chip label="repeat" onRemove={() => setRepeat("never")}>
            <RepeatIcon size="0.875rem" />
            {repeatLabel({ date: date || "2000-01-02", repeat })}
          </Chip>
        )}
      </div>

      <textarea
        name="notes"
        rows={plan ? 6 : 4}
        autoFocus={plan && !defaults?.notes}
        required={plan}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        aria-label={plan ? "What's the plan?" : "Notes"}
        placeholder={plan ? "What's the plan? Who's coming, what to bring…" : "Notes…"}
        className="mt-5 resize-none bg-transparent font-serif text-lg leading-[1.75] outline-none placeholder:text-muted/60"
      />

      {state.error && (
        <p className="mt-2 text-sm text-accent" aria-live="polite">
          {state.error}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-line bg-paper pt-3 pb-[max(env(safe-area-inset-bottom),14px)] desk:left-auto desk:w-110 desk:justify-start desk:gap-2 desk:border-l desk:px-7">
        <Tool Icon={UserPlus} label={plan ? "Who" : "Who else"} onClick={() => setSheet("who")} />
        <Tool Icon={Sparkles} label="Doing" onClick={() => setSheet("doing")} />
        <Tool Icon={MapPin} label="Where" onClick={() => setSheet("where")} />
        <Tool Icon={RepeatIcon} label="Repeats" onClick={() => setSheet("repeats")} />
      </div>

      {sheet === "whose" && (
        <PickerSheet
          title="Whose life is it in?"
          options={current.filter((p) => !others.includes(p.id)).map((p) => ({ id: p.id, label: p.name, leading: <Dot color={p.color} /> }))}
          chosen={whose === null ? [] : [whose]}
          empty="Add people first"
          onPick={(id) => {
            setWhose(id);
            setSheet(null);
          }}
          onClose={closeSheet}
        />
      )}
      {sheet === "who" && (
        <PickerSheet
          title={plan ? "Who's coming" : "Who else"}
          options={current.filter((p) => p.id !== whose).map((p) => ({ id: p.id, label: p.name, leading: <Dot color={p.color} /> }))}
          chosen={others}
          empty="Add people first"
          onPick={(id) => setOthers(toggle(others, id))}
          onClose={closeSheet}
        />
      )}
      {sheet === "doing" && (
        <PickerSheet
          title="Doing"
          options={activities.map((a) => ({ id: a.id, label: a.name, leading: <ActivityIcon icon={a.icon} size="1rem" /> }))}
          chosen={activityIds}
          empty="Add activities first"
          onPick={(id) => setActivityIds(toggle(activityIds, id))}
          onClose={closeSheet}
        />
      )}
      {sheet === "where" && (
        <PickerSheet
          title="Where"
          options={places.map((p) => ({ id: p.id, label: p.title, leading: <MapPin size="1rem" /> }))}
          chosen={placeIds}
          empty="Add places first"
          onPick={(id) => setPlaceIds(toggle(placeIds, id))}
          onClose={closeSheet}
        />
      )}
      {sheet === "repeats" && (
        <PickerSheet
          title="Repeats"
          search={false}
          options={REPEATS.map((r, i) => ({ id: i, label: r === "never" ? "Doesn't repeat" : repeatLabel({ date: date || "2000-01-02", repeat: r }) }))}
          chosen={[REPEATS.indexOf(repeat)]}
          onPick={(i) => {
            setRepeat(REPEATS[i]);
            setSheet(null);
          }}
          onClose={closeSheet}
        />
      )}
    </form>
  );
}

function Eyebrow({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <p className={`flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.12em] uppercase ${className}`}>
      <span className="size-1.5 rounded-full bg-current" />
      {children}
    </p>
  );
}

/** Something linked to the item; tapping it takes it off. */
function Chip({ label, onRemove, children }: { label: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove ${label}`}
      className="flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[0.8125rem] font-medium transition-[filter] hover:brightness-95"
    >
      {children}
    </button>
  );
}

function Tool({ Icon, label, onClick }: { Icon: typeof User; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[0.8125rem] whitespace-nowrap text-muted transition-colors hover:bg-surface hover:text-ink"
    >
      <Icon size="1.125rem" className="text-ink" />
      {label}
    </button>
  );
}

function Dot({ color }: { color: number }) {
  return <span className={`size-2.5 rounded-full ring-1 ring-black/5 ${personColor(color).fill}`} />;
}

type Option = { id: number; label: string; leading?: React.ReactNode };

/** A sheet from the bottom on phones, a dialog on desktop, listing what can be picked, with a search. */
function PickerSheet({
  title,
  options,
  chosen,
  onPick,
  onClose,
  empty = "Nothing to pick",
  search = true,
}: {
  title: string;
  options: Option[];
  chosen: number[];
  onPick: (id: number) => void;
  onClose: () => void;
  empty?: string;
  search?: boolean;
}) {
  const [query, setQuery] = useState("");
  const shown = options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/25 desk:items-center desk:justify-center" onClick={onClose}>
      <div
        role="dialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full rounded-t-3xl bg-paper px-6 pt-3 pb-8 text-ink shadow-(--shadow-pop) desk:w-110 desk:rounded-3xl desk:pt-7"
      >
        <div className="mx-auto mb-5 h-1 w-9 rounded-full bg-line desk:hidden" />
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-medium">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-[0.9375rem] font-medium text-accent hover:bg-surface">
            Done
          </button>
        </div>
        {search && (
          <label className="mt-4 flex items-center gap-2.5 rounded-xl bg-surface px-3.5 py-2.5 text-muted">
            <Search size="1.125rem" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && shown[0]) {
                  e.preventDefault();
                  onPick(shown[0].id);
                  setQuery("");
                }
              }}
              placeholder="Search"
              className="min-w-0 flex-1 bg-transparent text-[0.9375rem] text-ink outline-none placeholder:text-muted"
            />
          </label>
        )}
        <ul className="mt-3 flex max-h-[45dvh] flex-col overflow-y-auto">
          {shown.length === 0 && <li className="py-4 text-center text-sm text-muted">{options.length ? "Nothing matches" : empty}</li>}
          {shown.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={chosen.includes(o.id)}
                onClick={() => onPick(o.id)}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left text-[0.9375rem] hover:bg-surface"
              >
                {o.leading && <span className="flex w-5 justify-center">{o.leading}</span>}
                <span className="flex-1">{o.label}</span>
                {chosen.includes(o.id) && <Check size="1.125rem" className="text-accent" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const headingButton = "rounded-lg font-serif text-[1.625rem] italic underline-offset-4 decoration-line hover:underline";

/** The date in italics; tapping it opens a calendar under it. */
function DateHeading({ date, today, onChange }: { date: string; today: string; onChange: (date: string) => void }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);
  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        disabled={!date}
        className={`${headingButton} ${open ? "underline" : ""}`}
      >
        {date ? longDate(date) : " "}
      </button>
      {open && (
        <DatePicker
          date={date}
          today={today}
          onClose={close}
          onPick={(d) => {
            onChange(d);
            close(true);
          }}
        />
      )}
    </div>
  );
}

/** The time beside the date: All day until one is picked. */
function TimeHeading({ time, now, onChange }: { time: string; now: string; onChange: (time: string) => void }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);
  return (
    <div className="relative flex items-baseline gap-1">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={`${headingButton} text-muted ${open ? "text-ink underline" : ""}`}
      >
        {time ? timeLabel(time) : "All day"}
      </button>
      {time && (
        <button type="button" onClick={() => onChange("")} aria-label="Make it all day" className="rounded-full p-1 text-muted hover:bg-surface hover:text-ink">
          <X size="0.875rem" />
        </button>
      )}
      {open && <TimePicker time={time} now={now} opener={button} onPick={onChange} onClose={close} />}
    </div>
  );
}
