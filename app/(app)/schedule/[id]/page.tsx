import { ChevronRight, MapPin } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ActivityIcon } from "@/components/activity-icon";
import { BackLink } from "@/components/back-link";
import { EmojiBadge } from "@/components/emoji-badge";
import { Panel } from "@/components/panel";
import { SectionLabel } from "@/components/section-label";
import { longDate, timeLabel } from "@/lib/dates";
import { firstName, initials } from "@/lib/names";
import { REPEAT_LABELS } from "@/lib/occurrences";
import { personColor } from "@/lib/person-colors";
import type { ScheduleItem } from "@/lib/schedule";
import { tierLabel } from "@/lib/tiers";
import { itemFromParams } from "./data";

/** "Saturday, December 20 · 2:00 PM · Every week" */
function when(item: ScheduleItem) {
  return [
    longDate(item.date),
    item.time ? timeLabel(item.time) : "All day",
    item.repeat === "never" ? "" : REPEAT_LABELS[item.repeat],
  ]
    .filter(Boolean)
    .join(" · ");
}

function PersonRow({ person: p }: { person: ScheduleItem["people"][number] }) {
  const c = personColor(p.color);
  return (
    <Link
      href={`/people/${p.id}`}
      className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-surface/60"
    >
      <span
        className={`relative flex size-10 shrink-0 items-center justify-center rounded-full font-serif text-[0.9375rem] ring-2 ring-halo ${c.fill} ${c.ink}`}
      >
        {initials(p.name)}
        <EmojiBadge emoji={p.emoji} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[0.9375rem]">{p.name}</span>
        <span className="text-xs text-muted">{tierLabel(p.closeness)}</span>
      </span>
      <ChevronRight size="1.125rem" className="shrink-0 text-muted" />
    </Link>
  );
}

function Chip({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-1.5 rounded-md bg-surface px-2.5 py-1 text-[0.8125rem] font-medium transition-[filter] hover:brightness-95"
    >
      {children}
    </Link>
  );
}

async function Item({ params }: { params: Promise<{ id: string }> }) {
  const item = await itemFromParams(params);
  const edit = `/schedule/${item.id}/edit`;
  const [whose, ...others] =
    item.kind === "theirs" ? item.people : [undefined, ...item.people];
  const c = whose ? personColor(whose.color) : null;
  return (
    <Panel close={{ href: "/schedule", label: "Close" }}>
      <div className="flex items-center justify-between desk:-ml-3 desk:pr-10">
        <BackLink href="/schedule" label="Back to schedule" />
        <Link
          href={edit}
          className="rounded-full px-3 py-1 text-sm text-muted transition-colors hover:bg-surface hover:text-ink"
        >
          Edit
        </Link>
      </div>

      <p
        className={`mt-6 text-[0.6875rem] font-medium tracking-[0.12em] uppercase ${c ? c.ink : "text-accent"}`}
      >
        {whose ? `In ${firstName(whose.name)}'s life` : "Something I'm doing"}
      </p>
      <h1 className="mt-1 text-[1.75rem] font-medium desk:text-2xl">
        {item.title}
      </h1>
      <p className="mt-1 font-serif text-[1.0625rem] text-muted italic">
        {when(item)}
      </p>

      {whose && (
        <section className="mt-8 flex flex-col gap-2.5">
          <SectionLabel>Whose</SectionLabel>
          <PersonRow person={whose} />
        </section>
      )}

      {others.length > 0 && (
        <section className="mt-8 flex flex-col gap-2.5">
          <SectionLabel>{whose ? "Also" : "With"}</SectionLabel>
          <ul className="flex flex-col">
            {others.map(
              (p) =>
                p && (
                  <li key={p.id}>
                    <PersonRow person={p} />
                  </li>
                ),
            )}
          </ul>
        </section>
      )}

      {(item.activities.length > 0 || item.places.length > 0) && (
        <section className="mt-8 flex flex-col gap-2.5">
          <SectionLabel>Doing &amp; where</SectionLabel>
          <div className="flex flex-wrap gap-1.5">
            {item.activities.map((a) => (
              <Chip key={a.id} href={`/activities/${a.id}`}>
                <ActivityIcon icon={a.icon} size="0.875rem" />
                {a.name}
              </Chip>
            ))}
            {item.places.map((p) => (
              <Chip key={p.id} href={`/places?place=${p.id}`}>
                <MapPin size="0.875rem" />
                {p.title}
              </Chip>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10 flex flex-col gap-2.5">
        <SectionLabel>Notes</SectionLabel>
        {item.notes ? (
          <p className="font-serif text-[1.0625rem] leading-[1.6875rem] whitespace-pre-line">
            {item.notes}
          </p>
        ) : (
          <Link
            href={edit}
            className="font-serif text-[1.0625rem] text-muted/70 hover:text-muted"
          >
            Add notes…
          </Link>
        )}
      </section>
    </Panel>
  );
}

export default function ScheduleItemPage(props: PageProps<"/schedule/[id]">) {
  return (
    <Suspense>
      <Item params={props.params} />
    </Suspense>
  );
}
