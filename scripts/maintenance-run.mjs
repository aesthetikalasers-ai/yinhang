/**
 * Run the internal maintenance endpoint from a scheduler or a terminal.
 *
 *   npm run maintenance:run
 *
 * Requires the application to be running and `CRON_SECRET` (or `HEALTH_TOKEN`)
 * to be set in both the server and this shell.
 */

const base = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
const secret = process.env.CRON_SECRET || process.env.HEALTH_TOKEN || "";

if (secret.length < 16) {
  console.error("Set CRON_SECRET (or HEALTH_TOKEN) to at least 16 characters.");
  process.exit(1);
}

const response = await fetch(`${base}/api/internal/maintenance`, {
  method: "POST",
  headers: { Authorization: `Bearer ${secret}` }
});

const body = await response.text();
console.log(`maintenance ${response.status}: ${body}`);
process.exit(response.ok ? 0 : 1);
