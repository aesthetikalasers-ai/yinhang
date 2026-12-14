export const GUEST_FILE_LIMIT = 3 * 1024 * 1024;

export type GuestAttachment = { id: string; name: string; type: string; path: string };
export type GuestMessage = {
  id: string;
  role: "guest" | "operator";
  body: string;
  time: number;
  attachment?: GuestAttachment;
};

export type GuestThread = {
  id: string;
  time: number;
  issue?: number;
  reply?: number | null;
  messages?: GuestMessage[];
};
