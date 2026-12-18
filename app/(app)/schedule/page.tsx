import { Suspense } from "react";
import { ScheduleList } from "./list";

// Phones only: on desktop the layout already shows the schedule.
export default function SchedulePage() {
  return (
    <div className="desk:hidden">
      <Suspense>
        <ScheduleList />
      </Suspense>
    </div>
  );
}
