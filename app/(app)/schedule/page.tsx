import { Suspense } from "react";
import { Panel } from "@/components/panel";
import { ScheduleList } from "./list";

// Phones get the whole schedule here. On desktop the layout already shows this week and later, so
// this is the panel beside it: the month, and the day picked on it.
export default function SchedulePage() {
  return (
    <>
      <div className="desk:hidden">
        <Suspense>
          <ScheduleList view="phone" />
        </Suspense>
      </div>
      <div className="hidden desk:block desk:shrink-0">
        <Panel>
          <Suspense>
            <ScheduleList view="calendar" />
          </Suspense>
        </Panel>
      </div>
    </>
  );
}
