"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { verifyPassword } from "@/lib/auth/password";
import { setUserActive, setUserFrozen } from "@/lib/auth/store";
import { getOperator } from "./current";
import { createOperatorSession, destroyOperatorSession } from "./session";
import { findOperatorByEmail, normalizeOperatorEmail } from "./store";

export type OperatorAuthState = { error: string } | null;

const DUMMY_HASH = `scrypt$${"0".repeat(32)}$${"0".repeat(128)}`;

export async function operatorSignIn(
  _previous: OperatorAuthState,
  formData: FormData
): Promise<OperatorAuthState> {
  const email = normalizeOperatorEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: "Enter your email address and password." };

  const operator = await findOperatorByEmail(email);
  const verified = await verifyPassword(password, operator?.passwordHash ?? DUMMY_HASH);

  if (!operator || !verified) return { error: "Email or password is incorrect." };

  await createOperatorSession(operator.id);
  redirect("/admin");
}

export async function operatorSignOut(): Promise<void> {
  await destroyOperatorSession();
  redirect("/admin/login");
}

export async function freezeClient(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const userId = String(formData.get("userId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();

  if (!userId) redirect("/admin?error=client");
  if (!reason) redirect("/admin?error=reason");

  await setUserFrozen(userId, reason);
  revalidatePath("/admin");
}

export async function unfreezeClient(formData: FormData): Promise<void> {
  const operator = await getOperator();
  if (!operator) redirect("/admin/login");

  const userId = String(formData.get("userId") ?? "").trim();
  if (!userId) redirect("/admin?error=client");

  await setUserActive(userId);
  revalidatePath("/admin");
}
