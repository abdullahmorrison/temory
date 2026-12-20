import { PartyPopper, User } from "lucide-react";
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

async function New({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection(); // read the database per request, not at build time
  const params = await searchParams;
  const date = typeof params.date === "string" && isDate(params.date) ? params.date : undefined;
  const kind = params.kind === "plan" || params.kind === "theirs" ? params.kind : null;
  if (!kind) return <Choose date={date} />;
  const my = await signedIn();
  return (
    <Panel>
      <ScheduleForm action={addScheduleItem} kind={kind} {...linkable(my)} closeHref="/schedule" defaults={{ date }} />
      {/* Room for the toolbar along the bottom. */}
      <div className="h-28 desk:h-20" />
    </Panel>
  );
}

/** Opened without a kind, as from a link: pick one, as on the Add sheet. */
function Choose({ date }: { date?: string }) {
  const href = (kind: string) => `/schedule/new?kind=${kind}${date ? `&date=${date}` : ""}`;
  return (
    <Panel close={{ href: "/schedule", label: "Close" }}>
      <BackLink href="/schedule" label="Back to schedule" />
      <h1 className="mt-6 mb-6 text-2xl font-medium desk:mt-0 desk:text-[1.375rem]">Add to schedule</h1>
      <div className="flex flex-col gap-3">
        <PanelLink href={href("plan")} className="flex items-center gap-4 rounded-2xl border border-line bg-raised p-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface">
            <PartyPopper size="1.25rem" />
          </span>
          <span className="flex flex-col gap-1">
            <span className="text-base font-medium">Something I&apos;m doing</span>
            <span className="text-[0.8125rem] text-muted">Dinner, a trip, game night. You&apos;ll be there.</span>
          </span>
        </PanelLink>
        <PanelLink href={href("theirs")} className="flex items-center gap-4 rounded-2xl bg-sage p-4 text-sage-ink">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-paper">
            <User size="1.25rem" />
          </span>
          <span className="flex flex-col gap-1">
            <span className="text-base font-medium">Something in someone&apos;s life</span>
            <span className="text-[0.8125rem] opacity-85">A new job, a move, a big day. It&apos;s theirs.</span>
          </span>
        </PanelLink>
      </div>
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
