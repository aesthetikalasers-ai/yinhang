import { cache } from "react";
import { readOperatorSession } from "./session";
import { findOperatorById } from "./store";

export type CurrentOperator = { id: string; email: string; displayName: string };

/** Resolve the signed-in operator, or null when there is no valid session. */
export const getOperator = cache(async (): Promise<CurrentOperator | null> => {
  const session = await readOperatorSession();
  if (!session) return null;

  const operator = await findOperatorById(session.uid);
  if (!operator) return null;

  return { id: operator.id, email: operator.email, displayName: operator.displayName };
});
