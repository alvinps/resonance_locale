import type { Mode } from "../types";

export function Header({
  mode,
  onModeChange,
  speak,
  onSpeakChange,
  models,
  model,
  onModelChange,
  onRefreshModels,
  voices,
  voice,
  onVoiceChange,
  status,
  online,
}: {
  mode: Mode;
  onModeChange: (m: Mode) => void;
  speak: boolean;
  onSpeakChange: (v: boolean) => void;
  models: string[];
  model: string;
  onModelChange: (m: string) => void;
  onRefreshModels: () => void;
  voices: string[];
  voice: string;
  onVoiceChange: (v: string) => void;
  status: string;
  online: boolean;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-5 py-3.5">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-lg shadow-lg shadow-indigo-500/30">
          🎙️
        </div>
        <div className="leading-tight">
          <h1 className="bg-gradient-to-r from-white to-slate-400 bg-clip-text text-base font-semibold tracking-tight text-transparent">
            Resonance
          </h1>
          <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <span className="relative flex h-1.5 w-1.5">
              {online && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              )}
              <span
                className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
                  online ? "bg-emerald-400" : "bg-rose-500"
                }`}
              />
            </span>
            {status}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1">
          <Select value={model} onChange={onModelChange} title="LLM model">
            {models.length === 0 && <option value={model}>{model || "no models"}</option>}
            {models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
          <button
            type="button"
            onClick={onRefreshModels}
            title="Refresh model list"
            aria-label="Refresh model list"
            className="flex h-[26px] w-[26px] items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-400 transition hover:bg-white/10 hover:text-slate-200"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 12a9 9 0 11-2.64-6.36M21 4v5h-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        {voices.length > 0 && (
          <Select value={voice} onChange={onVoiceChange} title="TTS voice">
            {voices.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </Select>
        )}

        {mode === "text" && (
          <button
            type="button"
            onClick={() => onSpeakChange(!speak)}
            title="Speak replies aloud"
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              speak
                ? "border-indigo-400/40 bg-indigo-500/15 text-indigo-200"
                : "border-white/10 bg-white/5 text-slate-400 hover:text-slate-200"
            }`}
          >
            {speak ? "🔊" : "🔇"} Speak
          </button>
        )}

        <Segmented mode={mode} onModeChange={onModeChange} />
      </div>
    </header>
  );
}

function Select({
  value,
  onChange,
  title,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        title={title}
        className="cursor-pointer rounded-lg border border-white/10 bg-white/5 py-1.5 pl-2.5 pr-7 text-xs text-slate-200 outline-none transition hover:bg-white/10 focus:ring-2 focus:ring-indigo-500/60"
      >
        {children}
      </select>
      <svg
        className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400"
        viewBox="0 0 20 20"
        fill="currentColor"
      >
        <path
          fillRule="evenodd"
          d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.24a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z"
          clipRule="evenodd"
        />
      </svg>
    </div>
  );
}

function Segmented({
  mode,
  onModeChange,
}: {
  mode: Mode;
  onModeChange: (m: Mode) => void;
}) {
  return (
    <div className="relative flex rounded-xl border border-white/10 bg-white/5 p-0.5 text-sm">
      <span
        className="absolute inset-y-0.5 w-[calc(50%-2px)] rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500 shadow-md shadow-indigo-500/30 transition-transform duration-300 ease-out"
        style={{ transform: mode === "voice" ? "translateX(100%)" : "translateX(0)" }}
      />
      {(["text", "voice"] as Mode[]).map((m) => (
        <button
          key={m}
          onClick={() => onModeChange(m)}
          className={`relative z-10 w-16 rounded-lg px-3 py-1 font-medium capitalize transition-colors ${
            mode === m ? "text-white" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          {m}
        </button>
      ))}
    </div>
  );
}
