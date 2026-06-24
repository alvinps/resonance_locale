import type { Mode } from "../types";

export function Header({
  mode,
  onModeChange,
  speak,
  onSpeakChange,
  status,
}: {
  mode: Mode;
  onModeChange: (m: Mode) => void;
  speak: boolean;
  onSpeakChange: (v: boolean) => void;
  status: string;
}) {
  return (
    <header className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-semibold text-slate-100">🎙️ Resonance</h1>
        <span className="text-xs text-slate-500">{status}</span>
      </div>

      <div className="flex items-center gap-4">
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
