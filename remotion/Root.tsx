import { Composition } from "remotion";
import { Video } from "./Video";
import { DURATION_FRAMES, FPS, SCENES, STEPS, VIDEO_HEIGHT, VIDEO_WIDTH } from "./lib/constants";
import { getRenderableReelSteps, type VideoConfig } from "./lib/types";

const defaultProps: VideoConfig = {
  introTitle: "How I onboard premium clients",
  ctaText: "Comment \"FREEGUIDE\" for the breakdown",
  steps: STEPS.map((step) => ({
    number: step.number,
    title: step.title,
    subtitle: step.subtitle,
    graphics: [...step.graphics],
  })),
};

export const Root: React.FC = () => {
  return (
    <Composition
      id="ReelVideo"
      component={Video as unknown as React.FC<Record<string, unknown>>}
      durationInFrames={DURATION_FRAMES}
      fps={FPS}
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
      defaultProps={defaultProps as unknown as Record<string, unknown>}
      calculateMetadata={({ props }) => {
        const config = props as unknown as VideoConfig;
        return {
          durationInFrames:
            SCENES.intro.duration +
            getRenderableReelSteps(config.steps).length * SCENES.step1.duration +
            SCENES.cta.duration,
        };
      }}
    />
  );
};
