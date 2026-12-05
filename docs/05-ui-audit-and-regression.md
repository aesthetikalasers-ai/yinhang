# 05 — UI Audit and Layout Regression

Status: record of the December 2026 client-portal UI pass, the standing rules it produced, and the rerunnable check that now guards them. `04-client-admin-experience.md` defines the intended experience; this document records where the implementation drifted from it, why, and what stops the same drift from returning.

Nothing here adds a feature. Every change is presentational or copy, and every one was verified in a real browser rather than reasoned about.

## 1. Scope and method

Twelve client routes, each at 1440px and 390px, in both `zh` and `en`:

```
/client  /client/accounts  /client/portfolio  /client/holdings
/client/transactions  /client/kyc  /client/messages  /client/payees
/client/statements  /client/profile  /client/settings  /client/notifications
```

Three passes per view:

1. **Automated layout signals** — a box reaching past the viewport, text clipped inside its own `overflow:hidden` box, type below 9.5px, `img` without `alt`, `scrollWidth > innerWidth`. Most of the findings below were invisible in review and obvious to a measurement; screenshots had shown them as "looks a bit off" for several rounds.
2. **Full-page screenshots** — to judge craft: hierarchy, spacing, whether a wrapped line reads as a mistake.
3. **DOM probes** — once a symptom was found, `getBoundingClientRect` / `getComputedStyle` / matched-rule dumps on the specific element to name the cause before touching CSS. This is what turned "the panel is cut off" into "a native `<select>` is setting the grid track width".

## 2. Findings

| # | Symptom | Root cause | Fix |
|---|---|---|---|
| 1 | Panels reached 406px on a 390px viewport; product cards, the settlement-account select and the reference date were cut on the right | A native `<select>` reports its longest option as min-content; as a grid item with the default `min-width:auto` it stretched the whole `.workbench` track | `min-width:0` down the `.workbench`/`.ledger-*`/`.product-shelf*` chain, `max-width:100%` on the controls |
| 2 | Product shelf rendered two uneven columns (144px + 174px) and the price was cut mid-figure | Three generations of shelf rules coexist; the ≤560px single-column rule was outranked by an older `li:last-child:nth-child(odd)` band rule | Explicit single column and plain-card reset at ≤560px |
| 3 | `.register-chip { min-height }` silently ignored | ~137 rules sat **inside** `:root { }`; CSS nesting made them `:root .register-chip`, one class heavier than the same selector at top level | Rules lifted out of `:root`; `--shadow-lg` and `--ease` kept as custom properties |
| 4 | Portfolio "top holdings" mobile cards had no field names and the title read `NESNNestlé S.A.` | `<td>` elements carried no `data-label`, and `.cell-muted` was inline-block after a flex link | `data-label` on the four cells; `.cell-muted` block in the first cell |
| 5 | Error screen was entirely English inside a Chinese portal (seen for real during a database blip); "back to sign in" looked disabled | Copy hardcoded in the boundary; the secondary action carried `row-action muted` | `src/lib/i18n/error-copy.ts` (zh/ja/es/en) driven by the server-rendered `<html lang>`; `muted` dropped |
| 6 | A lone decorative icon appeared under the heading on phones (payees) | `.page-heading` stacks vertically below 760px, leaving the icon on its own row | Decorative heading icons hidden at ≤760px |
| 7 | KPI money values wrapped after the currency: `USD` / `110,897.00` | Fixed 30px type against a ~202px cell in a four-up strip | `.kpi-card { container-type: inline-size }` + `font-size: clamp(19px, 12cqw, 30px)` + `nowrap` |
| 8 | Labels at 8–9px: ledger fields, product class chips, portfolio cost grid, shelf counts, table footnotes, notice meta, support reference | The readability pass stopped at `.shell`-scoped selectors and missed these | Raised to 10.5px (10px for chips, 12px for cost values, 12px for the error reference) |
| 9 | Phone tap targets of 15–32px: product "buy" 15px, breadcrumb 17px, topbar buttons 32px, notice close 28px, register chips 29px | Dense desktop sizing reused unchanged on phones | 32–38px floors for icon buttons, chips, inline record links and breadcrumb items |
| 10 | Activity meta wrapped mid-phrase at 390px — the type broke after its first character ("…· 卖出") | `date · account · type` on one line needs ~200px; the phone offers ~114px | Account number hidden below 480px; measured 17px tall (single line) afterwards, where it had been 34px |
| 11 | "配置偏离 · 目标权重尚未设定" broke mid-phrase beside the allocation title | The panel head kept title and note side by side at every width | Head stacks below 560px; the note now takes a full line (measured 148px, single line) |

