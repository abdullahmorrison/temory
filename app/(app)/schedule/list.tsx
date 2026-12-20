import { connection } from "next/server";
import { CalendarPanel, DeskSchedule, PhoneSchedule } from "@/components/schedule-view";
import { listSchedule } from "@/lib/schedule";
import { signedIn } from "@/lib/session";

const VIEWS = { phone: PhoneSchedule, desk: DeskSchedule, calendar: CalendarPanel };

/** Your schedule. Which days are this week depends on the viewer's clock, so the view works that out in the browser. */
export async function ScheduleList({ view }: { view: keyof typeof VIEWS }) {
  await connection(); // read the database per request, not at build time
  const my = await signedIn();
  const View = VIEWS[view];
  return <View items={listSchedule(my)} />;
}
