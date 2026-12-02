import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/user";
import { getOperator } from "@/lib/operator/current";

/**
 * Who is acting on a support thread.
 *
 * Both the message route and the attachment route need the same answer, so it
 * lives here: an operator must name the client explicitly, a client can only
 * ever address their own thread. The actor is resolved from the signed cookie on
 * every request.
 */
export type SupportActor =
  | {
      role: "operator" | "client";
      clientId: string;
      actorId: string;
      actorName: string;
    }
  | { error: NextResponse };

export async function resolveSupportActor(request: Request): Promise<SupportActor> {
  const url = new URL(request.url);
  const requestedClientId = url.searchParams.get("clientId")?.trim() ?? "";

  const operator = await getOperator();
  if (operator) {
    if (!requestedClientId) {
      return { error: NextResponse.json({ error: "CLIENT_REQUIRED" }, { status: 400 }) };
    }
    return {
      role: "operator",
      clientId: requestedClientId,
      actorId: operator.id,
      actorName: operator.displayName
    };
  }

  const user = await getSessionUser();
  if (!user) {
    return { error: NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }) };
  }

  return {
    role: "client",
    clientId: user.id,
    actorId: user.id,
    actorName: user.displayName
  };
}