## 3. Three causes worth remembering

### 3.1 A block of rules nested inside `:root`

The stylesheet opened with a custom-property block, then roughly 137 lines of ordinary rules (`.hover-border`, toast, the holdings register toolbar, sort buttons), then two more custom properties and the closing brace. Modern CSS nesting accepts that: the rules behave as `:root .selector`. They still match — `<html>` is always an ancestor — which is why nobody noticed, and why a later `.register-chip { min-height: 32px }` at the end of the file lost to a 29px declaration written months earlier.

Symptoms of this shape are recognisable: an override that "doesn't take", with no `!important` in sight. Confirm it from the browser before editing:

```js
[...document.styleSheets].flatMap((sheet) => {
  try { return Array.from(sheet.cssRules); } catch { return []; }
}).filter((rule) => rule.cssText.includes(":root") && rule.cssRules?.length)
  .map((rule) => rule.selectorText);
```

Anything returned means real rules are trapped inside `:root`. The fix is structural: close `:root` after its properties and move the rules out; do not add specificity to compensate.

### 3.2 A native `<select>` sets the width of everything above it

A `<select>` has no shrinkable intrinsic width: its min-content width is the rendered width of its longest `<option>`. `text-overflow`, `overflow:hidden` and `max-width` on the option text do nothing. Inside a grid or flex item with `min-width:auto`, that min-content width propagates upward and stretches the track.

The settlement-account options in this portal carry full account designations ("Private Current Account MHZB-3145-7107 · USD"), so one control sized a 390px page to 406px. The fix is a `min-width:0` chain from the grid container down to the field, plus `max-width:100%` on the control — not shorter labels, since the label is the point.

### 3.3 Rules that outlive the component they were written for

`ProductShelf` carries at least three generations of layout rules, including a "last odd card fills the row as a horizontal band" mode that `display:contents`-es the card. Each generation was reasonable when written; together they produce 144px + 174px tracks. The pass added one authoritative block at the end of the stylesheet for ≤560px rather than untangling the older ones.

That is a deliberate containment, not a resolution. **Whoever next touches the shelf should delete the superseded blocks** — the audit will catch a layout regression, it will not catch accumulated dead rules.

## 4. Conventions this pass established

These are the rules a new page should follow without re-deriving them.

- **Type floor.** Nothing in the client portal renders below 10px; field labels and table labels are 10.5px, supporting meta 11–12px, body 13–14px. 8px and 9px were the most common defect found and the easiest to reintroduce.
- **Money never breaks after the currency.** `USD` on one line and `110,897.00` on the next reads as two values. Size the value against its container (container queries + `clamp`), not against the viewport, and keep it `nowrap`.
- **Every table cell that needs a name on a phone carries `data-label`.** The mobile table-to-card transform is driven by that attribute; a cell without one silently loses its label.
- **Phones get ≥32px touch targets.** Inline record links get `inline-flex` + `min-height` so the text does not move.
- **No native control that speaks the browser's language.** A file input renders its button in the browser UI language, which no page locale or CSS can override — hence `src/components/ui/file-picker.tsx`. The same reasoning applies to any control whose chrome is browser-owned.
- **New mobile behavior goes in the tail block, with the reason in a comment.** Appending a fourth generation of overrides is what created findings 2 and 3.

## 5. Rerunnable check

`scripts/ui-audit.mjs` is the automated half of this pass, kept because four of the nine findings were invisible in review and obvious to a measurement.

