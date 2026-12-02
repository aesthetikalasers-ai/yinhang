"use server";

import { getSessionUser } from "@/lib/auth/user";
import { markNoticesRead } from "./store";

/**
 * Marks one notice as read for the signed-in client. Deliberately does not
 * revalidate: the dialog advances locally, and the list refreshes on the next
 * navigation without the page flashing underneath the overlay.
 */
export async function acknowledgeNotice(noticeId: string): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;

  const id = String(noticeId ?? "").trim();
  if (!id) return;

  await markNoticesRead(user.id, [id]);
}