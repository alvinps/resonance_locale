import type { Mode } from "../types";

export function Header({
  mode,
  onModeChange,
  speak,
  onSpeakChange,
  models,
  model,
  onModelChange,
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
  voices: string[];
  voice: string;
  onVoiceChange: (v: string) => void;
  status: string;
  online: boolean;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-semibold text-slate-100">🎙️ Resonance</h1>
        <span className="flex items-center gap-1.5 text-xs text-slate-500">
          <span
            className={`h-2 w-2 rounded-full ${online ? "bg-emerald-500" : "bg-rose-500"}`}
          />
          {status}
        </span>
      </div>

      <div className="flex items-center gap-4">
        <select
          value={model}
          onChange={(e) => onModelChange(e.target.value)}
          className="rounded-lg bg-slate-800 px-2 py-1 text-xs text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
          title="LLM model"
        >
          {models.length === 0 && <option value={model}>{model}</option>}
          {models.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        {voices.length > 0 && (
          <select
            value={voice}
            onChange={(e) => onVoiceChange(e.target.value)}
            className="rounded-lg bg-slate-800 px-2 py-1 text-xs text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
            title="TTS voice"
          >
            {voices.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        )}

        {mode === "text" && (
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
            <input
              type="checkbox"
              checked={speak}
              onChange={(e) => onSpeakChange(e.target.checked)}
              className="accent-indigo-500"
            />
            Speak replies
          </label>
        )}

        <div className="flex rounded-xl bg-slate-800 p-1 text-sm">
          <ModeButton active={mode === "text"} onClick={() => onModeChange("text")}>
            Text
          </ModeButton>
          <ModeButton active={mode === "voice"} onClick={() => onModeChange("voice")}>
            Voice
          </ModeButton>
        </div>
      </div>
    </header>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg px-3 py-1 transition ${
        active ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-slate-200"
      }`}
    >
      {children}
    </button>
  );
}
