import { AbsoluteFill } from "remotion";
import { AnimatedTitle } from "../components/AnimatedTitle";
import { AnimatedSubtitle } from "../components/AnimatedSubtitle";
import { AnimatedGraphic } from "../components/AnimatedGraphic";
import { resolveStepVisualMode, type GeneratedGraphic, type LogoGraphic, type StepVisualMode } from "../lib/types";

interface StepSceneProps {
  number: string;
  title: string;
  subtitle: string;
  graphics: readonly string[];
  visualMode?: StepVisualMode;
  generatedGraphics?: GeneratedGraphic[];
  generatedLogos?: LogoGraphic[];
  durationInFrames: number;
}

export const StepScene: React.FC<StepSceneProps> = ({
  number,
  title,
  subtitle,
  graphics,
  visualMode,
  generatedGraphics,
  generatedLogos,
  durationInFrames,
}) => {
  const resolvedMode = resolveStepVisualMode({
    number,
    title,
    subtitle,
    graphics: [...graphics],
    visualMode,
    generatedGraphics,
    generatedLogos,
  });

  const hasGraphics =
    (resolvedMode === "graphics" && graphics.length > 0) ||
    (resolvedMode === "cards" && Boolean(generatedGraphics?.length)) ||
    (resolvedMode === "logos" && Boolean(generatedLogos?.length));

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: "100%",
        }}
      >
        <AnimatedTitle
          text={`${number}. ${title}`}
          durationInFrames={durationInFrames}
          fontSize={48}
        />
        <AnimatedSubtitle
          text={subtitle}
          durationInFrames={durationInFrames}
        />
        {hasGraphics && (
          <AnimatedGraphic
            durationInFrames={durationInFrames}
            graphics={graphics}
            visualMode={visualMode}
            generatedGraphics={generatedGraphics}
            generatedLogos={generatedLogos}
          />
        )}
      </div>
    </AbsoluteFill>
  );
};
