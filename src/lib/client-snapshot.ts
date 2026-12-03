/**
 * One snapshot per request.
 *
 * A client page needs the signed-in record, its ledger and its unread notices.
 * The session cookie already carries the user id, so all three can be fetched at
 * once instead of one after another. Sequentially that is three round trips to
 * the database — on a hosted instance, the difference between a snappy
 * navigation and a visible pause. `cache` then collapses the page's call and the
 * shell's call into a single execution.
 */

import { cache } from "react";
import { readSession } from "./auth/session";
import { findUserById, type StoredUser } from "./auth/store";
import { getLedger, type Ledger } from "./ledger/store";
import { listNotices, type Notice } from "./notification/store";

export type ClientSnapshot = {
  user: StoredUser;
  ledger: Ledger;
  unreadNotices: Notice[];
};

async function load(): Promise<ClientSnapshot | null> {
  const session = await readSession();
  if (!session) return null;

  const [user, ledger, notices] = await Promise.all([
    findUserById(session.uid),
    getLedger(session.uid),
    listNotices(session.uid)
  ]);

  if (!user) return null;

  // The address has to be proven before the portal opens. Checking here, not
  // only at sign-in, is what makes an email change take effect on the very next
  // request instead of when the current cookie happens to expire.
  if (!user.emailVerifiedAt) return null;

  return {
    user,
    ledger,
    unreadNotices: notices.filter((notice) => !notice.readAt)
  };
}

export const getClientSnapshot = cache(load);
