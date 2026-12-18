import { CalendarHeart, CalendarCheck } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { addScheduleItem } from "@/app/(app)/schedule/actions";
import { BackLink } from "@/components/back-link";
import { PanelLink } from "@/components/nav-stack";
import { Panel } from "@/components/panel";
import { ScheduleForm } from "@/components/schedule-form";
import { isDate } from "@/lib/dates";
import { signedIn } from "@/lib/session";
import { linkable } from "../form-data";

const KINDS = [
  {
    kind: "plan",
    label: "Something I'm doing",
    hint: "A plan of yours: dinner, a trip, game night",
    Icon: CalendarCheck,
  },
  {
    kind: "theirs",
    label: "Something in someone's life",
    hint: "A day that matters to them: a move, an interview, an anniversary",
    Icon: CalendarHeart,
  },
] as const;

async function Form({
  kind,
  date,
}: {
  kind: "plan" | "theirs";
  date?: string;
}) {
  await connection(); // read the database per request, not at build time
  const my = await signedIn();
  return (
    <ScheduleForm
      action={addScheduleItem}
      kind={kind}
      {...linkable(my)}
      submitLabel="Add to schedule"
      defaults={{ date }}
    />
  );
}

async function New({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const kind = KINDS.find((k) => k.kind === params.kind);
  const date =
    typeof params.date === "string" && isDate(params.date)
      ? params.date
      : undefined;
  return (
    <Panel close={{ href: "/schedule", label: "Close" }}>
      <BackLink
        href={
          kind ? `/schedule/new${date ? `?date=${date}` : ""}` : "/schedule"
        }
        label={kind ? "Back" : "Back to schedule"}
      />
      <h1 className="mt-6 mb-10 pr-10 text-2xl font-medium desk:mt-0 desk:mb-9 desk:text-[1.375rem]">
        {kind ? kind.label : "Add to schedule"}
      </h1>
      {kind ? (
        <Form kind={kind.kind} date={date} />
      ) : (
        <ul className="flex flex-col gap-3">
          {KINDS.map(({ kind, label, hint, Icon }) => (
            <li key={kind}>
              <PanelLink
                href={`/schedule/new?kind=${kind}${date ? `&date=${date}` : ""}`}
                className="flex items-center gap-4 rounded-2xl border border-line px-4 py-4 transition-colors hover:bg-surface/60"
              >
                <Icon
                  size="1.375rem"
                  className={kind === "plan" ? "text-accent" : "text-muted"}
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-[0.9375rem] font-medium">{label}</span>
                  <span className="text-[0.8125rem] text-muted">{hint}</span>
                </span>
              </PanelLink>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export default function NewSchedulePage(props: PageProps<"/schedule/new">) {
  return (
    <Suspense>
      <New searchParams={props.searchParams} />
    </Suspense>
  );
}
