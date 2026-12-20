import { Suspense } from "react";
import { editScheduleItem, removeScheduleItem } from "@/app/(app)/schedule/actions";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Panel } from "@/components/panel";
import { ScheduleForm } from "@/components/schedule-form";
import { signedIn } from "@/lib/session";
import { linkable } from "../../form-data";
import { itemFromParams } from "../data";

async function Edit({ params }: { params: Promise<{ id: string }> }) {
  const my = await signedIn();
  const item = await itemFromParams(params);
  const defaults = {
    title: item.kind === "theirs" ? item.title : "",
    date: item.date,
    time: item.time,
    repeat: item.repeat,
    notes: item.notes,
    personIds: item.people.map((p) => p.id),
    activityIds: item.activities.map((a) => a.id),
    placeIds: item.places.map((p) => p.id),
  };
  return (
    <Panel>
      {/* Keyed by what's saved: Next keeps a left page alive with its state, so a reopened form would hold the values from before. */}
      <ScheduleForm
        key={JSON.stringify(defaults)}
        action={editScheduleItem.bind(null, item.id)}
        kind={item.kind}
        {...linkable(my)}
        closeHref={`/schedule/${item.id}`}
        defaults={defaults}
      />
      <div className="mt-14 mb-28 border-t border-line pt-6 desk:mb-20">
        <ConfirmDelete label={`Delete ${item.title}`} warning={`Delete ${item.title}?`} action={removeScheduleItem.bind(null, item.id)} />
      </div>
    </Panel>
  );
}

export default function EditSchedulePage(props: PageProps<"/schedule/[id]/edit">) {
  return (
    <Suspense>
      <Edit params={props.params} />
    </Suspense>
  );
}
