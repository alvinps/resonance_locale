import { useEffect, useRef } from "react";
import type { Message } from "../types";

export function MessageList({ messages }: { messages: Message[] }) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 text-3xl ring-1 ring-white/10">
          ✨
        </div>
        <div>
          <p className="text-base font-medium text-slate-200">
            How can I help you today?
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Type below, or switch to <b className="text-slate-300">Voice</b> and
            just start talking.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-6">
      {messages.map((m) => (
        <Bubble key={m.id} message={m} />
      ))}
      <div ref={endRef} />
    </div>
  );
}

function Bubble({ message }: { message: Message }) {
  const isUser = message.role === "user";
  return (
    <div
      className={`animate-msg-in flex items-end gap-2.5 ${
        isUser ? "flex-row-reverse" : "flex-row"
      }`}
    >
      <div
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs ring-1 ${
          isUser
            ? "bg-indigo-500/20 text-indigo-200 ring-indigo-400/30"
            : "bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white ring-white/10"
        }`}
      >
        {isUser ? "🧑" : "🎙️"}
      </div>
      <div
        className={`max-w-[78%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
          isUser
            ? "rounded-br-md bg-gradient-to-br from-indigo-500 to-indigo-600 text-white shadow-indigo-900/30"
            : "rounded-bl-md border border-white/10 bg-white/[0.06] text-slate-100"
        }`}
      >
        {message.text || (message.streaming ? "" : "")}
        {message.streaming && (
          <span className="ml-0.5 inline-block h-3.5 w-[3px] animate-blink rounded-full bg-current align-middle" />
        )}
      </div>
    </div>
  );
}
