import { AbsoluteFill } from "remotion";
import { AnimatedTitle } from "../components/AnimatedTitle";
import { SCENES } from "../lib/constants";

interface IntroSceneProps {
  title: string;
}

export const IntroScene: React.FC<IntroSceneProps> = ({ title }) => {
  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <AnimatedTitle
        text={title}
        durationInFrames={SCENES.intro.duration}
        fontSize={46}
      />
    </AbsoluteFill>
  );
};