```bash
PORT=3432 npm run dev                      # any port; match AUDIT_BASE

npm run ui:audit -- "<pb_session cookie>"                     # 12 routes, 1440 + 390, zh
npm run ui:audit -- "<pb_session cookie>" /client/kyc         # one route
AUDIT_LOCALE=en npm run ui:audit -- "<cookie>"                # English copy
AUDIT_WIDTHS=390 npm run ui:audit -- "<cookie>"               # phone only
```

The cookie is the `pb_session` value from a signed-in browser session. `AUDIT_BASE` defaults to `http://127.0.0.1:3432`, matching `scripts/shots.mjs`; `CHROME_PATH` overrides browser discovery.

Output — one line per view, findings beneath, and a JSON report at `.ui-audit/report-<locale>.json` (git-ignored):

```
/client/holdings @1440             ok
/client/holdings @390              1 finding(s)
    clipped .product-quote needs 168px, has 152px

clean: 24 page views
```

Exit code is `1` when anything is found, so the check can sit beside `typecheck` and `test` in a release sequence. A route argument may be given as `/client/kyc` or `client/kyc`; the script also recovers the route when Git Bash rewrites a leading slash into a Windows path.

What it does **not** check, and a human still has to: whether the type hierarchy reads correctly, whether a wrap looks intentional, whether an empty state is honest, and whether a colour pairing is legible in context. Screenshots stay in the loop.

### Pre-release checklist

- [ ] `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`
- [ ] `npm run ui:audit` clean at 1440 and 390, in `zh` and `en`
- [ ] Any changed page opened at 1440 and 390 and looked at, not just measured
- [ ] Empty, loading, error and restricted states opened at both widths
- [ ] No new 8–9px text, no fixed-px money value, no `td` without `data-label`
- [ ] Focus rings visible on every new interactive element (keyboard pass, not mouse)

## 6. Accepted trade-offs

Recorded so a future pass does not "fix" them into something worse.

- **Chips sit at 32–34px on phones**, above the 24px WCAG 2.5.8 floor but below Apple's 44pt guidance. Reaching 44 would crowd the register toolbar and the shelf filters into scrolling.
- **Native `<select>` dropdown chrome stays browser-owned.** The closed control is styled; the opened list is not. Acceptable because the options are data, not interface copy.
- **`ProductShelf`'s superseded rule blocks are still in the stylesheet** (see 3.3). Deferred to whoever next owns that component.
- **The error boundary reads its language from `<html lang>`** rather than from the cookie, because it is a client component and cookie access during render is not available. Verified `lang="zh-CN"` in a Chinese session.
- **Hiding the account number in activity rows below 480px** trades a detail for a legible line. The full reference is one tap away on the transactions page, which shows it at every width.

## 7. Change inventory

| File | Change |
|---|---|
| `src/app/globals.css` | `:root` nesting defect repaired; `min-width:0` chain; shelf single-column reset; KPI container sizing; mobile touch floors; ported 9px labels |
| `src/components/ui/file-picker.tsx` | New — localised file picker (previous pass; referenced by finding 9 rationale) |
| `src/lib/i18n/error-copy.ts` | New — error copy for zh/ja/es/en, plus `<html lang>` → locale mapping |
| `src/app/error.tsx`, `src/app/client/error.tsx` | Localised; disabled-looking secondary action fixed; reference code at 12px |
| `src/lib/i18n/html-lang.ts` | `localeFromHtmlLang` — the inverse of `htmlLang`, so error copy and `<html lang>` share one mapping |
| `src/app/client/portfolio/page.tsx` | `data-label` on the top-holdings cells; the allocation panel opt-in class for its stacked head |
| `src/app/client/page.tsx` | Activity rows wrap the account number in `.activity-account` so a phone can drop it |
| `src/app/client/kyc/page.tsx`, `src/components/kyc/kyc-panels.tsx` | Previous pass: upload-status badges, blocked-submit explanation |
| `src/lib/i18n/kyc-copy.ts` | Previous pass: `uploadedAt`, `submitBlocked`, picker strings |
| `scripts/ui-audit.mjs` | New — the check described in section 5 |
| `scripts/shots.mjs` | Route argument normalised, so `/client` survives Git Bash rewriting it into a Windows path |
| `package.json` | `ui:audit` script |
| `.gitignore` | `/.ui-audit/` |


