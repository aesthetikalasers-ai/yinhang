/**
 * Sign-in throttling.
 *
 * Two budgets guard a sign-in, and only a *failed* attempt consumes the one
 * that matters:
 *
 *   - every attempt costs one slot against the address, so one source cannot
 *     hammer the endpoint (or spray many accounts) for free;
 *   - a wrong password costs one slot against the address + email pair, and
 *     five wrong passwords lock that account for the rest of the window even if
 *     the right password arrives next.
 *
 * A successful sign-in clears the pair counter, so a client who mistyped a few
 * times is not penalised afterwards. Limits live here, not in the callers, so
 * the client and operator forms cannot drift apart.
 */

import {
  peekRateLimit,
  rateLimit,
  resetRateLimit,
  type RateLimitResult
} from "@/lib/security/rate-limit";

export type SignInScope = "client" | "operator";

export type SignInGate = { ok: true } | { ok: false; retryAfterMs: number };

type Policy = {
  windowMs: number;
  /** Attempts from one address, successful or not. */
  attemptsPerAddress: number;
  /** Failures from one address across accounts, to stop credential spraying. */
  failuresPerAddress: number;
  /** Failures for one address + email pair: the account lockout. */
  failuresPerTarget: number;
};

const WINDOW_MS = 15 * 60 * 1000;

const POLICIES: Record<SignInScope, Policy> = {
  client: {
    windowMs: WINDOW_MS,
    attemptsPerAddress: 60,
    failuresPerAddress: 20,
    failuresPerTarget: 5
  },
  // One SUPER_ADMIN seat behind one form: the per-account lockout is the
  // primary control, and the address budget is deliberately tighter.
  operator: {
    windowMs: WINDOW_MS,
    attemptsPerAddress: 20,
    failuresPerAddress: 10,
    failuresPerTarget: 5
  }
};

function addressKey(scope: SignInScope, address: string | null): string {
  return `signin:${scope}:ip:${address ?? "unknown"}`;
}

function addressFailureKey(scope: SignInScope, address: string | null): string {
  return `signin:${scope}:fail-ip:${address ?? "unknown"}`;
}

function targetFailureKey(scope: SignInScope, email: string): string {
  return `signin:${scope}:fail:${email}`;
}

function blocked(results: RateLimitResult[]): SignInGate {
  const denials = results.filter((result) => !result.ok);
  if (denials.length === 0) return { ok: true };
  return { ok: false, retryAfterMs: Math.max(...denials.map((result) => result.retryAfterMs)) };
}

/**
 * Decide whether this attempt may proceed. Counts one attempt against the
 * address; the failure budgets are only read here.
 */
export async function openSignIn(
  scope: SignInScope,
  address: string | null,
  email: string
): Promise<SignInGate> {
  const policy = POLICIES[scope];
  const attempt = await rateLimit(addressKey(scope, address), policy.attemptsPerAddress, policy.windowMs);
  if (!attempt.ok) return { ok: false, retryAfterMs: attempt.retryAfterMs };

  const [target, source] = await Promise.all([
    // `peekRateLimit` blocks once `count > limit`, so a budget of five failures
    // is exhausted when the counter reaches five: pass limit - 1.
    peekRateLimit(targetFailureKey(scope, email), policy.failuresPerTarget - 1),
    peekRateLimit(addressFailureKey(scope, address), policy.failuresPerAddress - 1)
  ]);
  return blocked([target, source]);
}

/** Record one rejected credential pair. */
export async function recordSignInFailure(
  scope: SignInScope,
  address: string | null,
  email: string
): Promise<void> {
  const policy = POLICIES[scope];
  await Promise.all([
    rateLimit(targetFailureKey(scope, email), policy.failuresPerTarget, policy.windowMs),
    rateLimit(addressFailureKey(scope, address), policy.failuresPerAddress, policy.windowMs)
  ]);
}

/** Clear the account counter after a verified sign-in. */
export async function clearSignInFailures(
  scope: SignInScope,
  email: string
): Promise<void> {
  await resetRateLimit(targetFailureKey(scope, email));
}
