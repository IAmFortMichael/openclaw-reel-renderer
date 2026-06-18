import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { DocumentCard } from "./DocumentCard";
import { LogoCluster } from "./LogoCluster";
import { FADE_OUT_DURATION, GRAPHIC_DELAY, SPRING_CONFIG } from "../lib/constants";
import { resolveStepVisualMode, type GeneratedGraphic, type LogoGraphic, type StepVisualMode } from "../lib/types";

interface AnimatedGraphicProps {
  durationInFrames: number;
  graphics: readonly string[];
  visualMode?: StepVisualMode;
  generatedGraphics?: readonly GeneratedGraphic[];
  generatedLogos?: readonly LogoGraphic[];
}

const resolveGraphicSrc = (path: string): string => {
  if (path.startsWith("data:") || path.startsWith("blob:") || path.startsWith("http")) {
    return path;
  }
  return staticFile(path);
};

export const AnimatedGraphic: React.FC<AnimatedGraphicProps> = ({
  durationInFrames,
  graphics,
  visualMode,
  generatedGraphics,
  generatedLogos,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const delayedFrame = Math.max(0, frame - GRAPHIC_DELAY);

  const scale = spring({
    frame: delayedFrame,
    fps,
    config: {
      ...SPRING_CONFIG,
      damping: 14,
    },
  });

  const fadeOut = interpolate(
    frame,
    [durationInFrames - FADE_OUT_DURATION, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const opacity = delayedFrame > 0 ? fadeOut : 0;
  const wrapperStyle = {
    display: "flex" as const,
    justifyContent: "center" as const,
    alignItems: "center" as const,
    marginTop: 30,
    opacity,
    transform: `scale(${scale})`,
  };

  const resolvedMode = resolveStepVisualMode({
    number: "",
    title: "",
    subtitle: "",
    graphics: [...graphics],
    visualMode,
    generatedGraphics: generatedGraphics ? [...generatedGraphics] : undefined,
    generatedLogos: generatedLogos ? [...generatedLogos] : undefined,
  });

  if (resolvedMode === "none") return null;

  if (resolvedMode === "logos" && generatedLogos && generatedLogos.length > 0) {
    return (
      <div style={wrapperStyle}>
        <LogoCluster logos={generatedLogos} delay={GRAPHIC_DELAY} />
      </div>
    );
  }

  if (resolvedMode === "cards" && generatedGraphics && generatedGraphics.length > 0) {
    const count = generatedGraphics.length;
    if (count === 1) {
      return (
        <div style={wrapperStyle}>
          <DocumentCard graphic={generatedGraphics[0]} />
        </div>
      );
    }

    const cycleStart = GRAPHIC_DELAY;
    const cycleEnd = durationInFrames - FADE_OUT_DURATION;
    const cycleDuration = cycleEnd - cycleStart;
    const framesPerCard = Math.max(1, Math.floor(cycleDuration / count));
    const elapsed = Math.max(0, frame - cycleStart);
    const cardIndex = Math.min(count - 1, Math.floor(elapsed / framesPerCard));

    return (
      <div style={wrapperStyle}>
        <DocumentCard key={cardIndex} graphic={generatedGraphics[cardIndex]} />
      </div>
    );
  }

  if (resolvedMode !== "graphics" || graphics.length === 0) {
    return null;
  }

  const count = graphics.length;
  const cycleStart = GRAPHIC_DELAY;
  const cycleEnd = durationInFrames - FADE_OUT_DURATION;
  const cycleDuration = cycleEnd - cycleStart;
  const framesPerGraphic = Math.max(1, Math.floor(cycleDuration / count));
  const elapsed = Math.max(0, frame - cycleStart);
  const graphicIndex = Math.min(count - 1, Math.floor(elapsed / framesPerGraphic));

  return (
    <div style={wrapperStyle}>
      <Img
        key={graphicIndex}
        src={resolveGraphicSrc(graphics[graphicIndex])}
        style={{
          width: 320,
          height: "auto",
          borderRadius: 12,
          boxShadow: "0 8px 32px rgba(0, 0, 0, 0.4)",
        }}
      />
    </div>
  );
};
