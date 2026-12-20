import { ChevronLeft, MapPin, Repeat as RepeatIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ActivityIcon } from "@/components/activity-icon";
import { CloseLink } from "@/components/nav-stack";
import { MomentItem } from "@/components/moment-item";
import { Panel } from "@/components/panel";
import { SectionLabel } from "@/components/section-label";
import { DateLine, RelativeDay } from "@/components/schedule-when";
import { firstName, initials } from "@/lib/names";
import { repeatLabel } from "@/lib/occurrences";
import { personColor } from "@/lib/person-colors";
import { listMoments } from "@/lib/moments";
import type { ScheduleItem } from "@/lib/schedule";
import { signedIn } from "@/lib/session";
import { itemFromParams } from "./data";

const chip = "flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[0.8125rem] font-medium transition-[filter] hover:brightness-95";

/** Who else, what, where and how it repeats, each linking to its own page. */
function Chips({ item, people }: { item: ScheduleItem; people: ScheduleItem["people"] }) {
  const repeat = repeatLabel(item);
  if (!people.length && !item.activities.length && !item.places.length && !repeat) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {people.map((p) => {
        const c = personColor(p.color);
        return (
          <Link key={p.id} href={`/people/${p.id}`} className={chip}>
            <span className={`flex size-4.5 items-center justify-center rounded-full font-serif text-[0.4375rem] ${c.fill} ${c.ink}`}>{initials(p.name)}</span>
            {firstName(p.name)}
          </Link>
        );
      })}
      {item.activities.map((a) => (
        <Link key={a.id} href={`/activities/${a.id}`} className={chip}>
          <ActivityIcon icon={a.icon} size="0.875rem" />
          {a.name}
        </Link>
      ))}
      {item.places.map((p) => (
        <Link key={p.id} href={`/places?place=${p.id}`} className={chip}>
          <MapPin size="0.875rem" />
          {p.title}
        </Link>
      ))}
      {repeat && (
        <span className={chip}>
          <RepeatIcon size="0.875rem" />
          {repeat}
        </span>
      )}
    </div>
  );
}

function Notes({ notes }: { notes: string }) {
  return notes ? <p className="mt-6 font-serif text-[1.0625rem] leading-[1.85] whitespace-pre-line">{notes}</p> : null;
}

/** The moments logged from this event, newest first; nothing until one is. */
async function Journal({ id }: { id: number }) {
  const moments = listMoments(await signedIn(), { eventId: id });
  if (!moments.length) return null;
  return (
    <section className="mt-10 flex flex-col gap-2.5">
      <SectionLabel>Journal</SectionLabel>
      <div className="flex flex-col gap-1">
        {moments.map((m) => (
          <MomentItem key={m.id} moment={m} about={{ event: id }} />
        ))}
      </div>
    </section>
  );
}

function Eyebrow({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <p className={`flex items-center gap-1.5 text-[0.6875rem] font-medium tracking-[0.12em] uppercase ${className}`}>
      <span className="size-1.5 rounded-full bg-current" />
      {children}
    </p>
  );
}

/** Back on phones, ✕ in the desktop panel, and Edit. */
function Top({ id, className = "text-muted" }: { id: number; className?: string }) {
  return (
    <div className="flex items-center justify-between desk:pr-10">
      <CloseLink
        href="/schedule"
        aria-label="Back to schedule"
        className={`-ml-1.5 rounded-full p-1.5 transition-colors hover:bg-surface/60 desk:hidden ${className}`}
      >
        <ChevronLeft size="1.375rem" />
      </CloseLink>
      <Link href={`/schedule/${id}/edit`} className={`rounded-full px-3 py-1 text-sm transition-colors hover:bg-surface/60 desk:-ml-3 ${className}`}>
        Edit
      </Link>
    </div>
  );
}

async function Item({ params }: { params: Promise<{ id: string }> }) {
  const item = await itemFromParams(params);
  const [whose, ...others] = item.people;

  if (item.kind === "plan" || !whose) {
    return (
      <Panel close={{ href: "/schedule", label: "Close" }}>
        <Top id={item.id} />
        <Eyebrow className="mt-6 text-accent">
          Plan
          <RelativeDay item={item} />
        </Eyebrow>
        <div className="mt-1.5">
          <DateLine item={item} />
        </div>
        <Chips item={item} people={item.people} />
        <Notes notes={item.notes} />
        <Journal id={item.id} />
      </Panel>
    );
  }

  const c = personColor(whose.color);
  return (
    <Panel close={{ href: "/schedule", label: "Close" }}>
      <div className={`-mx-7 -mt-12 px-7 pt-12 pb-6 desk:-mx-9 desk:-mt-8 desk:px-9 desk:pt-8 ${c.fill} ${c.ink}`}>
        <Top id={item.id} className={c.ink} />
        <Eyebrow className="mt-5">In someone&apos;s life</Eyebrow>
        <div className="mt-4 flex items-center gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-paper font-serif text-xl">{initials(whose.name)}</span>
          <div className="flex flex-col">
            <span className="text-xl font-medium">{whose.name}</span>
            <Link href={`/people/${whose.id}`} className="text-[0.8125rem] opacity-85 hover:underline">
              See profile
            </Link>
          </div>
        </div>
        <h1 className="mt-4 font-serif text-[1.875rem] leading-tight">{item.title}</h1>
      </div>
      <div className="mt-6">
        <DateLine item={item} />
      </div>
      <Chips item={item} people={others} />
      <Notes notes={item.notes} />
      <Journal id={item.id} />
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
