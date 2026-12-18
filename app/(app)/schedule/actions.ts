"use server";

import { revalidatePath } from "next/cache";
import {
  createScheduleItem,
  deleteScheduleItem,
  updateScheduleItem,
} from "@/lib/schedule";
import { signedIn } from "@/lib/session";

// done is where to go once the form has saved.
export type ScheduleFormState = { error?: string; done?: string };

function read(form: FormData) {
  return {
    kind: String(form.get("kind") ?? ""),
    title: String(form.get("title") ?? ""),
    date: String(form.get("date") ?? ""),
    time: String(form.get("time") ?? ""),
    repeat: String(form.get("repeat") ?? "never"),
    notes: String(form.get("notes") ?? ""),
    personIds: form.getAll("personIds").map(Number),
    activityIds: form.getAll("activityIds").map(Number),
    placeIds: form.getAll("placeIds").map(Number),
  };
}

// The schedule lives in the /schedule layout on desktop, which Next.js reuses across navigations;
// refresh it after any change.
function done(path: string) {
  revalidatePath("/schedule", "layout");
  return { done: path };
}

function message(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong. Try again.";
}

export async function addScheduleItem(
  _prev: ScheduleFormState,
  form: FormData,
): Promise<ScheduleFormState> {
  const my = await signedIn();
  let id: number;
  try {
    id = createScheduleItem(my, read(form)).id;
  } catch (e) {
    return { error: message(e) };
  }
  return done(`/schedule/${id}`);
}

export async function editScheduleItem(
  id: number,
  _prev: ScheduleFormState,
  form: FormData,
): Promise<ScheduleFormState> {
  const my = await signedIn();
  try {
    updateScheduleItem(my, id, read(form));
  } catch (e) {
    return { error: message(e) };
  }
  return done(`/schedule/${id}`);
}

export async function removeScheduleItem(id: number) {
  const my = await signedIn();
  deleteScheduleItem(my, id);
  return done("/schedule");
}
