import { ShieldAlert } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";

/**
 * Blocking notice shown in place of the whole client workspace once an
 * operator freezes the account. The reason text is entered by the operator
 * and rendered verbatim.
 */
export function FrozenDialog({
  reason,
  clientNumber,
  frozenAt
}: {
  reason: string | null;
  clientNumber: string;
  frozenAt: string | null;
}) {
  const frozenOn = frozenAt
    ? new Date(frozenAt).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      })
    : null;

  return (
    <div className="frozen-overlay" role="dialog" aria-modal="true" aria-labelledby="frozen-title" aria-describedby="frozen-reason">
      <div className="frozen-dialog">
        <span className="frozen-badge"><ShieldAlert size={22} aria-hidden="true" /></span>
        <h2 id="frozen-title" className="frozen-title">Account unavailable</h2>
        <p className="frozen-lead">
          This account has been frozen and cannot be used at present.
        </p>
        <div className="frozen-reason" id="frozen-reason">
          <span className="frozen-reason-label">Reason</span>
          <p>{reason?.trim() ? reason : "No reason was provided."}</p>
        </div>
        <dl className="frozen-meta">
          <div><dt>Client number</dt><dd>{clientNumber}</dd></div>
          {frozenOn && <div><dt>Frozen on</dt><dd>{frozenOn}</dd></div>}
        </dl>
        <p className="frozen-help">
          Contact your relationship manager or the private bank service desk to resolve this.
        </p>
        <div className="frozen-actions">
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}