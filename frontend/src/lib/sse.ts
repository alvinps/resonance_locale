import type { Message } from "../types";

interface ChatCallbacks {
  onToken: (t: string) => void;
  onDone: () => void;
  onError: (msg: string) => void;
}

/**
 * POST /chat and stream the SSE token events. Returns an abort function.
 * (EventSource only does GET, so we read the stream manually via fetch.)
 */
export function streamChat(
  history: Message[],
  model: string | null,
  { onToken, onDone, onError }: ChatCallbacks,
): () => void {
  const controller = new AbortController();

  (async () => {
    try {
      const res = await fetch("/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: history.map((m) => ({ role: m.role, content: m.text })),
          model: model || undefined,
        }),
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // SSE frames are separated by a blank line.
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          const line = frame.split("\n").find((l) => l.startsWith("data:"));
          if (!line) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") {
            onDone();
            return;
          }
          try {
            const parsed = JSON.parse(data);
            if (parsed.token) onToken(parsed.token);
            else if (parsed.error) onError(parsed.error);
          } catch {
            /* ignore malformed frame */
          }
        }
      }
      onDone();
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        onError((err as Error).message);
      }
    }
  })();

  return () => controller.abort();
}

/** Fetch synthesized speech for text and return decodable WAV bytes. */
export async function fetchTts(
  text: string,
  voice: string | null,
): Promise<ArrayBuffer | null> {
  const res = await fetch("/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice: voice || undefined }),
  });
  if (res.status === 204 || !res.ok) return null;
  return res.arrayBuffer();
}
