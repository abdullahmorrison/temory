import { listActivities } from "@/lib/activities";
import type { UserDb } from "@/lib/db";
import { listPeople } from "@/lib/people";
import { listPlaces } from "@/lib/places";

/** The people, activities and places a schedule item can be linked to. */
export function linkable(my: UserDb) {
  return {
    people: listPeople(my),
    activities: listActivities(my).map(({ id, name, icon }) => ({
      id,
      name,
      icon,
    })),
    places: listPlaces(my).map(({ id, title }) => ({ id, title })),
  };
}
