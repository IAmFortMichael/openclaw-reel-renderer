export interface GeneratedGraphic {
  heading: string;
  body: string;
}

export interface LogoGraphic {
  name: string;
  imageUrl?: string;
}

export type StepVisualMode = "graphics" | "cards" | "logos" | "none";

export interface StepConfig {
  number: string;
  title: string;
  subtitle: string;
  graphics: string[];
  visualMode?: StepVisualMode;
  generatedGraphics?: GeneratedGraphic[];
  generatedLogos?: LogoGraphic[];
}

export interface ReelRenderRequest {
  downloadName: string;
  introTitle: string;
  ctaText: string;
  backgroundVideoSrc: string;
  backgroundVideoSrc2?: string;
  backgroundMusicSrc?: string;
  steps: StepConfig[];
}

export class RequestValidationError extends Error {
  statusCode = 400;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new RequestValidationError("Request body must be a JSON object");
  }
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function sanitizeDownloadName(value: unknown): string {
  const normalized = asTrimmedString(value)
    .replace(/\.mp4$/i, "")
    .replace(/[^a-z0-9-_]+/gi, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized || "reel-output";
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => asTrimmedString(entry)).filter(Boolean);
}

function normalizeGeneratedGraphics(value: unknown): GeneratedGraphic[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const graphics = value
    .map((entry) => {
      if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return null;
      const record = entry as Record<string, unknown>;
      const heading = asTrimmedString(record.heading);
      const body = asTrimmedString(record.body);
      if (!heading || !body) return null;
      return { heading, body };
    })
    .filter((entry): entry is GeneratedGraphic => Boolean(entry));
  return graphics.length > 0 ? graphics : undefined;
}

function normalizeGeneratedLogos(value: unknown): LogoGraphic[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const logos = value
    .map((entry) => {
      if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return null;
      const record = entry as Record<string, unknown>;
      const name = asTrimmedString(record.name);
      const imageUrl = asTrimmedString(record.imageUrl) || asTrimmedString(record.logoUrl);
      if (!name) return null;
      return imageUrl ? { name, imageUrl } : { name };
    })
    .filter((entry): entry is LogoGraphic => Boolean(entry));
  return logos.length > 0 ? logos : undefined;
}

function normalizeStep(value: unknown, index: number): StepConfig {
  const record = typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  const graphics = normalizeStringArray(record.graphics);
  const generatedGraphics = normalizeGeneratedGraphics(record.generatedGraphics);
  const generatedLogos = normalizeGeneratedLogos(record.generatedLogos);
  const requestedMode = asTrimmedString(record.visualMode);
  const visualMode: StepVisualMode =
    requestedMode === "graphics" || requestedMode === "cards" || requestedMode === "logos" || requestedMode === "none"
      ? requestedMode
      : generatedLogos
        ? "logos"
        : generatedGraphics
          ? "cards"
          : graphics.length > 0
            ? "graphics"
            : "none";

  return {
    number: String(index + 1),
    title: asTrimmedString(record.title),
    subtitle: asTrimmedString(record.subtitle),
    graphics,
    visualMode,
    ...(generatedGraphics ? { generatedGraphics } : {}),
    ...(generatedLogos ? { generatedLogos } : {}),
  };
}

export function parseReelRenderRequest(body: unknown): ReelRenderRequest {
  const record = asRecord(body);
  const introTitle = asTrimmedString(record.introTitle);
  const ctaText = asTrimmedString(record.ctaText);
  const backgroundVideoSrc = asTrimmedString(record.backgroundVideoSrc);
  const rawSteps = record.steps;

  if (!introTitle) throw new RequestValidationError("introTitle is required");
  if (!ctaText) throw new RequestValidationError("ctaText is required");
  if (!backgroundVideoSrc) throw new RequestValidationError("backgroundVideoSrc is required");
  if (!Array.isArray(rawSteps)) throw new RequestValidationError("steps must be an array");
  if (rawSteps.length < 1 || rawSteps.length > 5) {
    throw new RequestValidationError("steps must contain between 1 and 5 items");
  }

  const steps = rawSteps.map((step, index) => normalizeStep(step, index));
  steps.forEach((step, index) => {
    if (!step.title) throw new RequestValidationError(`step ${index + 1} must include a title`);
    if (!step.subtitle) throw new RequestValidationError(`step ${index + 1} must include a subtitle`);
  });

  return {
    downloadName: sanitizeDownloadName(record.downloadName),
    introTitle,
    ctaText,
    backgroundVideoSrc,
    ...(asTrimmedString(record.backgroundVideoSrc2) ? { backgroundVideoSrc2: asTrimmedString(record.backgroundVideoSrc2) } : {}),
    ...(asTrimmedString(record.backgroundMusicSrc) ? { backgroundMusicSrc: asTrimmedString(record.backgroundMusicSrc) } : {}),
    steps,
  };
}
