import { connection } from "next/server";
import { ScheduleView } from "@/components/schedule-view";
import { listSchedule } from "@/lib/schedule";
import { signedIn } from "@/lib/session";

/** Your schedule. Which days are this week depends on the viewer's clock, so the view works that out in the browser. */
export async function ScheduleList() {
  await connection(); // read the database per request, not at build time
  const my = await signedIn();
  return <ScheduleView items={listSchedule(my)} />;
}
