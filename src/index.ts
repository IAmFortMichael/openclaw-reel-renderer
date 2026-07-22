import express from "express";
import { renderReelHandler } from "./render-reel.js";
import { processReelAutomationHandler } from "./automation-worker.js";
import { processReelRunItemHandler } from "./run-worker.js";
import { getRenderRuntimeState, getBundleLocation, isBrokenPipeError } from "./runtime.js";

function installProcessGuards() {
  const ignoreBrokenPipe = (error: unknown) => isBrokenPipeError(error);

  process.stdout.on("error", (error) => {
    if (!ignoreBrokenPipe(error)) throw error;
  });

  process.stderr.on("error", (error) => {
    if (!ignoreBrokenPipe(error)) throw error;
  });

  process.on("uncaughtException", (error) => {
    if (ignoreBrokenPipe(error)) return;
    console.error("[openclaw-reel-renderer] uncaught exception:", error);
    process.exit(1);
  });

  process.on("unhandledRejection", (reason) => {
    if (ignoreBrokenPipe(reason)) return;
    console.error("[openclaw-reel-renderer] unhandled rejection:", reason);
    process.exit(1);
  });
}

installProcessGuards();

const app = express();

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Vary", "Origin, Access-Control-Request-Headers");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  const requestedHeaders = req.header("access-control-request-headers")?.trim();
  res.setHeader("Access-Control-Allow-Headers", requestedHeaders || "Content-Type, X-Request-Id");
  res.setHeader("Access-Control-Max-Age", "86400");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: "50mb" }));

app.get("/health", (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "openclaw-reel-renderer",
    ...getRenderRuntimeState(),
  });
});

app.post("/render-reel", renderReelHandler);
app.post("/process-reel-automation", processReelAutomationHandler);
app.post("/process-reel-run-item", processReelRunItemHandler);

const port = Number.parseInt(process.env.PORT || "3000", 10) || 3000;
app.listen(port, () => {
  console.log("[openclaw-reel-renderer] listening", {
    port,
    nodeEnv: process.env.NODE_ENV || "development",
    hasChromiumPath: Boolean(process.env.CHROMIUM_PATH),
  });
  getBundleLocation().catch((error) => console.error("[openclaw-reel-renderer] pre-bundle failed:", error));
});
