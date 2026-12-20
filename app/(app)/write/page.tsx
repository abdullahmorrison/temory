import { Suspense } from "react";
import { addMoment } from "@/app/(app)/journal/actions";
import { activitiesForPicker, peopleForPicker } from "@/app/(app)/journal/data";
import { MomentForm } from "@/components/moment-form";
import { isDate } from "@/lib/dates";
import { getScheduleItem } from "@/lib/schedule";
import { signedIn } from "@/lib/session";

type Params = Promise<Record<string, string | string[] | undefined>>;

/** Opened from Log it on the schedule (?event=…&date=…), the form starts from that event: its day, time, people and activities. */
async function Write({ searchParams }: { searchParams: Params }) {
  const people = await peopleForPicker(); // also waits for the request, before reading the event
  const activities = await activitiesForPicker();
  const params = await searchParams;
  const id = Number(params.event);
  const event = Number.isInteger(id) && id > 0 ? getScheduleItem(await signedIn(), id) : undefined;
  if (!event) return <MomentForm action={addMoment} people={people} activities={activities} closeHref="/journal" />;
  const date = typeof params.date === "string" && isDate(params.date) ? params.date : event.date;
  const defaults = {
    body: "",
    date,
    time: event.time,
    personIds: event.people.map((p) => p.id),
    viaMention: [],
    activityIds: event.activities.map((a) => a.id),
    activityViaMention: [],
  };
  return (
    <MomentForm
      action={addMoment}
      people={people}
      activities={activities}
      closeHref="/schedule"
      back="/schedule"
      event={{ id: event.id, title: event.title }}
      defaults={defaults}
    />
  );
}

export default function WritePage(props: PageProps<"/write">) {
  return (
    <div className="mx-auto max-w-xl px-7 pt-12 pb-10 desk:pt-8">
      <Suspense>
        <Write searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
