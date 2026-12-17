export type GuestMessage = { staff: boolean; body: string | number; time: number };
export type GuestThread = { id: string; messages: GuestMessage[] };
export const guestLifetime = 86400000;

type Legacy = { id: string; issue: number; reply: number | null; time: number };

export function activeThreads(rows: (GuestThread | Legacy)[], now = Date.now()): GuestThread[] {
  return rows.flatMap(row => {
    const messages = "messages" in row ? row.messages : [
      { staff: false, body: row.issue, time: row.time },
      ...(row.reply === null ? [] : [{ staff: true, body: row.reply, time: row.time }])
    ];
    const recent = messages.filter(m => m.time > now - guestLifetime);
    return recent.length ? [{ id: row.id, messages: recent }] : [];
  });
}
