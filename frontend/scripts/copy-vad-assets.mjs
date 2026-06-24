// Copies Silero VAD + onnxruntime-web assets into public/vad/ so the app runs
// fully offline (no CDN fetch at runtime). Runs on `npm install` (postinstall).
import { mkdirSync, copyFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url)) + "/..";
const out = join(root, "public", "vad");
mkdirSync(out, { recursive: true });

function copyMatching(dir, predicate) {
  if (!existsSync(dir)) return 0;
  let n = 0;
  for (const f of readdirSync(dir)) {
    if (predicate(f)) {
      copyFileSync(join(dir, f), join(out, f));
      n++;
    }
  }
  return n;
}

const vadDist = join(root, "node_modules", "@ricky0123", "vad-web", "dist");
// vad-web bundles its OWN onnxruntime-web; the WASM must match THAT version,
// not whatever is hoisted at the top level. Prefer the nested copy.
const nestedOrt = join(
  root, "node_modules", "@ricky0123", "vad-web",
  "node_modules", "onnxruntime-web", "dist",
);
const ortDist = existsSync(nestedOrt)
  ? nestedOrt
  : join(root, "node_modules", "onnxruntime-web", "dist");

// VAD worklet bundle + Silero ONNX model(s)
const vadCount = copyMatching(
  vadDist,
  (f) => f.endsWith(".onnx") || /vad\.worklet.*\.js$/.test(f),
);
// onnxruntime WASM binaries (+ companion mjs loaders)
const ortCount = copyMatching(
  ortDist,
  (f) => f.endsWith(".wasm") || /^ort-wasm.*\.mjs$/.test(f),
);

console.log(`[copy-vad-assets] ${vadCount} VAD + ${ortCount} ORT files -> public/vad/`);
