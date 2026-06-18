import { AbsoluteFill, Audio, Sequence } from "remotion";
import { BackgroundVideo } from "./components/BackgroundVideo";
import { IntroScene } from "./scenes/IntroScene";
import { StepScene } from "./scenes/StepScene";
import { CtaScene } from "./scenes/CtaScene";
import { SCENES } from "./lib/constants";
import { getRenderableReelSteps, type VideoConfig } from "./lib/types";

export const Video: React.FC<VideoConfig> = ({
  introTitle,
  ctaText,
  steps,
  backgroundVideoSrc,
  backgroundVideoSrc2,
  backgroundMusicSrc,
}) => {
  const renderableSteps = getRenderableReelSteps(steps);
  const stepDuration = SCENES.step1.duration;
  const firstStepFrom = SCENES.intro.duration;
  const ctaFrom = firstStepFrom + renderableSteps.length * stepDuration;

  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <BackgroundVideo src={backgroundVideoSrc} src2={backgroundVideoSrc2} />
      {backgroundMusicSrc && <Audio src={backgroundMusicSrc} volume={0.3} />}

      <Sequence from={SCENES.intro.from} durationInFrames={SCENES.intro.duration}>
        <IntroScene title={introTitle} />
      </Sequence>

      {renderableSteps.map((step, index) => (
        <Sequence
          key={step.number}
          from={firstStepFrom + index * stepDuration}
          durationInFrames={stepDuration}
        >
          <StepScene
            number={step.number}
            title={step.title}
            subtitle={step.subtitle}
            graphics={step.graphics}
            visualMode={step.visualMode}
            generatedGraphics={step.generatedGraphics}
            generatedLogos={step.generatedLogos}
            durationInFrames={stepDuration}
          />
        </Sequence>
      ))}

      <Sequence from={ctaFrom} durationInFrames={SCENES.cta.duration}>
        <CtaScene text={ctaText} />
      </Sequence>
    </AbsoluteFill>
  );
};
