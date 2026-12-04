"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/user";
import { listNotices, markNoticesRead } from "./store";

/**
 * Marks one notice as read for the signed-in client.
 *
 * The banner hides the item immediately on the client, and the revalidation
 * makes sure it is not rendered again on the next visit to the overview — a
 * dismissed notice has to stay dismissed.
 */
export async function acknowledgeNotice(noticeId: string): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;

  const id = String(noticeId ?? "").trim();
  if (!id) return;

  await markNoticesRead(user.id, [id]);
  revalidatePath("/client");
  revalidatePath("/client/notifications");
}

/**
 * Clears every unread notice from the list page.
 *
 * The list is the only place the unread count can be settled without opening
 * each item, so this revalidates: the dot and the "{count} unread" caption are
 * rendered on the server and have to be recomputed.
 */
export async function markAllNoticesRead(): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;

  const notices = await listNotices(user.id);
  const unread = notices.filter((notice) => !notice.readAt).map((notice) => notice.id);
  if (unread.length === 0) return;

  await markNoticesRead(user.id, unread);
  revalidatePath("/client/notifications");
}