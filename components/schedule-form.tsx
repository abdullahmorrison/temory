"use client";

import {
  useActionState,
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ScheduleFormState } from "@/app/(app)/schedule/actions";
import { DatePicker } from "@/components/date-picker";
import { useCloseOnDone } from "@/components/nav-stack";
import { SectionLabel } from "@/components/section-label";
import { TimePicker } from "@/components/time-picker";
import { WithActivities } from "@/components/with-activities";
import { WithPeople } from "@/components/with-people";
import { WithPlaces } from "@/components/with-places";
import { localNow, localToday, longDate, timeLabel } from "@/lib/dates";
import {
  REPEAT_LABELS,
  REPEATS,
  type Repeat,
  type ScheduleKind,
} from "@/lib/occurrences";

type Props = {
  action: (
    prev: ScheduleFormState,
    form: FormData,
  ) => Promise<ScheduleFormState>;
  kind: ScheduleKind;
  people: {
    id: number;
    name: string;
    color: number;
    endedAt?: string | null;
  }[];
  activities: { id: number; name: string; icon: string }[];
  places: { id: number; title: string }[];
  submitLabel: string;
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

const noSubscribe = () => () => {};
const noop = () => {};

export function ScheduleForm({
  action,
  kind,
  people,
  activities,
  places,
  submitLabel,
  defaults,
}: Props) {
  const [state, formAction, pending] = useActionState(
    useCloseOnDone(action),
    {},
  );
  // Today comes from the viewer's clock, so it's read in the browser, never at build time.
  const today = useSyncExternalStore(noSubscribe, localToday, () => "");
  const now = useSyncExternalStore(noSubscribe, localNow, () => "");
  const [picked, setPicked] = useState<string | null>(defaults?.date || null);
  const date = picked ?? today;
  const [time, setTime] = useState(defaults?.time ?? "");
  const [repeat, setRepeat] = useState<Repeat>(defaults?.repeat ?? "never");
  const [personIds, setPersonIds] = useState(defaults?.personIds ?? []);
  const [activityIds, setActivityIds] = useState(defaults?.activityIds ?? []);
  const [placeIds, setPlaceIds] = useState(defaults?.placeIds ?? []);
  // Held here so a failed save, which resets the form, keeps what was typed.
  const [title, setTitle] = useState(defaults?.title ?? "");
  const [notes, setNotes] = useState(defaults?.notes ?? "");
  const plan = kind === "plan";

  return (
    <form action={formAction} className="flex flex-col gap-8">
      <input type="hidden" name="kind" value={kind} />
      <input
        name="title"
        required
        autoFocus={!defaults?.title}
        autoComplete="off"
        placeholder={plan ? "What's the plan?" : "What's happening?"}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="min-w-0 border-b border-line bg-transparent pb-2 font-serif text-3xl outline-none placeholder:text-muted/60 focus:border-ink"
      />

      {!plan && (
        <div className="flex flex-col gap-3">
          <SectionLabel as="span">In whose life</SectionLabel>
          <WithPeople
            people={people}
            chosen={personIds}
            onChange={setPersonIds}
          />
        </div>
      )}

      <div className="flex flex-col gap-3">
        <SectionLabel as="span">When</SectionLabel>
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          <DateButton date={date} today={today} onChange={setPicked} />
          <TimeButton time={time} now={now} onChange={setTime} />
          {time && (
            <button
              type="button"
              onClick={() => setTime("")}
              className="text-[0.8125rem] text-muted hover:text-ink"
            >
              All day
            </button>
          )}
        </div>
        <input type="hidden" name="date" value={date} />
        <input type="hidden" name="time" value={time} />
      </div>

      <div className="flex flex-col gap-3">
        <SectionLabel as="span">Repeats</SectionLabel>
        <div
          role="radiogroup"
          aria-label="Repeats"
          className="flex gap-0.5 rounded-full bg-surface p-1"
        >
          {REPEATS.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={r === repeat}
              onClick={() => setRepeat(r)}
              className={`flex-1 rounded-full py-1.75 text-sm transition-colors ${
                r === repeat
                  ? "bg-paper font-medium text-ink shadow-(--shadow-avatar)"
                  : "text-muted hover:text-ink"
              }`}
            >
              {r === "never" ? "Once" : REPEAT_LABELS[r]}
            </button>
          ))}
        </div>
        <input type="hidden" name="repeat" value={repeat} />
      </div>

      <div className="flex flex-col gap-2">
        {plan && (
          <WithPeople
            label="with"
            empty="just me"
            people={people}
            chosen={personIds}
            onChange={setPersonIds}
          />
        )}
        <WithActivities
          activities={activities}
          chosen={activityIds}
          linked={[]}
          onChange={setActivityIds}
          onLock={noop}
        />
        <WithPlaces places={places} chosen={placeIds} onChange={setPlaceIds} />
      </div>
      {personIds.map((id) => (
        <input key={id} type="hidden" name="personIds" value={id} />
      ))}
      {activityIds.map((id) => (
        <input key={id} type="hidden" name="activityIds" value={id} />
      ))}
      {placeIds.map((id) => (
        <input key={id} type="hidden" name="placeIds" value={id} />
      ))}

      <label className="flex flex-col gap-3">
        <SectionLabel as="span">Notes</SectionLabel>
        <textarea
          name="notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={
            plan
              ? "Who brings what, what to remember…"
              : "What to ask about, how to help…"
          }
          className="resize-none bg-transparent font-serif text-lg leading-relaxed outline-none placeholder:text-muted/60"
        />
      </label>

      {state.error && (
        <p className="text-sm text-accent" aria-live="polite">
          {state.error}
        </p>
      )}

      <button
        disabled={pending || !date}
        className="self-start rounded-full bg-accent px-6 py-3 text-sm font-medium text-on-accent transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}

const headingButton =
  "rounded-lg font-serif text-[1.375rem] italic underline-offset-4 decoration-line hover:underline";

/** The date in italics; tapping it opens a calendar under it. */
function DateButton({
  date,
  today,
  onChange,
}: {
  date: string;
  today: string;
  onChange: (date: string) => void;
}) {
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

/** The time beside the date, or Add time when it's all day; tapping it opens the wheels. */
function TimeButton({
  time,
  now,
  onChange,
}: {
  time: string;
  now: string;
  onChange: (time: string) => void;
}) {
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
        className={`${headingButton} ${open ? "text-ink underline" : time ? "text-muted" : "text-accent"}`}
      >
        {time ? timeLabel(time) : "Add time"}
      </button>
      {open && (
        <TimePicker
          time={time}
          now={now}
          opener={button}
          onPick={onChange}
          onClose={close}
        />
      )}
    </div>
  );
}
