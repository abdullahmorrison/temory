import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getScheduleItem } from "@/lib/schedule";
import { signedIn } from "@/lib/session";

/** The item for a /schedule/[id] route, or the not-found page. */
export async function itemFromParams(params: Promise<{ id: string }>) {
  await connection(); // read the database per request, not at build time
  const my = await signedIn();
  const id = Number((await params).id);
  const item = Number.isInteger(id) ? getScheduleItem(my, id) : undefined;
  if (!item) notFound();
  return item;
}
