import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Dev proxy: forward API + WebSocket to the FastAPI backend on :8000 so the
// browser talks to a single origin (no CORS, simple ws:// path).
const backend = "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/chat": backend,
      "/tts": backend,
      "/transcribe": backend,
      "/health": backend,
      "/api": backend,
      "/ws": { target: backend, ws: true },
    },
  },
});
