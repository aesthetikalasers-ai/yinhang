"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/user";
import { listNotices, markNoticesRead } from "./store";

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