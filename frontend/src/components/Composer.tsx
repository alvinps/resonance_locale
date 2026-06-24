import { useState } from "react";

export function Composer({
  disabled,
  onSend,
}: {
  disabled: boolean;
  onSend: (text: string) => void;
}) {
  const [value, setValue] = useState("");

  const submit = () => {
    const t = value.trim();
    if (!t || disabled) return;
    onSend(t);
    setValue("");
  };

  return (
    <div className="border-t border-white/10 bg-white/[0.02] p-3.5">
      <div className="flex items-end gap-2 rounded-2xl border border-white/10 bg-white/5 p-1.5 pl-4 transition focus-within:border-indigo-400/40 focus-within:ring-2 focus-within:ring-indigo-500/30">
        <textarea
          className="max-h-40 flex-1 resize-none bg-transparent py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500"
          rows={1}
          placeholder="Message Resonance…"
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/30 transition hover:brightness-110 disabled:opacity-30 disabled:shadow-none"
          disabled={disabled || !value.trim()}
          onClick={submit}
          title="Send"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      <p className="mt-1.5 px-1 text-center text-[10px] text-slate-600">
        Local & private · Enter to send · Shift+Enter for a new line
      </p>
    </div>
  );
}
