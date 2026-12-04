/**
 * Resolves the signed-in user for a request.
 *
 * Wrapped in React's `cache` so a layout, a page and a server component in the
 * same render pass share one lookup.
 */

import { cache } from "react";
import { getClientSnapshot } from "@/lib/client-snapshot";
import type { StoredUser } from "./store";

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  firstName: string;
  initials: string;
  clientNumber: string;
  relationshipSince: string;
  lastLogin: string;
  /** Raw ISO timestamp of the previous sign-in, null on a first session. */
  lastLoginAt: string | null;
  status: "active" | "frozen";
  frozenReason: string | null;
  frozenAt: string | null;
  /** Null until the address has been proven by the emailed link. */
  emailVerifiedAt: string | null;
  /** Profile fields maintained by the operator console. */
  mobile: string | null;
  dateOfBirth: string | null;
  nationality: string | null;
  countryOfResidence: string | null;
  /** Display name of the dedicated support agent, or null when unassigned. */
  supportAgent: string | null;
  riskProfile: string | null;
  preferredLanguage: string;
  kycStatus: "not_started" | "pending" | "verified" | "rejected";
};

function initialsOf(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function monthYear(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

function lastLoginLabel(iso: string | null): string {
  if (!iso) return "First session";
  const date = new Date(iso);
  const today = new Date();
  const sameDay =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });

  if (sameDay) return `Today · ${time}`;
  return `${date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })} · ${time}`;
}

export function toSessionUser(user: StoredUser): SessionUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    firstName: user.displayName.trim().split(/\s+/)[0] ?? user.displayName,
    initials: initialsOf(user.displayName),
    clientNumber: user.clientNumber,
    relationshipSince: monthYear(user.createdAt),
    lastLogin: lastLoginLabel(user.lastLoginAt),
    lastLoginAt: user.lastLoginAt,
    status: user.status,
    frozenReason: user.frozenReason,
    frozenAt: user.frozenAt,
    emailVerifiedAt: user.emailVerifiedAt,
    mobile: user.mobile,
    dateOfBirth: user.dateOfBirth,
    nationality: user.nationality,
    countryOfResidence: user.countryOfResidence,
    supportAgent: user.supportAgent,
    riskProfile: user.riskProfile,
    preferredLanguage: user.preferredLanguage,
    kycStatus: user.kycStatus
  };
}

/** Backed by the per-request snapshot, so this costs no extra query. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const snapshot = await getClientSnapshot();
  return snapshot ? toSessionUser(snapshot.user) : null;
});
