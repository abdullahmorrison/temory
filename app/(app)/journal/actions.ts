"use server";

import { revalidatePath } from "next/cache";
import type { UserDb } from "@/lib/db";
import { signedIn } from "@/lib/session";
import { startDoing } from "@/lib/activities";
import { createMoment, deleteMoment, updateMoment } from "@/lib/moments";

// done is where to go once the form has saved.
export type MomentFormState = { error?: string; done?: string };

function read(form: FormData) {
  return {
    body: String(form.get("body") ?? "").replace(/\r\n?/g, "\n"), // forms send line breaks as \r\n
    date: String(form.get("date") ?? ""),
    time: String(form.get("time") ?? ""),
    personIds: form.getAll("personIds").map(Number),
    viaMention: form.getAll("viaMention").map(Number),
    activityIds: form.getAll("activityIds").map(Number),
    activityViaMention: form.getAll("activityViaMention").map(Number),
    eventId: Number(form.get("eventId")) || null,
  };
}

// Want to activities you said yes to counting as something you do now, as you logged them.
function nowDoing(my: UserDb, form: FormData) {
  const ids = form.getAll("nowDoing").map(Number);
  startDoing(my, ids);
  if (ids.length) revalidatePath("/activities", "layout");
}

// back is where the form was opened from, so saving returns there: the journal, a person's page, or the schedule.
function done(back = "/journal") {
  revalidatePath("/journal");
  revalidatePath("/schedule", "layout"); // a moment logged from an event leaves Just happened and shows on the event
  if (back !== "/journal") revalidatePath(back);
  return { done: back };
}

// Log it on the schedule opens the form; saving goes back to the schedule. Only paths in the app are kept.
const backFrom = (form: FormData) => {
  const back = String(form.get("back") ?? "");
  return /^\/schedule(\/\d+)?$/.test(back) ? back : undefined;
};

function message(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong. Try again.";
}

export async function addMoment(_prev: MomentFormState, form: FormData): Promise<MomentFormState> {
  const my = await signedIn();
  try {
    createMoment(my, read(form));
    nowDoing(my, form);
  } catch (e) {
    return { error: message(e) };
  }
  return done(backFrom(form));
}

export async function editMoment(id: number, back: string, _prev: MomentFormState, form: FormData): Promise<MomentFormState> {
  const my = await signedIn();
  try {
    updateMoment(my, id, read(form));
    nowDoing(my, form);
  } catch (e) {
    return { error: message(e) };
  }
  return done(back);
}

export async function removeMoment(id: number, back: string) {
  const my = await signedIn();
  deleteMoment(my, id);
  return done(back);
}
