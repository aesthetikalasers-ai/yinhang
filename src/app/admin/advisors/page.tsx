import { redirect } from "next/navigation";

/** Legacy route kept so old bookmarks reach the renamed support desk. */
export default function LegacyAdvisorsPage() {
  redirect("/admin/support-agents");
}
