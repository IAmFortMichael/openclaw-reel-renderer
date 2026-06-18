import { randomUUID } from "crypto";
import { bundle } from "@remotion/bundler";
import { join } from "path";
import { tmpdir } from "os";

const maxConcurrentRenders = Math.max(1, Number.parseInt(process.env.RENDER_MAX_CONCURRENCY || "1", 10) || 1);
const renderMediaConcurrency = Math.max(1, Number.parseInt(process.env.RENDER_MEDIA_CONCURRENCY || "1", 10) || 1);
const remotionRoot = process.cwd();

let bundlePromise: Promise<string> | null = null;
let activeRenders = 0;
const waitQueue: Array<() => void> = [];

export function getRenderRuntimeState() {
  return {
    bundleReady: bundlePromise !== null,
    activeRenders,
    queuedRenders: waitQueue.length,
    maxConcurrentRenders,
    renderMediaConcurrency,
  };
}

export function getRenderMediaConcurrency() {
  return renderMediaConcurrency;
}

export async function getBundleLocation() {
  if (!bundlePromise) {
    bundlePromise = bundle({
      entryPoint: join(remotionRoot, "remotion", "index.ts"),
      rootDir: remotionRoot,
      webpackOverride: (config) => config,
    }).catch((error) => {
      bundlePromise = null;
      throw error;
    });
  }

  return bundlePromise;
}

async function acquireRenderSlot() {
  if (activeRenders < maxConcurrentRenders) {
    activeRenders += 1;
    return;
  }

  await new Promise<void>((resolve) => {
    waitQueue.push(() => {
      activeRenders += 1;
      resolve();
    });
  });
}

function releaseRenderSlot() {
  activeRenders = Math.max(0, activeRenders - 1);
  const next = waitQueue.shift();
  if (next) next();
}

export async function withRenderSlot<T>(task: () => Promise<T>) {
  await acquireRenderSlot();
  try {
    return await task();
  } finally {
    releaseRenderSlot();
  }
}

export function makeTempFile(prefix: string, ext: string) {
  return join(tmpdir(), `${prefix}-${Date.now()}-${randomUUID()}.${ext}`);
}

export function isBrokenPipeError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const maybeError = error as NodeJS.ErrnoException;
  return maybeError.code === "EPIPE" || maybeError.code === "ECONNRESET";
}
