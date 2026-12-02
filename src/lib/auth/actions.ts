"use server";

/**
 * Registration, sign-in and sign-out.
 *
 * Every failure is reported back to the form as a message; the browser never
 * receives a session cookie unless the credentials were verified server-side.
 */

import { redirect } from "next/navigation";
import { ensureClientAccount } from "@/lib/ledger/store";
import { hashPassword, verifyPassword } from "./password";
import { createSession, destroySession } from "./session";
import { createUser, findUserByEmail, normalizeEmail, recordLogin } from "./store";

export type AuthState = { error: string } | null;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD_LENGTH = 10;

/**
 * Compared against when no account exists, so a failed lookup costs the same
 * time as a wrong password and does not reveal which emails are registered.
 */
const DUMMY_HASH = `scrypt$${"0".repeat(32)}$${"0".repeat(128)}`;

export async function signIn(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Enter your email address and password." };
  }

  const user = await findUserByEmail(email);
  const verified = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !verified) {
    return { error: "Email or password is incorrect." };
  }

  await recordLogin(user.id);
  await createSession(user.id, formData.get("remember") === "on");
  redirect("/client");
}

export async function signUp(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const displayName = String(formData.get("displayName") ?? "").trim();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (displayName.length < 2) {
    return { error: "Enter your full name." };
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { error: "Enter a valid email address." };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.` };
  }
  if (password !== confirmPassword) {
    return { error: "The two passwords do not match." };
  }

  const passwordHash = await hashPassword(password);

  let created;
  try {
    created = await createUser({ email, displayName, passwordHash });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_TAKEN") {
      return { error: "An account with this email address already exists." };
    }
    throw error;
  }

  // Every client gets their account on registration: there is no separate
  // "open an account" step and no way to hold more than one.
  await ensureClientAccount(created.id);

  await createSession(created.id);
  redirect("/client");
}

export async function signOut(): Promise<void> {
  await destroySession();
  redirect("/");
}
