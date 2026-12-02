/**
 * Client-safe message interpolation.
 *
 * Kept out of `./index` because that module reads cookies and can only be
 * imported by server components. Client components that render translated
 * strings import this file directly.
 */
export function interpolate(
  template: string,
  values: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match
  );
}
