import { Suspense } from "react";
import { ScheduleList } from "./list";

// On desktop the schedule stays on screen for every /schedule route, with the calendar, an item or a form in a
// panel beside it.
export default function ScheduleLayout({ children }: LayoutProps<"/schedule">) {
  return (
    <div className="desk:flex">
      <div className="hidden min-w-0 flex-1 desk:block">
        <Suspense>
          <ScheduleList view="desk" />
        </Suspense>
      </div>
      {children}
    </div>
  );
}
