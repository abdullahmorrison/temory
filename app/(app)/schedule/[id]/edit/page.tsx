import { Suspense } from "react";
import {
  editScheduleItem,
  removeScheduleItem,
} from "@/app/(app)/schedule/actions";
import { BackLink } from "@/components/back-link";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Panel } from "@/components/panel";
import { ScheduleForm } from "@/components/schedule-form";
import { signedIn } from "@/lib/session";
import { linkable } from "../../form-data";
import { itemFromParams } from "../data";

async function Edit({ params }: { params: Promise<{ id: string }> }) {
  const my = await signedIn();
  const item = await itemFromParams(params);
  const back = `/schedule/${item.id}`;
  const defaults = {
    title: item.title,
    date: item.date,
    time: item.time,
    repeat: item.repeat,
    notes: item.notes,
    personIds: item.people.map((p) => p.id),
    activityIds: item.activities.map((a) => a.id),
    placeIds: item.places.map((p) => p.id),
  };
  return (
    <Panel close={{ href: back, label: `Back to ${item.title}` }}>
      <BackLink href={back} label={`Back to ${item.title}`} />
      <h1 className="mt-6 mb-10 pr-10 text-2xl font-medium desk:mt-0 desk:mb-9 desk:text-[1.375rem]">
        Edit {item.title}
      </h1>
      {/* Keyed by what's saved: Next keeps a left page alive with its state, so a reopened form would hold the values from before. */}
      <ScheduleForm
        key={JSON.stringify(defaults)}
        action={editScheduleItem.bind(null, item.id)}
        kind={item.kind}
        {...linkable(my)}
        submitLabel="Save"
        defaults={defaults}
      />
      <div className="mt-14 border-t border-line pt-6">
        <ConfirmDelete
          label={`Delete ${item.title}`}
          warning={`Delete ${item.title}?`}
          action={removeScheduleItem.bind(null, item.id)}
        />
      </div>
    </Panel>
  );
}

export default function EditSchedulePage(
  props: PageProps<"/schedule/[id]/edit">,
) {
  return (
    <Suspense>
      <Edit params={props.params} />
    </Suspense>
  );
}
