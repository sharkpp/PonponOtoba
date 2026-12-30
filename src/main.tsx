import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import { buildAsobibaFile, materializeAsobiba, readAsobibaFile } from "./asobibaFile";
import { zipRead } from "./zip";
import { renderRecording } from "./audio";
import { spotHit } from "./stage";

// Hooks for tools/test.mjs (export/import roundtrip, WAV render, alpha hit).
(window as unknown as { __ponpon: unknown }).__ponpon = {
  buildAsobibaFile,
  materializeAsobiba,
  readAsobibaFile,
  zipRead,
  renderRecording,
  spotHit,
};

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
