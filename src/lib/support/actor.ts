import { NextResponse } from "next/server";
import { findUserById } from "@/lib/auth/store";
import { getSessionUser } from "@/lib/auth/user";
import { getOperator } from "@/lib/operator/current";
import { isClientVisibleToOperator, isSupportOversight } from "./access";

/**
 * Who is acting on a support thread.
 *
 * Both the message route and the attachment route need the same answer, so it
 * lives here: an operator must name the client explicitly, a client can only
 * ever address their own thread. The actor is resolved from the signed cookie on
 * every request.
 *
 * Operators are also authorised here: a support agent may only open a client
 * assigned to them; a support lead may open any client.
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

    const client = await findUserById(requestedClientId);
    if (!client) {
      return { error: NextResponse.json({ error: "CLIENT_NOT_FOUND" }, { status: 404 }) };
    }

    const oversight = await isSupportOversight(operator);
    if (!isClientVisibleToOperator(client, operator, oversight)) {
      return { error: NextResponse.json({ error: "FORBIDDEN" }, { status: 403 }) };
    }

    return {
      role: "operator",
      clientId: client.id,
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
