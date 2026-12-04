import { findUserById } from "@/lib/auth/store";
import { getSessionUser } from "@/lib/auth/user";
import { getOperator } from "@/lib/operator/current";
import { isClientVisibleToOperator, isSupportOversight } from "@/lib/support/access";
import {
  getSupportThread,
  listMessages
} from "@/lib/support/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Server-sent events for the support conversation.
 *
 * The browser opens one stream per open thread. Every tick re-reads the store
 * and pushes the full message list; the payload is small (one conversation), and
 * this avoids a second source of truth for deltas. The React components fall
 * back to 4-second polling if the stream errors or is unavailable.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const requestedClientId = url.searchParams.get("clientId")?.trim() ?? "";

  const operator = await getOperator();
  let clientId: string;

  if (operator) {
    if (!requestedClientId) {
      return Response.json({ error: "CLIENT_REQUIRED" }, { status: 400 });
    }

    const client = await findUserById(requestedClientId);
    if (!client) {
      return Response.json({ error: "CLIENT_NOT_FOUND" }, { status: 404 });
    }

    const oversight = await isSupportOversight(operator);
    if (!isClientVisibleToOperator(client, operator, oversight)) {
      return Response.json({ error: "FORBIDDEN" }, { status: 403 });
    }

    clientId = client.id;
  } else {
    const user = await getSessionUser();
    if (!user) return Response.json({ error: "UNAUTHORIZED" }, { status: 401 });
    clientId = user.id;
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let interval: ReturnType<typeof setInterval> | null = null;
      let closed = false;

      const close = () => {
        if (closed) return;
        closed = true;
        if (interval) clearInterval(interval);
        try {
          controller.close();
        } catch {
          // The client already closed the stream.
        }
      };

      const push = async () => {
        if (closed) return;
        try {
          // The stream only transports messages. Marking the thread read here
          // would clear the badge while the tab is in the background.
          const [messages, thread] = await Promise.all([
            listMessages(clientId),
            getSupportThread(clientId)
          ]);
          const payload = JSON.stringify({
            messages,
            thread,
            serverTime: new Date().toISOString()
          });
          controller.enqueue(encoder.encode(`event: messages\ndata: ${payload}\n\n`));
        } catch (error) {
          console.error("[support] stream tick failed:", error);
          close();
        }
      };

      interval = setInterval(() => {
        void push();
      }, 3000);

      request.signal.addEventListener("abort", close);
      void push();
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    }
  });
}
