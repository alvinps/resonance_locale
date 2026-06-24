/** Visual state for voice mode: idle / listening / thinking / speaking. */
export function VoiceOrb({
  listening,
  speaking,
  thinking,
}: {
  listening: boolean;
  speaking: boolean;
  thinking: boolean;
}) {
  const { label, ring } = listening
    ? { label: "Listening…", ring: "ring-emerald-500 animate-pulse" }
    : thinking
      ? { label: "Thinking…", ring: "ring-amber-500 animate-pulse" }
      : speaking
        ? { label: "Speaking…", ring: "ring-indigo-500 animate-pulse" }
        : { label: "Ready — just start talking", ring: "ring-slate-700" };

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6">
      <div
        className={`flex h-32 w-32 items-center justify-center rounded-full bg-slate-800 text-4xl ring-4 ${ring}`}
      >
        🎙️
      </div>
      <p className="text-sm text-slate-400">{label}</p>
    </div>
  );
}
