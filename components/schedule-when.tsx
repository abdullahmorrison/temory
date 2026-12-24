"use client";

import { useSyncExternalStore } from "react";
import { localToday, longDate, timeLabel } from "@/lib/dates";
import { nextOccurrence, relativeDay, type Repeat } from "@/lib/occurrences";

type When = { date: string; time: string; repeat: Repeat };
const noSubscribe = () => () => {};

/** The day an item is shown for: a repeating one's next time from today, a one-off its own day. */
function useShownDay(item: When) {
  const today = useSyncExternalStore(noSubscribe, localToday, () => "");
  return { today, date: (today && item.repeat !== "never" && nextOccurrence(item, today)) || item.date };
}

/** "Tomorrow", "In 6 days", "3 days ago"; read on the viewer's clock. */
export function RelativeDay({ item }: { item: When }) {
  const { today, date } = useShownDay(item);
  return today ? <> · {relativeDay(date, today)}</> : null;
}

/** "Tuesday, December 15  7:30 PM", the date in italics and the time muted. */
export function DateLine({ item }: { item: When }) {
  const { date } = useShownDay(item);
  return (
    <p className="font-serif text-[1.625rem] leading-tight italic">
      {longDate(date)} <span className="ml-1.5 text-muted">{item.time ? timeLabel(item.time) : "All day"}</span>
    </p>
  );
}
