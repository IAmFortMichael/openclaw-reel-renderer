import type { Request, Response } from "express";
import { createReadStream } from "fs";
import { readFile, rm } from "fs/promises";
import { randomUUID } from "crypto";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { getBundleLocation, getRenderMediaConcurrency, isBrokenPipeError, makeTempFile, withRenderSlot } from "./runtime.js";
import { parseReelRenderRequest, RequestValidationError } from "./request.js";

const browserExecutable = process.env.CHROMIUM_PATH || "/usr/bin/chromium";
const renderConcurrency = getRenderMediaConcurrency();

function toErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

async function streamVideo(res: Response, filePath: string, downloadName: string, requestId: string) {
  res.status(200);
  res.setHeader("Content-Type", "video/mp4");
  res.setHeader("Content-Disposition", `attachment; filename="${downloadName}.mp4"`);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Request-Id", requestId);

  await new Promise<void>((resolve, reject) => {
    const stream = createReadStream(filePath);
    let settled = false;

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    stream.on("error", (error) => finish(() => reject(error)));
    res.on("finish", () => finish(resolve));
    res.on("error", (error: Error) => finish(() => reject(error)));
    res.on("close", () => {
      if (settled || res.writableEnded) return;
      finish(() => reject(new Error("Client disconnected during video download")));
    });

    stream.pipe(res);
  });
}

export async function renderReelToBuffer(body: unknown, requestId: string = randomUUID()) {
  let outputPath = "";
  const startedAt = Date.now();

  const log = (stage: string, extra: Record<string, unknown> = {}) => {
    console.log("[openclaw-reel-renderer] request", {
      requestId,
      stage,
      elapsedMs: Date.now() - startedAt,
      ...extra,
    });
  };

  try {
    log("parse-start");
    const config = parseReelRenderRequest(body);
    log("parse-complete", {
      steps: config.steps.length,
      hasMusic: Boolean(config.backgroundMusicSrc),
      hasSecondVideo: Boolean(config.backgroundVideoSrc2),
    });
    const bundleLocation = await getBundleLocation();
    log("bundle-ready");

    await withRenderSlot(async () => {
      log("select-composition-start");
      const composition = await selectComposition({
        serveUrl: bundleLocation,
        id: "ReelVideo",
        inputProps: config as unknown as Record<string, unknown>,
        browserExecutable,
        timeoutInMilliseconds: 900_000,
      });
      log("select-composition-complete", {
        durationInFrames: composition.durationInFrames,
        fps: composition.fps,
        width: composition.width,
        height: composition.height,
      });

      outputPath = makeTempFile("reel-output", "mp4");

      let lastProgressBucket = -1;
      log("render-media-start", { concurrency: renderConcurrency });
      await renderMedia({
        composition,
        serveUrl: bundleLocation,
        codec: "h264",
        concurrency: renderConcurrency,
        outputLocation: outputPath,
        inputProps: config as unknown as Record<string, unknown>,
        browserExecutable,
        timeoutInMilliseconds: 900_000,
        onProgress: ({ progress }) => {
          const bucket = Math.floor(progress * 10);
          if (bucket !== lastProgressBucket) {
            lastProgressBucket = bucket;
            log("render-media-progress", { progress: Math.round(progress * 100) });
          }
        },
      });
      log("render-media-complete");
    });

    log("read-buffer-start");
    const buffer = await readFile(outputPath);
    log("read-buffer-complete", { bytes: buffer.byteLength });
    return { buffer, downloadName: config.downloadName };
  } finally {
    if (outputPath) {
      await rm(outputPath, { force: true }).catch((error) => {
        if (!isBrokenPipeError(error)) {
          console.warn("[openclaw-reel-renderer] cleanup warning:", error);
        }
      });
    }
  }
}

export async function renderReelHandler(req: Request, res: Response) {
  const requestId = String(req.headers["x-request-id"] || randomUUID());

  try {
    const result = await renderReelToBuffer(req.body, requestId);
    res.status(200);
    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Content-Disposition", `attachment; filename="${result.downloadName}.mp4"`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Request-Id", requestId);
    res.send(result.buffer);
  } catch (error) {
    console.error("[openclaw-reel-renderer] render failure:", error);

    if (res.headersSent) {
      if (!res.writableEnded && !res.destroyed) {
        res.destroy(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    const isValidationError = error instanceof RequestValidationError;
    res.status(isValidationError ? error.statusCode : 500).json({
      error: toErrorMessage(error),
      requestId,
    });
  }
}
