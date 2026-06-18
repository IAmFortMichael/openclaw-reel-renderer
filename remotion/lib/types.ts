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

export interface VideoConfig {
  introTitle: string;
  ctaText: string;
  steps: StepConfig[];
  backgroundVideoSrc?: string;
  backgroundVideoSrc2?: string;
  backgroundMusicSrc?: string;
}

export function resolveStepVisualMode(step: StepConfig): StepVisualMode {
  if (step.visualMode) return step.visualMode;
  if (step.generatedLogos?.length) return "logos";
  if (step.generatedGraphics?.length) return "cards";
  if (step.graphics.length > 0) return "graphics";
  return "none";
}

export function getRenderableReelSteps(steps: StepConfig[]): StepConfig[] {
  return steps
    .filter((step) => step.title.trim().length > 0 || step.subtitle.trim().length > 0)
    .slice(0, 5)
    .map((step, index) => ({
      ...step,
      number: String(index + 1),
    }));
}
