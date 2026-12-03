"use server";

/**
 * Session management from the client portal.
 *
 * Every action re-reads the session, so a frozen or revoked client cannot keep
 * managing sessions from a stale tab. Revocation writes an audit row and the
 * change is visible on the next request, not at cookie expiry.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { recordAudit } from "@/lib/audit/store";
import { getSessionUser } from "./user";
import { readSession } from "./session";
import { hashTokenId, revokeSessionById, revokeSubjectSessions } from "./session-store";

export async function revokeSessionAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const sessionId = String(formData.get("sessionId") ?? "").trim();
  if (!sessionId) return;

  const current = await readSession();
  const currentHash = current ? hashTokenId(current.jti) : null;
  const revoked = await revokeSessionById(sessionId, user.id, "client");

  if (revoked) {
    await recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorName: user.displayName,
      action: "session.revoke",
      targetType: "session",
      targetId: sessionId,
      targetLabel: currentHash === sessionId ? "current session" : "device session",
      detail: "client signed a device out"
    }).catch(() => undefined);
  }

  revalidatePath("/client/settings");
}

export async function revokeOtherSessionsAction(): Promise<void> {
  const user = await getSessionUser();
  if (!user) redirect("/");

  const current = await readSession();
  const count = await revokeSubjectSessions(user.id, "client", { exceptJti: current?.jti ?? null });

  if (count > 0) {
    await recordAudit({
      actorId: user.id,
      actorEmail: user.email,
      actorName: user.displayName,
      action: "session.revoke_all",
      targetType: "session",
      targetId: user.id,
      targetLabel: user.email,
      detail: `signed out ${count} other session(s)`
    }).catch(() => undefined);
  }

  revalidatePath("/client/settings");
}